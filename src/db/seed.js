// Demo seed data — a fully populated school workspace for immediate use.
import { defaultDB } from './schema';
import { uid, nowISO, todayISO, weekNumber } from '../core/utils';
import { randomSalt, hashPassword } from './hash';

let counter = 0;
const nid = (p) => `${p}_${++counter}_${Math.random().toString(36).slice(2, 6)}`;

function makeUser(db, { name, email, password, role, schoolId, status = 'active', phone = '' }) {
  const salt = randomSalt();
  const user = {
    id: nid('user'), schoolId, name, email, phone, role, status,
    passwordHash: hashPassword(password, salt), salt, createdAt: nowISO(),
  };
  db.users.push(user);
  db.memberships.push({ id: nid('mem'), schoolId, userId: user.id, role, status, createdAt: nowISO() });
  return user;
}

export function buildSeed() {
  const db = defaultDB();
  const schoolId = nid('school');
  const school = {
    id: schoolId, name: 'Nile International School', logo: null,
    joinCode: 'EDU123',
    settings: { language: 'en', notifyParentsOnAbsence: true, workingDays: [1,2,3,4,5] },
    createdAt: nowISO(),
  };
  db.schools.push(school);
  db.join_codes.push({ id: nid('jc'), schoolId, code: 'EDU123', role: null, active: true, createdAt: nowISO() });

  // Users
  const admin = makeUser(db, { name: 'Ahmed Hassan', email: 'admin@eduflow.test', password: 'admin123', role: 'admin', schoolId });
  const schedule = makeUser(db, { name: 'Sara Mahmoud', email: 'schedule@eduflow.test', password: 'admin123', role: 'schedule', schoolId });

  const teachers = [
    ['T1', 'Mona Ali', 'mona@eduflow.test', 'Math'],
    ['T2', 'Khaled Omar', 'khaled@eduflow.test', 'Science'],
    ['T3', 'Laila Mostafa', 'laila@eduflow.test', 'English'],
    ['T4', 'Omar Fathy', 'omar@eduflow.test', 'Arabic'],
    ['T5', 'Nour Adel', 'nour@eduflow.test', 'History'],
    ['T6', 'Heba Tarek', 'heba@eduflow.test', 'Art'],
  ].map(([id, name, email, subj]) => {
    const u = makeUser(db, { name, email, password: 'admin123', role: 'teacher', schoolId });
    return { id: u.id, name, subject: subj };
  });

  const students = [
    ['S1', 'Youssef Ahmed', 'youssef@eduflow.test', '4A'],
    ['S2', 'Mariam Khaled', 'mariam@eduflow.test', '4A'],
    ['S3', 'Omar Mostafa', 'omar.s@eduflow.test', '4B'],
    ['S4', 'Salma Tarek', 'salma@eduflow.test', '4B'],
    ['S5', 'Adam Nabil', 'adam@eduflow.test', '7A'],
    ['S6', 'Farida Hany', 'farida@eduflow.test', '7A'],
  ].map(([id, name, email, cls], i) => {
    const u = makeUser(db, { name, email, password: 'admin123', role: 'student', schoolId });
    u.studentCode = `STU${1000 + i}`;
    return { id: u.id, name, class: cls, code: u.studentCode };
  });

  teachers.forEach((teacher) => {
    db.teachers.push({ id: nid('teacher'), schoolId, userId: teacher.id, name: teacher.name, subject: teacher.subject, availability: [] });
  });

  const parents = [
    ['P1', 'Mahmoud Ahmed', 'mahmoud@eduflow.test'],
    ['P2', 'Amira Khaled', 'amira@eduflow.test'],
    ['P3', 'Hassan Mostafa', 'hassan@eduflow.test'],
  ].map(([id, name, email]) => {
    const u = makeUser(db, { name, email, password: 'admin123', role: 'parent', schoolId });
    return { id: u.id, name };
  });

  // link parents to children (by index)
  db.guardian_students.push(
    { id: nid('gs'), schoolId, guardianId: parents[0].id, studentId: students[0].id, status: 'verified', createdAt: nowISO() },
    { id: nid('gs'), schoolId, guardianId: parents[0].id, studentId: students[1].id, status: 'verified', createdAt: nowISO() },
    { id: nid('gs'), schoolId, guardianId: parents[1].id, studentId: students[2].id, status: 'verified', createdAt: nowISO() },
    { id: nid('gs'), schoolId, guardianId: parents[2].id, studentId: students[4].id, status: 'verified', createdAt: nowISO() },
  );

  // Academic year, stages, classes, sections
  db.academic_years.push({ id: nid('ay'), schoolId, name: '2025/2026', startDate: '2025-09-01', endDate: '2026-06-30', isCurrent: true });
  const stage1 = { id: nid('stage'), schoolId, name: 'Primary' };
  const stage2 = { id: nid('stage'), schoolId, name: 'Preparatory' };
  db.stages.push(stage1, stage2);

  const class4A = { id: nid('cls'), schoolId, stageId: stage1.id, name: '4A', year: 4 };
  const class4B = { id: nid('cls'), schoolId, stageId: stage1.id, name: '4B', year: 4 };
  const class7A = { id: nid('cls'), schoolId, stageId: stage2.id, name: '7A', year: 7 };
  db.classes.push(class4A, class4B, class7A);

  const secA = { id: nid('sec'), schoolId, classId: class4A.id, name: 'A' };
  const secB = { id: nid('sec'), schoolId, classId: class4B.id, name: 'B' };
  const sec7 = { id: nid('sec'), schoolId, classId: class7A.id, name: 'A' };
  db.sections.push(secA, secB, sec7);

  const classByName = { '4A': class4A, '4B': class4B, '7A': class7A };
  const sectionByName = { '4A': secA, '4B': secB, '7A': sec7 };
  students.forEach((student) => {
    const cls = classByName[student.class];
    db.students.push({ id: nid('student'), schoolId, userId: student.id, name: student.name, classId: cls.id, sectionId: sectionByName[student.class].id, studentCode: student.code });
    const user = db.users.find((u) => u.id === student.id);
    if (user) user.studentCode = student.code;
  });

  const subjectNames = ['Math', 'Science', 'English', 'Arabic', 'History', 'Art'];
  const subjects = subjectNames.map((s) => ({ id: nid('subj'), schoolId, name: s, code: s.slice(0, 3).toUpperCase() }));
  db.subjects.push(...subjects);

  const subjMap = Object.fromEntries(subjects.map((s) => [s.name, s.id]));
  const teacherBySubject = Object.fromEntries(teachers.map((t) => [t.subject, t.id]));

  // Teacher assignments: each teacher assigned to subjects across classes
  db.teacher_assignments.push(
    { id: nid('ta'), schoolId, teacherId: teacherBySubject['Math'], subjectId: subjMap['Math'], classId: class4A.id, sectionId: secA.id },
    { id: nid('ta'), schoolId, teacherId: teacherBySubject['Math'], subjectId: subjMap['Math'], classId: class4B.id, sectionId: secB.id },
    { id: nid('ta'), schoolId, teacherId: teacherBySubject['Science'], subjectId: subjMap['Science'], classId: class4A.id, sectionId: secA.id },
    { id: nid('ta'), schoolId, teacherId: teacherBySubject['Science'], subjectId: subjMap['Science'], classId: class4B.id, sectionId: secB.id },
    { id: nid('ta'), schoolId, teacherId: teacherBySubject['English'], subjectId: subjMap['English'], classId: class4A.id, sectionId: secA.id },
    { id: nid('ta'), schoolId, teacherId: teacherBySubject['English'], subjectId: subjMap['English'], classId: class4B.id, sectionId: secB.id },
    { id: nid('ta'), schoolId, teacherId: teacherBySubject['Arabic'], subjectId: subjMap['Arabic'], classId: class4A.id, sectionId: secA.id },
    { id: nid('ta'), schoolId, teacherId: teacherBySubject['History'], subjectId: subjMap['History'], classId: class7A.id, sectionId: sec7.id },
    { id: nid('ta'), schoolId, teacherId: teacherBySubject['Art'], subjectId: subjMap['Art'], classId: class7A.id, sectionId: sec7.id },
  );

  // Classrooms + periods (Mon-Fri, 6 periods + break at index 3)
  db.classrooms.push(
    { id: nid('room'), schoolId, name: 'Room 1', capacity: 30 },
    { id: nid('room'), schoolId, name: 'Room 2', capacity: 30 },
    { id: nid('room'), schoolId, name: 'Room 3', capacity: 35 },
    { id: nid('room'), schoolId, name: 'Room 4', capacity: 35 },
  );
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];
  const slotTimes = [['08:00', '08:45'], ['08:45', '09:30'], ['09:30', '10:15'], ['10:15', '10:45'], ['10:45', '11:30'], ['11:30', '12:15'], ['12:15', '13:00']];
  dayNames.forEach((day, di) => {
    slotTimes.forEach(([start, end], si) => {
      db.periods.push({
        id: nid('per'), schoolId, day: di + 1, dayName: day, slotIndex: si,
        startTime: start, endTime: end, isBreak: si === 3,
      });
    });
  });

  // A few lessons for class 4A so timetable shows something
  const roomIds = db.classrooms.map((r) => r.id);
  const lessons = [
    { cls: class4A, sec: secA, subj: 'Math', day: 1, slot: 0 },
    { cls: class4A, sec: secA, subj: 'Science', day: 1, slot: 1 },
    { cls: class4A, sec: secA, subj: 'English', day: 1, slot: 2 },
    { cls: class4A, sec: secA, subj: 'Math', day: 2, slot: 0 },
    { cls: class4A, sec: secA, subj: 'Arabic', day: 2, slot: 1 },
    { cls: class4A, sec: secA, subj: 'Science', day: 3, slot: 0 },
    { cls: class4A, sec: secA, subj: 'English', day: 3, slot: 1 },
    { cls: class4A, sec: secA, subj: 'Math', day: 4, slot: 0 },
  ];
  lessons.forEach((l) => {
    db.lessons.push({
      id: nid('lesson'), schoolId, classId: l.cls.id, sectionId: l.sec.id,
      subjectId: subjMap[l.subj], teacherId: teacherBySubject[l.subj],
      classroomId: roomIds[Math.floor(Math.random() * roomIds.length)],
      day: l.day, slot: l.slot, slotIndex: l.slot, weekType: 'every', source: 'seed',
    });
  });

  // Teacher attendance today
  const today = todayISO();
  teachers.forEach((t) => {
    db.teacher_attendance.push({
      id: nid('ta'), schoolId, teacherId: t.id, date: today,
      checkIn: '07:55', checkOut: null, status: 'present', note: '', createdAt: nowISO(),
    });
  });

  // Student attendance today (mostly present)
  const week = weekNumber(today);
  students.forEach((s, i) => {
    db.student_attendance.push({
      id: nid('sa'), schoolId, studentId: s.id, classId: s.class === '4A' ? class4A.id : s.class === '4B' ? class4B.id : class7A.id,
      date: today, status: i === 3 ? 'absent' : i === 5 ? 'late' : 'present',
      recordedBy: teacherBySubject['Math'], createdAt: nowISO(),
    });
  });

  // Weekly evaluations for students (Math teacher, current week)
  students.slice(0, 4).forEach((s, i) => {
    db.weekly_evaluations.push({
      id: nid('eval'), schoolId, studentId: s.id, teacherId: teacherBySubject['Math'],
      subjectId: subjMap['Math'], week, year: '2025/2026',
      rating: 3 + (i % 3), comment: 'Good progress this week.', createdAt: nowISO(),
    });
  });

  // One assessment + grades
  const asmt = { id: nid('asmt'), schoolId, classId: class4A.id, subjectId: subjMap['Math'], name: 'Midterm Exam', date: today, maxScore: 20 };
  db.assessments.push(asmt);
  students.slice(0, 2).forEach((s, i) => {
    db.grades.push({ id: nid('grade'), schoolId, assessmentId: asmt.id, studentId: s.id, score: 15 + i * 2, createdAt: nowISO() });
  });

  // Notifications
  db.notifications.push(
    { id: nid('notif'), schoolId, userId: admin.id, type: 'info', title: 'Welcome to EduFlow', body: 'Your school workspace is ready.', read: false, createdAt: nowISO() },
    { id: nid('notif'), schoolId, userId: teacherBySubject['Math'], type: 'info', title: 'Timetable published', body: 'The new timetable has been published.', read: false, createdAt: nowISO() },
  );

  db.meta.seeded = true;
  return db;
}

export default { buildSeed };
