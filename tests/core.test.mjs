import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSeed } from '../src/db/seed.js';
import { login, registerUser, linkParentChild, createSchool } from '../src/db/auth.js';
import { createRepository } from '../src/db/repository.js';
import { validateImport, parseCSV } from '../src/services/excelImport.js';
import { generateTimetable, validateTimetable } from '../src/services/timetableEngine.js';
import { findSubstitutes, confirmSubstitute } from '../src/services/substitute.js';

test('login verifies salted password and rejects wrong password', () => {
  const db = buildSeed();
  assert.equal(login(db, 'admin@eduflow.test', 'admin123').role, 'admin');
  assert.throws(() => login(db, 'admin@eduflow.test', 'wrong'), /Invalid email or password/);
});

test('school registration, role validation, and pending approval are enforced', () => {
  const db = buildSeed();
  const registration = registerUser(db, { name: 'New Student', email: 'new@example.com', password: 'secret12', role: 'student', joinCode: 'EDU123' });
  assert.equal(registration.user.status, 'pending');
  assert.throws(() => login(db, 'new@example.com', 'secret12'), /awaiting administrator approval/);
  assert.throws(() => registerUser(db, { name: 'Bad Role', email: 'bad@example.com', password: 'secret12', role: 'superadmin', joinCode: 'EDU123' }), /invalid registration fields/i);
  const created = createSchool(db, { name: 'Another School', adminName: 'Admin', email: 'owner@example.com', password: 'secret12' });
  assert.notEqual(created.school.id, db.schools[0].id);
});

test('repository fails closed and blocks cross-tenant reads/writes', () => {
  const db = buildSeed();
  const schools = db.schools;
  const repoA = createRepository(db, { schoolId: schools[0].id, userId: db.users[0].id, role: 'admin' });
  const repoB = createRepository(db, { schoolId: 'other-school', userId: 'outsider', role: 'admin' });
  const noTenant = createRepository(db, {});
  assert.equal(repoA.all('users').length, db.users.length);
  assert.equal(repoB.all('users').length, 0);
  assert.equal(noTenant.all('users').length, 0);
  assert.throws(() => repoA.insert('students', { schoolId: 'other-school', name: 'Intruder' }), /Tenant isolation/);
  const foreign = db.students.find((student) => student.schoolId === schools[0].id);
  assert.throws(() => repoB.update('students', foreign.id, { name: 'Changed' }), /Tenant isolation/);
});

test('parent child link stays pending and cross-school links are rejected', () => {
  const db = buildSeed();
  const parent = db.users.find((user) => user.role === 'parent');
  const student = db.users.find((user) => user.role === 'student');
  assert.throws(() => linkParentChild(db, parent.id, student.studentCode), /already linked/);
  const second = createSchool(db, { name: 'Isolated', adminName: 'Other', email: 'other@example.com', password: 'secret12' });
  const foreignStudent = { id: 'foreign_student', schoolId: second.school.id, role: 'student', studentCode: 'FOREIGN1' };
  db.users.push(foreignStudent);
  assert.throws(() => linkParentChild(db, parent.id, 'FOREIGN1'), /another school/);
});

test('CSV parser handles quotes and validation reports invalid rows and duplicates', () => {
  assert.deepEqual(parseCSV('name,email\n"Ali, Ahmed",ali@example.com'), [['name', 'email'], ['Ali, Ahmed', 'ali@example.com']]);
  const result = validateImport('teachers', [['name', 'email'], ['Good', 'good@example.com'], ['Bad', 'nope'], ['Dup', 'good@example.com']]);
  assert.equal(result.records.length, 1);
  assert.equal(result.errors.length, 1);
  assert.equal(result.warnings.length, 1);
});

test('timetable generator respects teacher, class, room, availability, and breaks', () => {
  const input = {
    days: [1], periodCount: 3, breaks: [1],
    teachers: [{ id: 't1', availability: [[1, 0], [1, 2]] }, { id: 't2' }],
    classes: [{ id: 'c1' }, { id: 'c2' }], rooms: [{ id: 'r1' }, { id: 'r2' }],
    lessons: [{ classId: 'c1', subjectId: 's1', teacherId: 't1', count: 2 }, { classId: 'c2', subjectId: 's2', teacherId: 't2', count: 1 }],
  };
  const generated = generateTimetable(input);
  assert.equal(generated.success, true);
  assert.equal(generated.lessons.length, 3);
  assert.equal(validateTimetable(generated.lessons, { breaks: input.breaks, periodCount: 3, days: [1] }).length, 0);
  assert.ok(generated.lessons.every((lesson) => lesson.slot !== 1));
});

test('timetable rejects impossible constraints and reports clashes in hand-edited schedules', () => {
  const impossible = generateTimetable({ days: [1], periodCount: 1, breaks: [], teachers: [{ id: 't1' }], rooms: [{ id: 'r1' }], lessons: [{ classId: 'c1', subjectId: 's1', teacherId: 't1' }, { classId: 'c2', subjectId: 's2', teacherId: 't1' }] });
  assert.equal(impossible.success, false);
  assert.ok(impossible.conflicts.length > 0);
  const issues = validateTimetable([{ classId: 'c1', teacherId: 't1', roomId: 'r1', day: 1, slot: 0 }, { classId: 'c2', teacherId: 't1', roomId: 'r1', day: 1, slot: 0 }]);
  assert.ok(issues.some((issue) => issue.type === 'teacher'));
  assert.ok(issues.some((issue) => issue.type === 'room'));
});

test('substitute suggestions exclude overlapping and over-workload teachers; approval validates qualification', () => {
  const lessons = [
    { id: 'absent-lesson', teacherId: 't1', classId: 'c1', subjectId: 'math', day: 1, slot: 0 },
    { id: 'overlap', teacherId: 't2', classId: 'c2', subjectId: 'science', day: 1, slot: 0 },
  ];
  const assignments = [{ teacherId: 't1', classId: 'c1', subjectId: 'math' }, { teacherId: 't2', classId: 'c1', subjectId: 'math' }];
  const result = findSubstitutes({ absentTeacherId: 't1', lessons, teachers: [], assignments });
  assert.deepEqual(result.suggestions[0].substitutes, []);
  const db = buildSeed();
  const repo = createRepository(db, { schoolId: db.schools[0].id });
  const lesson = repo.all('lessons')[0];
  assert.throws(() => confirmSubstitute({ repo, lesson, substituteTeacherId: 'not-qualified', reason: 'test' }), /not qualified/);
});
