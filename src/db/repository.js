// Tenant-scoped data access layer.
// Enforces strict school isolation: every school-scoped query is filtered by the
// active schoolId. Insert/update/remove also write audit log entries.

import { uid, nowISO } from '../core/utils';

// All collections except 'schools' (global registry) and 'sync_queue' (device-local)
// are scoped to a school.
const SCHOOL_SCOPED = [
  'memberships', 'teachers', 'students', 'guardians', 'guardian_students',
  'academic_years', 'stages', 'classes', 'sections', 'subjects',
  'teacher_assignments', 'classrooms', 'periods', 'lessons',
  'teacher_attendance', 'student_attendance', 'weekly_evaluations',
  'assessments', 'grades', 'notifications', 'substitute_assignments',
  'join_codes', 'audit_logs', 'import_reports', 'users',
];

export class Repository {
  constructor(db, ctx = {}, onMutate) {
    this.db = db;
    this.ctx = ctx; // { schoolId, userId, role }
    this.onMutate = onMutate;
  }

  withCtx(ctx) {
    return new Repository(this.db, { ...this.ctx, ...ctx });
  }

  _scoped(col) {
    const items = this.db[col] || [];
    if (SCHOOL_SCOPED.includes(col)) {
      // Fail closed: no tenant context must never expose all tenant records.
      if (!this.ctx.schoolId) return [];
      return items.filter((i) => i.schoolId === this.ctx.schoolId);
    }
    if (col === 'schools' && this.ctx.schoolId) {
      return items.filter((i) => i.id === this.ctx.schoolId);
    }
    return items;
  }

  all(col) {
    return [...this._scoped(col)];
  }

  find(col, pred) {
    return this._scoped(col).filter(pred);
  }

  get(col, id) {
    return this._scoped(col).find((i) => i.id === id) || null;
  }

  count(col) {
    return this._scoped(col).length;
  }

  insert(col, item) {
    const rec = {
      id: item.id || uid(col.slice(0, -1)),
      ...item,
      createdAt: item.createdAt || nowISO(),
    };
    if (SCHOOL_SCOPED.includes(col)) {
      if (!this.ctx.schoolId) throw new Error('Tenant context required for school data');
      if (rec.schoolId && rec.schoolId !== this.ctx.schoolId) {
        throw new Error('Tenant isolation violation: cannot insert a record for another school');
      }
      rec.schoolId = this.ctx.schoolId;
    }
    if (col === 'schools' && this.ctx.schoolId && rec.id !== this.ctx.schoolId) {
      throw new Error('Tenant isolation violation: cannot insert another school');
    }
    this.db[col] = this.db[col] || [];
    this.db[col].push(rec);
    this._audit('create', col, rec.id);
    return rec;
  }

  update(col, id, patch) {
    const idx = this.db[col].findIndex((i) => i.id === id);
    if (idx === -1) return null;
    const existing = this.db[col][idx];
    if (SCHOOL_SCOPED.includes(col) && (!this.ctx.schoolId || existing.schoolId !== this.ctx.schoolId)) {
      throw new Error('Tenant isolation violation: cannot modify record without matching school context');
    }
    if (col === 'schools' && (!this.ctx.schoolId || existing.id !== this.ctx.schoolId)) {
      throw new Error('Tenant isolation violation: cannot modify another school');
    }
    if (SCHOOL_SCOPED.includes(col) && patch.schoolId && patch.schoolId !== this.ctx.schoolId) {
      throw new Error('Tenant isolation violation: school ownership cannot be changed');
    }
    this.db[col][idx] = { ...existing, ...patch, schoolId: existing.schoolId, updatedAt: nowISO() };
    this._audit('update', col, id);
    return this.db[col][idx];
  }

  remove(col, id) {
    const idx = this.db[col].findIndex((i) => i.id === id);
    if (idx === -1) return false;
    const existing = this.db[col][idx];
    if (SCHOOL_SCOPED.includes(col) && (!this.ctx.schoolId || existing.schoolId !== this.ctx.schoolId)) {
      throw new Error('Tenant isolation violation: cannot delete record without matching school context');
    }
    if (col === 'schools' && (!this.ctx.schoolId || existing.id !== this.ctx.schoolId)) {
      throw new Error('Tenant isolation violation: cannot delete another school');
    }
    this.db[col].splice(idx, 1);
    this._audit('delete', col, id);
    return true;
  }

  _audit(action, entity, entityId) {
    if (!this.ctx.userId) return;
    this.db.audit_logs = this.db.audit_logs || [];
    this.db.audit_logs.push({
      id: uid('audit'),
      schoolId: this.ctx.schoolId,
      userId: this.ctx.userId,
      role: this.ctx.role,
      action,
      entity,
      entityId,
      timestamp: nowISO(),
    });
    if (this.onMutate) this.onMutate();
  }
}

export function createRepository(db, ctx, onMutate) {
  return new Repository(db, ctx, onMutate);
}

export default { Repository, createRepository };
