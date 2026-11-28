// Authentication, RBAC, and school joining/registration flows.

import { ROLES } from './schema';
import { uid, nowISO, isValidEmail } from '../core/utils';
import {
  randomSalt, hashPassword, verifyPassword, randomToken, randomJoinCode,
} from './hash';
import { createRepository } from './repository';

// ---- RBAC ----
export const PERMISSIONS = {
  SCHOOL_MANAGE: 'school.manage',
  TEACHER_MANAGE: 'teacher.manage',
  STUDENT_MANAGE: 'student.manage',
  PARENT_MANAGE: 'parent.manage',
  CLASS_MANAGE: 'class.manage',
  SUBJECT_MANAGE: 'subject.manage',
  IMPORT: 'data.import',
  TIMETABLE_MANAGE: 'timetable.manage',
  TIMETABLE_VIEW: 'timetable.view',
  SUBSTITUTE_MANAGE: 'substitute.manage',
  ATTENDANCE_MANAGE: 'attendance.manage',
  ATTENDANCE_RECORD: 'attendance.record',
  EVALUATE: 'evaluate',
  GRADE_MANAGE: 'grade.manage',
  VIEW_REPORTS: 'reports.view',
  SETTINGS_MANAGE: 'settings.manage',
  AUDIT_VIEW: 'audit.view',
  JOIN_CODE_MANAGE: 'joincode.manage',
  APPROVE_USERS: 'users.approve',
  NOTIFICATIONS_SEND: 'notifications.send',
};

const ALL = Object.values(PERMISSIONS);

export const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: ALL,
  [ROLES.SCHEDULE]: [
    PERMISSIONS.TIMETABLE_MANAGE, PERMISSIONS.TIMETABLE_VIEW,
    PERMISSIONS.SUBSTITUTE_MANAGE, PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.NOTIFICATIONS_SEND, PERMISSIONS.ATTENDANCE_MANAGE,
  ],
  [ROLES.TEACHER]: [
    PERMISSIONS.TIMETABLE_VIEW, PERMISSIONS.ATTENDANCE_RECORD,
    PERMISSIONS.EVALUATE, PERMISSIONS.GRADE_MANAGE,
  ],
  [ROLES.STUDENT]: [PERMISSIONS.TIMETABLE_VIEW],
  [ROLES.PARENT]: [PERMISSIONS.TIMETABLE_VIEW],
};

export function hasPermission(role, permission) {
  const perms = ROLE_PERMISSIONS[role] || [];
  return perms.includes(permission) || perms.includes('*');
}

export function can(role, permission) {
  return hasPermission(role, permission);
}

// ---- Session ----
export function createSession(user) {
  return {
    token: randomToken(48),
    userId: user.id,
    schoolId: user.schoolId || null,
    role: user.role,
    createdAt: nowISO(),
  };
}

export function getSessionUser(db, session) {
  if (!session || !session.userId) return null;
  const user = (db.users || []).find((u) => u.id === session.userId && u.schoolId === session.schoolId);
  return user && user.status === 'active' ? user : null;
}

// ---- Flows ----

export function createSchool(db, { name, adminName, email, password }) {
  if (!name || !adminName || !isValidEmail(email) || !password) {
    throw new Error('Invalid school registration data');
  }
  if (password.length < 6) throw new Error('Password must be at least 6 characters');
  const schoolId = uid('school');
  const school = {
    id: schoolId, name, logo: null, joinCode: randomJoinCode(),
    settings: { language: 'en', notifyParentsOnAbsence: true, workingDays: [1,2,3,4,5] },
    createdAt: nowISO(),
  };
  db.schools.push(school);

  const salt = randomSalt();
  const admin = {
    id: uid('user'), schoolId, name: adminName, email: email.toLowerCase(),
    phone: '', role: ROLES.ADMIN, status: 'active',
    passwordHash: hashPassword(password, salt), salt, createdAt: nowISO(),
  };
  db.users.push(admin);
  db.memberships.push({ id: uid('mem'), schoolId, userId: admin.id, role: ROLES.ADMIN, createdAt: nowISO() });
  db.join_codes.push({ id: uid('jc'), schoolId, code: school.joinCode, role: null, active: true, createdAt: nowISO() });
  return { school, user: admin };
}

export function registerUser(db, { name, email, password, phone, role, joinCode }) {
  if (!name || !isValidEmail(email) || !password || !Object.values(ROLES).includes(role)) {
    throw new Error('Missing or invalid registration fields');
  }
  if (password.length < 6) throw new Error('Password must be at least 6 characters');
  if (!joinCode) throw new Error('A school joining code is required');
  const emailNorm = email.toLowerCase();
  if (db.users.some((u) => u.email === emailNorm)) {
    throw new Error('An account with this email already exists');
  }

  const jc = db.join_codes.find((j) => j.code === joinCode.toUpperCase() && j.active);
  if (!jc) throw new Error('Invalid or inactive school joining code');
  const schoolId = jc.schoolId;

  // Role must match the join code's intended role if restricted
  if (jc.role && jc.role !== role) {
    throw new Error('This joining code is restricted to another role');
  }

  const salt = randomSalt();
  const user = {
    id: uid('user'), schoolId, name, email: emailNorm, phone: phone || '',
    role, status: role === ROLES.STUDENT || role === ROLES.PARENT || role === ROLES.SCHEDULE ? 'pending' : 'active',
    passwordHash: hashPassword(password, salt), salt, createdAt: nowISO(),
  };
  db.users.push(user);
  db.memberships.push({ id: uid('mem'), schoolId, userId: user.id, role, status: user.status, createdAt: nowISO() });
  return { user, school: db.schools.find((s) => s.id === schoolId) };
}

export function login(db, email, password) {
  const emailNorm = (email || '').toLowerCase();
  const user = db.users.find((u) => u.email === emailNorm);
  if (!user) throw new Error('Invalid email or password');
  if (!verifyPassword(password, user.salt, user.passwordHash)) {
    throw new Error('Invalid email or password');
  }
  if (user.status === 'pending') {
    throw new Error('Your account is awaiting administrator approval');
  }
  if (user.status === 'inactive') {
    throw new Error('Your account has been deactivated');
  }
  return user;
}

export function linkParentChild(db, parentId, childCode) {
  const parent = db.users.find((u) => u.id === parentId);
  if (!parent || parent.role !== ROLES.PARENT) throw new Error('Only parents can link children');
  const child = db.users.find((u) => u.role === ROLES.STUDENT && (u.joinCode === childCode || u.studentCode === childCode || u.id === childCode));
  if (!child) throw new Error('No student found with that code');
  if (child.schoolId !== parent.schoolId) throw new Error('Student belongs to another school');
  const existing = db.guardian_students.find(
    (g) => g.guardianId === parentId && g.studentId === child.id,
  );
  if (existing) throw new Error('This child is already linked');
  db.guardian_students.push({
    id: uid('gs'), schoolId: parent.schoolId, guardianId: parentId,
    studentId: child.id, status: 'pending', createdAt: nowISO(),
  });
  return child;
}

export function createJoinCode(db, schoolId, role) {
  const code = randomJoinCode();
  db.join_codes.push({ id: uid('jc'), schoolId, code, role: role || null, active: true, createdAt: nowISO() });
  return code;
}

export function audit(db, schoolId, userId, role, action, entity, entityId) {
  db.audit_logs.push({ id: uid('audit'), schoolId, userId, role, action, entity, entityId, timestamp: nowISO() });
}

export default {
  PERMISSIONS, ROLE_PERMISSIONS, hasPermission, can, createSession, getSessionUser,
  createSchool, registerUser, login, linkParentChild, createJoinCode, audit,
};
