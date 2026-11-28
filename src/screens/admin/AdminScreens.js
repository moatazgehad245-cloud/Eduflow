import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useApp } from '../../store/AppContext';
import { useNav } from '../../navigation/Router';
import {
  Screen, Header, Card, Button, Input, Select, Badge, ListItem, Avatar,
  ModalSheet, StatCard, Table, EmptyState, SearchBar, Tabs, Toast,
} from '../../components/ui';
import { colors, spacing, radius, typography } from '../../core/theme';
import { translate as t } from '../../core/i18n';
import { uid, formatDate } from '../../core/utils';
import { randomSalt, hashPassword } from '../../db/hash';

function SectionTitle({ children, lang }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

// ---------- Dashboard ----------
export function AdminDashboard() {
  const { repo, lang } = useApp();
  const { navigate } = useNav();
  const teachers = repo.all('teachers').length;
  const students = repo.all('students').length;
  const classes = repo.all('classes').length;
  const subjects = repo.all('subjects').length;
  const lessons = repo.all('lessons').length;
  const joinCodes = repo.all('join_codes').length;

  const quick = [
    { key: 'teachers', label: 'teachers', icon: '👩‍🏫', count: teachers },
    { key: 'students', label: 'students', icon: '🎓', count: students },
    { key: 'classes', label: 'classes', icon: '🏫', count: classes },
    { key: 'subjects', label: 'subjects', icon: '📚', count: subjects },
    { key: 'timetable', label: 'timetable', icon: '🗓️', count: lessons },
    { key: 'joincodes', label: 'joiningCodes', icon: '🔑', count: joinCodes },
  ];

  return (
    <Screen>
      <Header title={t(lang, 'dashboard')} subtitle={t(lang, 'roleAdmin')} />
      <View style={styles.statsRow}>
        <StatCard label={t(lang, 'teachers')} value={teachers} icon="👩‍🏫" color={colors.primary} />
        <StatCard label={t(lang, 'students')} value={students} icon="🎓" color={colors.secondary} />
      </View>
      <View style={styles.statsRow}>
        <StatCard label={t(lang, 'classes')} value={classes} icon="🏫" color={colors.success} />
        <StatCard label={t(lang, 'subjects')} value={subjects} icon="📚" color={colors.warning} />
      </View>
      <SectionTitle lang={lang}>Management</SectionTitle>
      {quick.map((q) => (
        <ListItem key={q.key} title={t(lang, q.label)} subtitle={`${q.count} records`} avatar={<Text style={{ fontSize: 22 }}>{q.icon}</Text>}
          right={<Text style={styles.chevron}>›</Text>} onPress={() => navigate(q.key)} />
      ))}
    </Screen>
  );
}

// ---------- Generic simple CRUD (stages/years/classrooms/subjects) ----------
function SimpleCrud({ collection, title, labelKey, nameLabel, extraFields = [] }) {
  const { repo, lang } = useApp();
  const items = repo.all(collection);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({});
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const openAdd = () => { setForm({}); setEditing(null); setError(''); setOpen(true); };
  const openEdit = (item) => { setForm({ ...item }); setEditing(item); setError(''); setOpen(true); };

  const save = () => {
    if (!form.name) { setError('Name is required'); return; }
    if (editing) repo.update(collection, editing.id, form);
    else repo.insert(collection, { ...form });
    setOpen(false);
  };

  return (
    <Screen>
      <Header title={title} right={<Button title={t(lang, 'add')} size="sm" onPress={openAdd} />} />
      {!items.length ? <EmptyState title={t(lang, 'empty')} /> : null}
      {items.map((item) => (
        <Card key={item.id} style={styles.rowCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{item.name}</Text>
            {extraFields.map((f) => (
              <Text key={f.key} style={styles.rowSub}>{f.label}: {item[f.key]}</Text>
            ))}
          </View>
          <View style={styles.rowActions}>
            <TouchableOpacity onPress={() => openEdit(item)}><Text style={styles.linkText}>{t(lang, 'edit')}</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => repo.remove(collection, item.id)}><Text style={[styles.linkText, { color: colors.danger }]}>{t(lang, 'delete')}</Text></TouchableOpacity>
          </View>
        </Card>
      ))}
      <ModalSheet visible={open} onClose={() => setOpen(false)} title={editing ? t(lang, 'edit') : t(lang, 'add')}>
        {error ? <Toast message={error} type="error" /> : null}
        <Input label={nameLabel} value={form.name || ''} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} required />
        {extraFields.map((f) => (
          <Input key={f.key} label={f.label} value={form[f.key] || ''} onChangeText={(v) => setForm((ff) => ({ ...ff, [f.key]: v }))} />
        ))}
        <Button title={t(lang, 'save')} onPress={save} />
      </ModalSheet>
    </Screen>
  );
}

export function ManageStages() { return <SimpleCrud collection="stages" title="Educational Stages" nameLabel="Stage name" />; }
export function ManageYears() { return <SimpleCrud collection="academic_years" title="Academic Years" nameLabel="Year name (e.g. 2025/2026)" extraFields={[{ key: 'startDate', label: 'Start date' }, { key: 'endDate', label: 'End date' }]} />; }
export function ManageClassrooms() { return <SimpleCrud collection="classrooms" title="Classrooms" nameLabel="Classroom name" extraFields={[{ key: 'capacity', label: 'Capacity' }]} />; }

export function ManageSubjects() {
  const { repo, lang } = useApp();
  const items = repo.all('subjects');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({});
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const save = () => {
    if (!form.name) { setError('Name required'); return; }
    if (editing) repo.update('subjects', editing.id, form);
    else repo.insert('subjects', { ...form, code: form.code || form.name.slice(0, 3).toUpperCase() });
    setOpen(false);
  };
  return (
    <Screen>
      <Header title={t(lang, 'subjects')} right={<Button title={t(lang, 'add')} size="sm" onPress={() => { setForm({}); setEditing(null); setOpen(true); }} />} />
      {items.map((s) => (
        <ListItem key={s.id} title={s.name} subtitle={s.code} avatar={<Text style={{ fontSize: 20 }}>📚</Text>}
          right={<Text style={styles.chevron}>›</Text>} onPress={() => { setForm(s); setEditing(s); setOpen(true); }} />
      ))}
      <ModalSheet visible={open} onClose={() => setOpen(false)} title={editing ? 'Edit Subject' : 'Add Subject'}>
        {error ? <Toast message={error} type="error" /> : null}
        <Input label="Name" value={form.name || ''} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <Input label="Code" value={form.code || ''} onChangeText={(v) => setForm((f) => ({ ...f, code: v }))} />
        <Button title={t(lang, 'save')} onPress={save} />
      </ModalSheet>
    </Screen>
  );
}

// ---------- Classes ----------
export function ManageClasses() {
  const { repo, lang } = useApp();
  const items = repo.all('classes');
  const stages = repo.all('stages');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({});
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const save = () => {
    if (!form.name) { setError('Name required'); return; }
    if (editing) repo.update('classes', editing.id, form);
    else repo.insert('classes', { ...form, stageId: form.stageId || stages[0]?.id });
    setOpen(false);
  };
  return (
    <Screen>
      <Header title={t(lang, 'classes')} right={<Button title={t(lang, 'add')} size="sm" onPress={() => { setForm({}); setEditing(null); setOpen(true); }} />} />
      {items.map((c) => {
        const stage = stages.find((s) => s.id === c.stageId);
        return (
          <ListItem key={c.id} title={c.name} subtitle={stage ? stage.name : '—'} avatar={<Text style={{ fontSize: 20 }}>🏫</Text>}
            right={<Text style={styles.chevron}>›</Text>} onPress={() => { setForm(c); setEditing(c); setOpen(true); }} />
        );
      })}
      <ModalSheet visible={open} onClose={() => setOpen(false)} title={editing ? 'Edit Class' : 'Add Class'}>
        {error ? <Toast message={error} type="error" /> : null}
        <Input label="Class name" value={form.name || ''} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <Input label="Year/Grade" value={form.year ? String(form.year) : ''} onChangeText={(v) => setForm((f) => ({ ...f, year: v }))} keyboardType="number-pad" />
        <Select label="Stage" value={form.stageId} options={stages.map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => setForm((f) => ({ ...f, stageId: v }))} />
        <Button title={t(lang, 'save')} onPress={save} />
      </ModalSheet>
    </Screen>
  );
}

// ---------- Teachers ----------
export function ManageTeachers() {
  const { repo, lang } = useApp();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '' });
  const [error, setError] = useState('');
  const subjects = repo.all('subjects');

  const teacherUsers = repo.all('users').filter((u) => u.role === 'teacher');
  const teacherRecs = repo.all('teachers');
  const rows = teacherUsers.filter((u) => u.name.toLowerCase().includes(query.toLowerCase()) || u.email.toLowerCase().includes(query.toLowerCase()));

  const save = () => {
    if (!form.name || !form.email) { setError('Name and email required'); return; }
    if (repo.all('users').some((u) => u.email === form.email.toLowerCase())) { setError('Email already exists'); return; }
    const salt = randomSalt();
    const user = repo.insert('users', {
      name: form.name, email: form.email.toLowerCase(), phone: form.phone,
      role: 'teacher', status: 'active', passwordHash: hashPassword('admin123', salt), salt,
    });
    repo.insert('teachers', { userId: user.id, name: form.name, subject: form.subject });
    setOpen(false); setForm({ name: '', email: '', phone: '', subject: '' });
  };

  return (
    <Screen>
      <Header title={t(lang, 'teachers')} right={<Button title={t(lang, 'add')} size="sm" onPress={() => { setForm({ name: '', email: '', phone: '', subject: '' }); setError(''); setOpen(true); }} />} />
      <SearchBar value={query} onChangeText={setQuery} placeholder={t(lang, 'search')} />
      {!rows.length ? <EmptyState title={t(lang, 'empty')} /> : null}
      {rows.map((u) => {
        const rec = teacherRecs.find((r) => r.userId === u.id);
        return (
          <ListItem key={u.id} title={u.name} subtitle={`${u.email} · ${rec?.subject || '—'}`} avatar={<Avatar name={u.name} />}
            right={<Badge label="teacher" color={colors.primary} />} />
        );
      })}
      <ModalSheet visible={open} onClose={() => setOpen(false)} title="Add Teacher">
        {error ? <Toast message={error} type="error" /> : null}
        <Input label="Full name" value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <Input label="Email" value={form.email} onChangeText={(v) => setForm((f) => ({ ...f, email: v }))} keyboardType="email-address" required />
        <Input label="Phone" value={form.phone} onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))} />
        <Select label="Subject" value={form.subject} options={subjects.map((s) => ({ value: s.name, label: s.name }))} onChange={(v) => setForm((f) => ({ ...f, subject: v }))} />
        <Text style={styles.hint}>Default password: admin123</Text>
        <Button title={t(lang, 'save')} onPress={save} />
      </ModalSheet>
    </Screen>
  );
}

// ---------- Students ----------
export function ManageStudents() {
  const { repo, lang } = useApp();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', class: '' });
  const [error, setError] = useState('');
  const classes = repo.all('classes');

  const studentUsers = repo.all('users').filter((u) => u.role === 'student');
  const rows = studentUsers.filter((u) => u.name.toLowerCase().includes(query.toLowerCase()) || u.email.toLowerCase().includes(query.toLowerCase()));

  const save = () => {
    if (!form.name || !form.email) { setError('Name and email required'); return; }
    if (repo.all('users').some((u) => u.email === form.email.toLowerCase())) { setError('Email already exists'); return; }
    const salt = randomSalt();
    const user = repo.insert('users', {
      name: form.name, email: form.email.toLowerCase(), role: 'student', status: 'active',
      passwordHash: hashPassword('admin123', salt), salt, studentCode: `STU${1000 + studentUsers.length}`,
    });
    repo.insert('students', { userId: user.id, name: form.name, classId: form.class });
    setOpen(false); setForm({ name: '', email: '', class: '' });
  };

  return (
    <Screen>
      <Header title={t(lang, 'students')} right={<Button title={t(lang, 'add')} size="sm" onPress={() => { setForm({ name: '', email: '', class: '' }); setOpen(true); }} />} />
      <SearchBar value={query} onChangeText={setQuery} placeholder={t(lang, 'search')} />
      {!rows.length ? <EmptyState title={t(lang, 'empty')} /> : null}
      {rows.map((u) => {
        const rec = repo.all('students').find((s) => s.userId === u.id);
        const cls = classes.find((c) => c.id === rec?.classId);
        return (
          <ListItem key={u.id} title={u.name} subtitle={`${u.studentCode || ''} · ${cls?.name || '—'}`} avatar={<Avatar name={u.name} />}
            right={<Badge label="student" color={colors.secondary} />} />
        );
      })}
      <ModalSheet visible={open} onClose={() => setOpen(false)} title="Add Student">
        {error ? <Toast message={error} type="error" /> : null}
        <Input label="Full name" value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <Input label="Email" value={form.email} onChangeText={(v) => setForm((f) => ({ ...f, email: v }))} keyboardType="email-address" required />
        <Select label="Class" value={form.class} options={classes.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => setForm((f) => ({ ...f, class: v }))} />
        <Button title={t(lang, 'save')} onPress={save} />
      </ModalSheet>
    </Screen>
  );
}

// ---------- Parents ----------
export function ManageParents() {
  const { repo, lang } = useApp();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [error, setError] = useState('');
  const parentUsers = repo.all('users').filter((u) => u.role === 'parent');
  const rows = parentUsers.filter((u) => u.name.toLowerCase().includes(query.toLowerCase()));
  const students = repo.all('users').filter((u) => u.role === 'student');

  const save = () => {
    if (!form.name || !form.email) { setError('Name and email required'); return; }
    if (repo.all('users').some((u) => u.email === form.email.toLowerCase())) { setError('Email already exists'); return; }
    const salt = randomSalt();
    repo.insert('users', { name: form.name, email: form.email.toLowerCase(), phone: form.phone, role: 'parent', status: 'active', passwordHash: hashPassword('admin123', salt), salt });
    setOpen(false); setForm({ name: '', email: '', phone: '' });
  };

  const linkCount = (pid) => repo.all('guardian_students').filter((g) => g.guardianId === pid && g.status === 'verified').length;
  const pendingLinks = repo.all('guardian_students').filter((g) => g.status === 'pending');

  return (
    <Screen>
      <Header title={t(lang, 'parents')} right={<Button title={t(lang, 'add')} size="sm" onPress={() => { setForm({ name: '', email: '', phone: '' }); setOpen(true); }} />} />
      <SearchBar value={query} onChangeText={setQuery} placeholder={t(lang, 'search')} />
      {!rows.length ? <EmptyState title={t(lang, 'empty')} /> : null}
      {rows.map((u) => (
        <ListItem key={u.id} title={u.name} subtitle={`${u.email} · ${linkCount(u.id)} children`} avatar={<Avatar name={u.name} />}
          right={<Badge label="parent" color={colors.success} />} />
      ))}
      {pendingLinks.map((link) => {
        const parent = parentUsers.find((u) => u.id === link.guardianId);
        const child = students.find((u) => u.id === link.studentId);
        return <ListItem key={link.id} title={`${parent?.name || 'Parent'} → ${child?.name || 'Student'}`} subtitle="Child link approval required" right={<Button title="Approve" size="sm" onPress={() => repo.update('guardian_students', link.id, { status: 'verified', verifiedAt: new Date().toISOString() })} />} />;
      })}
      <ModalSheet visible={open} onClose={() => setOpen(false)} title="Add Parent">
        {error ? <Toast message={error} type="error" /> : null}
        <Input label="Full name" value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <Input label="Email" value={form.email} onChangeText={(v) => setForm((f) => ({ ...f, email: v }))} keyboardType="email-address" required />
        <Input label="Phone" value={form.phone} onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))} />
        <Button title={t(lang, 'save')} onPress={save} />
      </ModalSheet>
    </Screen>
  );
}

// ---------- Assign Teachers ----------
export function AssignTeachers() {
  const { repo, lang } = useApp();
  const teachers = repo.all('users').filter((u) => u.role === 'teacher');
  const subjects = repo.all('subjects');
  const classes = repo.all('classes');
  const sections = repo.all('sections');
  const assignments = repo.all('teacher_assignments');
  const [form, setForm] = useState({ teacherId: '', subjectId: '', classId: '', sectionId: '' });
  const [error, setError] = useState('');

  const add = () => {
    if (!form.teacherId || !form.subjectId || !form.classId) { setError('Teacher, subject and class required'); return; }
    repo.insert('teacher_assignments', form);
    setForm({ teacherId: '', subjectId: '', classId: '', sectionId: '' }); setError('');
  };

  return (
    <Screen>
      <Header title={t(lang, 'assignTeachers')} />
      <Card>
        {error ? <Toast message={error} type="error" /> : null}
        <Select label="Teacher" value={form.teacherId} options={teachers.map((u) => ({ value: u.id, label: u.name }))} onChange={(v) => setForm((f) => ({ ...f, teacherId: v }))} required />
        <Select label="Subject" value={form.subjectId} options={subjects.map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => setForm((f) => ({ ...f, subjectId: v }))} required />
        <Select label="Class" value={form.classId} options={classes.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => setForm((f) => ({ ...f, classId: v }))} required />
        <Select label="Section" value={form.sectionId} options={sections.map((s) => ({ value: s.id, label: s.name }))} onChange={(v) => setForm((f) => ({ ...f, sectionId: v }))} />
        <Button title={t(lang, 'add')} onPress={add} />
      </Card>
      <SectionTitle lang={lang}>Current assignments</SectionTitle>
      {assignments.map((a) => {
        const tr = teachers.find((u) => u.id === a.teacherId);
        const sb = subjects.find((s) => s.id === a.subjectId);
        const cl = classes.find((c) => c.id === a.classId);
        return (
          <ListItem key={a.id} title={sb?.name || '—'} subtitle={`${tr?.name || '—'} → ${cl?.name || '—'}`}
            right={<TouchableOpacity onPress={() => repo.remove('teacher_assignments', a.id)}><Text style={{ color: colors.danger }}>{t(lang, 'delete')}</Text></TouchableOpacity>} />
        );
      })}
    </Screen>
  );
}

// ---------- Joining Codes ----------
export function JoiningCodes() {
  const { repo, makeJoinCode, lang } = useApp();
  const codes = repo.all('join_codes');
  const [role, setRole] = useState('');
  const [newCode, setNewCode] = useState('');

  return (
    <Screen>
      <Header title={t(lang, 'joiningCodes')} />
      <Card>
        <Text style={styles.hint}>Share these codes with teachers, students and parents to join your school.</Text>
        <Select label="Restrict to role (optional)" value={role} options={[{ value: '', label: 'Any role' }, { value: 'teacher', label: 'Teacher' }, { value: 'student', label: 'Student' }, { value: 'parent', label: 'Parent' }]} onChange={setRole} />
        <Button title="Generate new code" onPress={async () => { const c = await makeJoinCode(role || null); setNewCode(c); }} />
        {newCode ? <View style={styles.newCode}><Text style={styles.newCodeText}>{newCode}</Text></View> : null}
      </Card>
      {codes.map((c) => (
        <ListItem key={c.id} title={c.code} subtitle={c.role ? `Role: ${c.role}` : 'Any role'} right={<Badge label={c.active ? 'active' : 'inactive'} color={c.active ? colors.success : colors.textMuted} />} />
      ))}
    </Screen>
  );
}

// ---------- Audit Log ----------
export function AuditLog() {
  const { repo, lang } = useApp();
  const logs = repo.all('audit_logs').slice().reverse();
  const users = repo.all('users');
  return (
    <Screen>
      <Header title={t(lang, 'auditLog')} />
      <Table
        headers={[{ key: 'when', label: 'Time', flex: 1.2 }, { key: 'user', label: 'User', flex: 1.2 }, { key: 'action', label: 'Action', flex: 1 }, { key: 'entity', label: 'Entity', flex: 1 }]}
        rows={logs.slice(0, 50)}
        renderCell={(row, key) => {
          if (key === 'when') return <Text style={styles.tableCell}>{formatDate(row.timestamp.slice(0, 10), lang)}</Text>;
          if (key === 'user') {
            const u = users.find((x) => x.id === row.userId);
            return <Text style={styles.tableCell}>{u?.name || '—'}</Text>;
          }
          return <Text style={styles.tableCell}>{row[key]}</Text>;
        }}
        emptyText={t(lang, 'empty')}
      />
    </Screen>
  );
}

// ---------- Settings ----------
export function AdminSettings() {
  const { school, repo, lang } = useApp();
  const s = school.settings;
  const setSetting = (key, value) => repo.update('schools', school.id, { settings: { ...s, [key]: value } });
  return (
    <Screen>
      <Header title={t(lang, 'settings')} />
      <Card>
        <SectionTitle lang={lang}>{t(lang, 'schoolProfile')}</SectionTitle>
        <Text style={styles.rowTitle}>{school.name}</Text>
        <Text style={styles.rowSub}>Join code: {school.joinCode}</Text>
      </Card>
      <Card>
        <SectionTitle lang={lang}>Notifications</SectionTitle>
        <TouchableOpacity style={styles.toggleRow} onPress={() => setSetting('notifyParentsOnAbsence', !s.notifyParentsOnAbsence)}>
          <Text style={styles.rowTitle}>Notify parents on student absence</Text>
          <Text style={[styles.toggle, s.notifyParentsOnAbsence && styles.toggleOn]}>{s.notifyParentsOnAbsence ? 'ON' : 'OFF'}</Text>
        </TouchableOpacity>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  sectionTitle: { ...typography.title, color: colors.text, marginTop: spacing.md, marginBottom: spacing.sm },
  rowCard: { flexDirection: 'row', alignItems: 'center' },
  rowTitle: { ...typography.title, color: colors.text },
  rowSub: { ...typography.small, color: colors.textMuted, marginTop: 2 },
  rowActions: { flexDirection: 'row', gap: spacing.md },
  linkText: { color: colors.primary, fontWeight: '600', fontSize: 13 },
  chevron: { fontSize: 22, color: colors.textLight },
  hint: { ...typography.small, color: colors.textMuted, marginBottom: spacing.md },
  newCode: { backgroundColor: colors.primaryLight, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md, alignItems: 'center' },
  newCodeText: { fontSize: 24, fontWeight: '800', color: colors.primary, letterSpacing: 2 },
  tableCell: { fontSize: 12, color: colors.text },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.md },
  toggle: { fontWeight: '700', color: colors.textMuted },
  toggleOn: { color: colors.success },
});
