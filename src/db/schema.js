// EduFlow data model — mirrors the relational schema of the spec.
// Every school-scoped collection carries schoolId for strict tenant isolation.

export const COLLECTIONS = [
  'schools',
  'users',
  'memberships',
  'teachers',
  'students',
  'guardians',
  'guardian_students',
  'academic_years',
  'stages',
  'classes',
  'sections',
  'subjects',
  'teacher_assignments',
  'classrooms',
  'periods',
  'lessons',
  'teacher_attendance',
  'student_attendance',
  'weekly_evaluations',
  'assessments',
  'grades',
  'notifications',
  'substitute_assignments',
  'join_codes',
  'audit_logs',
  'sync_queue',
  'import_reports',
];

export function defaultDB() {
  const db = {};
  COLLECTIONS.forEach((c) => { db[c] = []; });
  db.meta = { seeded: false, schemaVersion: 1 };
  return db;
}

export const ROLES = {
  ADMIN: 'admin',
  SCHEDULE: 'schedule',
  TEACHER: 'teacher',
  STUDENT: 'student',
  PARENT: 'parent',
};

export const ROLE_LABELS = {
  admin: 'roleAdmin',
  schedule: 'roleSchedule',
  teacher: 'roleTeacher',
  student: 'roleStudent',
  parent: 'roleParent',
};

export const ATTENDANCE_STATUS = ['present', 'absent', 'late'];
export const EVALUATION_MAX = 5;

export default { COLLECTIONS, defaultDB, ROLES, ROLE_LABELS, ATTENDANCE_STATUS, EVALUATION_MAX };
