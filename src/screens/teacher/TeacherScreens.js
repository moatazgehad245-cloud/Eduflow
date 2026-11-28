import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useApp } from '../../store/AppContext';
import { useNav } from '../../navigation/Router';
import {
  Screen, Header, Card, Button, Select, Badge, ListItem, Avatar, EmptyState,
  StarRating, ModalSheet, StatCard, Tabs, Table, Toast, Input,
} from '../../components/ui';
import { colors, spacing, radius, typography } from '../../core/theme';
import { translate as t } from '../../core/i18n';
import { todayISO, weekNumber, formatDate } from '../../core/utils';
import { TimetableGrid } from '../schedule/ScheduleScreens';
import { createNotification } from '../../services/notifications';

export function TeacherDashboard() {
  const { currentUser, repo, lang } = useApp();
  const { navigate } = useNav();
  const myLessons = repo.all('lessons').filter((l) => l.teacherId === currentUser.id);
  const myAssignments = repo.all('teacher_assignments').filter((a) => a.teacherId === currentUser.id);
  const myClasses = [...new Set(myAssignments.map((a) => a.classId))].length;
  const today = todayISO();
  const todaysLessons = myLessons.filter((l) => l.day === new Date(today).getDay() + 1);
  return (
    <Screen>
      <Header title={t(lang, 'welcome') + ', ' + currentUser.name.split(' ')[0]} subtitle={t(lang, 'roleTeacher')} />
      <View style={styles.statsRow}>
        <StatCard label={t(lang, 'lessons')} value={myLessons.length} icon="🗓️" color={colors.primary} />
        <StatCard label={t(lang, 'classes')} value={myClasses} icon="🏫" color={colors.secondary} />
      </View>
      <View style={styles.statsRow}>
        <StatCard label={t(lang, 'today')} value={todaysLessons.length} icon="📅" color={colors.success} />
        <StatCard label={t(lang, 'students')} value={repo.all('students').length} icon="🎓" color={colors.warning} />
      </View>
      {[
        { key: 'myTimetable', label: 'My Timetable', icon: '🗓️' },
        { key: 'myClasses', label: 'My Classes', icon: '🏫' },
        { key: 'studentAttendance', label: 'Student Attendance', icon: '📋' },
        { key: 'teacherAttendance', label: 'My Attendance', icon: '⏱️' },
        { key: 'evaluations', label: 'Weekly Evaluations', icon: '⭐' },
        { key: 'grades', label: 'Grades', icon: '📊' },
        { key: 'reportAbsence', label: 'Report Absence', icon: '🚫' },
      ].map((q) => (
        <ListItem key={q.key} title={t(lang, q.label)} avatar={<Text style={{ fontSize: 22 }}>{q.icon}</Text>}
          right={<Text style={{ fontSize: 22, color: colors.textLight }}>›</Text>} onPress={() => navigate(q.key)} />
      ))}
    </Screen>
  );
}

export function MyTimetable() {
  const { currentUser, repo, lang } = useApp();
  const lessons = repo.all('lessons').filter((l) => l.teacherId === currentUser.id);
  const periods = repo.all('periods');
  const subjects = repo.all('subjects');
  const teachers = repo.all('users').filter((u) => u.role === 'teacher');
  const classes = repo.all('classes');
  const rooms = repo.all('classrooms');
  return (
    <Screen>
      <Header title={t(lang, 'myTimetable')} />
      <TimetableGrid lessons={lessons.map((l) => ({ ...l, slot: l.slot ?? l.slotIndex, roomId: l.roomId || l.classroomId }))} periods={periods} subjects={subjects} teachers={teachers} classes={classes} rooms={rooms} lang={lang} highlightTeacherId={currentUser.id} />
    </Screen>
  );
}

export function MyClasses() {
  const { currentUser, repo, lang } = useApp();
  const { navigate } = useNav();
  const assignments = repo.all('teacher_assignments').filter((a) => a.teacherId === currentUser.id);
  const classes = repo.all('classes');
  const subjects = repo.all('subjects');
  const rows = assignments.map((a) => {
    const cls = classes.find((c) => c.id === a.classId);
    const subj = subjects.find((s) => s.id === a.subjectId);
    return { id: a.id, className: cls?.name, subject: subj?.name, classId: a.classId };
  });
  return (
    <Screen>
      <Header title={t(lang, 'myClasses')} />
      {!rows.length ? <EmptyState title={t(lang, 'empty')} /> : null}
      {rows.map((r) => (
        <ListItem key={r.id} title={r.subject} subtitle={`Class ${r.className}`} avatar={<Text style={{ fontSize: 20 }}>📖</Text>}
          right={<Text style={{ fontSize: 22, color: colors.textLight }}>›</Text>} onPress={() => navigate('studentAttendance', { classId: r.classId })} />
      ))}
    </Screen>
  );
}

export function StudentAttendance({ params }) {
  const { currentUser, repo, lang } = useApp();
  const assignedClassIds = new Set(repo.all('teacher_assignments').filter((a) => a.teacherId === currentUser.id).map((a) => a.classId));
  const classes = repo.all('classes').filter((c) => assignedClassIds.has(c.id));
  const [classId, setClassId] = useState(params?.classId || classes[0]?.id || '');
  const students = repo.all('students').filter((s) => s.classId === classId);
  const studentUsers = repo.all('users');
  const [marks, setMarks] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const date = todayISO();
  const existing = repo.all('student_attendance').filter((a) => a.date === date && a.classId === classId);

  const toggleMark = (studentId, status) => setMarks((m) => ({ ...m, [studentId]: status }));

  const submit = () => {
    if (!assignedClassIds.has(classId) || !classId) return;
    students.forEach((s) => {
      const status = marks[s.userId] || 'present';
      const dup = existing.find((a) => a.studentId === s.userId && a.date === date);
      if (dup) repo.update('student_attendance', dup.id, { status, recordedBy: currentUser.id });
      else repo.insert('student_attendance', { studentId: s.userId, classId, date, status, recordedBy: currentUser.id });
      if (status === 'absent') {
        const parentLink = repo.all('guardian_students').find((g) => g.studentId === s.userId);
        if (parentLink && repo.all('schools')[0]?.settings?.notifyParentsOnAbsence) {
          createNotification(repo.db, { schoolId: repo.ctx.schoolId, userId: parentLink.guardianId, type: 'warning', title: 'Absence alert', body: `Your child was marked absent today.` });
        }
      }
    });
    setSubmitted(true);
  };

  return (
    <Screen>
      <Header title={t(lang, 'markAttendance')} />
      <Card>
        <Select label={t(lang, 'class')} value={classId} options={classes.map((c) => ({ value: c.id, label: c.name }))} onChange={setClassId} />
        <Text style={styles.rowSub}>{formatDate(date, lang)} · {students.length} students</Text>
        {submitted ? <Toast message="Attendance submitted" type="success" /> : null}
      </Card>
      {students.map((s) => {
        const u = studentUsers.find((x) => x.id === s.userId);
        const status = marks[s.userId] || existing.find((a) => a.studentId === s.userId)?.status || 'present';
        return (
          <Card key={s.id} style={styles.attRow}>
            <Avatar name={u?.name} />
            <Text style={[styles.rowTitle, { flex: 1, marginLeft: spacing.sm }]}>{u?.name}</Text>
            {['present', 'late', 'absent'].map((st) => (
              <TouchableOpacity key={st} onPress={() => toggleMark(s.userId, st)}
                style={[styles.statusBtn, status === st && styles.statusBtnActive]}>
                <Text style={[styles.statusText, status === st && styles.statusTextActive]}>{t(lang, st)}</Text>
              </TouchableOpacity>
            ))}
          </Card>
        );
      })}
      <Button title={t(lang, 'submitAttendance')} onPress={submit} />
    </Screen>
  );
}

export function TeacherAttendance() {
  const { currentUser, repo, lang } = useApp();
  const today = todayISO();
  const myRecs = repo.all('teacher_attendance').filter((a) => a.teacherId === currentUser.id);
  const todayRec = myRecs.find((a) => a.date === today);
  const [checkIn, setCheckIn] = useState(todayRec?.checkIn || '');
  const [checkOut, setCheckOut] = useState(todayRec?.checkOut || '');
  const [status, setStatus] = useState(todayRec?.status || 'present');

  const save = () => {
    if (todayRec) repo.update('teacher_attendance', todayRec.id, { checkIn, checkOut, status });
    else repo.insert('teacher_attendance', { teacherId: currentUser.id, date: today, checkIn, checkOut, status });
  };

  return (
    <Screen>
      <Header title={t(lang, 'attendance')} />
      <Card>
        <Text style={styles.rowTitle}>{formatDate(today, lang)}</Text>
        <Select label="Status" value={status} options={['present', 'late', 'absent'].map((s) => ({ value: s, label: t(lang, s) }))} onChange={setStatus} />
        <Input label={t(lang, 'checkIn')} value={checkIn} onChangeText={setCheckIn} placeholder="08:00" />
        <Input label={t(lang, 'checkOut')} value={checkOut} onChangeText={setCheckOut} placeholder="14:00" />
        <Button title={t(lang, 'save')} onPress={save} />
      </Card>
      <SectionTitle lang={lang}>{t(lang, 'monthlySummary')}</SectionTitle>
      {myRecs.slice().reverse().slice(0, 20).map((r) => (
        <ListItem key={r.id} title={formatDate(r.date, lang)} subtitle={`${r.status} · in ${r.checkIn || '—'} · out ${r.checkOut || '—'}`}
          right={<Badge label={r.status} color={r.status === 'absent' ? colors.danger : r.status === 'late' ? colors.warning : colors.success} />} />
      ))}
    </Screen>
  );
}

export function Evaluations() {
  const { currentUser, repo, lang } = useApp();
  const myAssignments = repo.all('teacher_assignments').filter((assignment) => assignment.teacherId === currentUser.id);
  const permittedClassIds = new Set(myAssignments.map((assignment) => assignment.classId));
  const permittedSubjectIds = new Set(myAssignments.map((assignment) => assignment.subjectId));
  const classes = repo.all('classes').filter((item) => permittedClassIds.has(item.id));
  const subjects = repo.all('subjects').filter((item) => permittedSubjectIds.has(item.id));
  const week = weekNumber();
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [ratings, setRatings] = useState({});
  const [comments, setComments] = useState({});
  const students = repo.all('students').filter((s) => s.classId === classId);
  const studentUsers = repo.all('users');
  const existingEvals = repo.all('weekly_evaluations');

  const save = () => {
    const validPair = myAssignments.some((assignment) => assignment.classId === classId && assignment.subjectId === subjectId);
    if (!validPair) return;
    students.forEach((s) => {
      const rating = ratings[s.userId];
      if (!rating) return;
      const dup = existingEvals.find((e) => e.studentId === s.userId && e.teacherId === currentUser.id && e.subjectId === subjectId && e.week === week);
      if (dup) repo.update('weekly_evaluations', dup.id, { rating, comment: comments[s.userId] || '' });
      else repo.insert('weekly_evaluations', { studentId: s.userId, teacherId: currentUser.id, subjectId, week, year: '2025/2026', rating, comment: comments[s.userId] || '' });
    });
  };

  return (
    <Screen>
      <Header title={t(lang, 'weeklyEvaluation')} subtitle={`Week ${week}`} />
      <Card>
        <Select label={t(lang, 'class')} value={classId} options={classes.map((c) => ({ value: c.id, label: c.name }))} onChange={setClassId} />
        <Select label={t(lang, 'subject')} value={subjectId} options={subjects.map((s) => ({ value: s.id, label: s.name }))} onChange={setSubjectId} />
      </Card>
      {students.map((s) => {
        const u = studentUsers.find((x) => x.id === s.userId);
        const prev = existingEvals.find((e) => e.studentId === s.userId && e.subjectId === subjectId);
        return (
          <Card key={s.id}>
            <Text style={styles.rowTitle}>{u?.name}</Text>
            {prev ? <Text style={styles.rowSub}>Previous: {prev.rating}★</Text> : null}
            <View style={styles.evalRow}>
              <StarRating value={ratings[s.userId] || 0} onChange={(v) => setRatings((m) => ({ ...m, [s.userId]: v }))} />
            </View>
            <Input placeholder="Comment (optional)" value={comments[s.userId] || ''} onChangeText={(v) => setComments((m) => ({ ...m, [s.userId]: v }))} />
          </Card>
        );
      })}
      <Button title={t(lang, 'save')} onPress={save} />
    </Screen>
  );
}

export function Grades() {
  const { currentUser, repo, lang } = useApp();
  const myAssignments = repo.all('teacher_assignments').filter((assignment) => assignment.teacherId === currentUser.id);
  const permittedClasses = new Set(myAssignments.map((assignment) => assignment.classId));
  const permittedSubjects = new Set(myAssignments.map((assignment) => assignment.subjectId));
  const assessments = repo.all('assessments').filter((assessment) => permittedClasses.has(assessment.classId) && permittedSubjects.has(assessment.subjectId));
  const [assessmentId, setAssessmentId] = useState(assessments[0]?.id || '');
  const [scores, setScores] = useState({});
  const assessment = assessments.find((a) => a.id === assessmentId);
  const students = repo.all('students').filter((s) => s.classId === assessment?.classId);
  const studentUsers = repo.all('users');
  const existingGrades = repo.all('grades').filter((g) => g.assessmentId === assessmentId);

  const save = () => {
    students.forEach((s) => {
      const score = scores[s.userId];
      if (score === undefined) return;
      const dup = existingGrades.find((g) => g.studentId === s.userId);
      if (dup) repo.update('grades', dup.id, { score: Number(score) });
      else repo.insert('grades', { assessmentId, studentId: s.userId, score: Number(score) });
    });
  };

  return (
    <Screen>
      <Header title={t(lang, 'grades')} />
      <Card>
        <Select label={t(lang, 'assessments')} value={assessmentId} options={assessments.map((a) => ({ value: a.id, label: `${a.name} (${a.maxScore})` }))} onChange={setAssessmentId} />
      </Card>
      {students.map((s) => {
        const u = studentUsers.find((x) => x.id === s.userId);
        const prev = existingGrades.find((g) => g.studentId === s.userId);
        return (
          <ListItem key={s.id} title={u?.name} avatar={<Avatar name={u?.name} />}
            right={
              <Input style={{ width: 90 }} value={scores[s.userId] !== undefined ? String(scores[s.userId]) : prev ? String(prev.score) : ''}
                onChangeText={(v) => setScores((m) => ({ ...m, [s.userId]: v }))} keyboardType="numeric" />
            } />
        );
      })}
      <Button title={t(lang, 'save')} onPress={save} />
    </Screen>
  );
}

export function ReportAbsence() {
  const { currentUser, repo, lang } = useApp();
  const teachers = repo.all('users').filter((u) => u.role === 'teacher');
  const [reason, setReason] = useState('');
  const [reported, setReported] = useState(false);
  const submit = () => {
    createNotification(repo.db, { schoolId: repo.ctx.schoolId, userId: repo.all('users').find((u) => u.role === 'admin')?.id, type: 'warning', title: 'Teacher absence reported', body: `${currentUser.name} reported absence: ${reason || 'no reason'}` });
    setReported(true);
  };
  return (
    <Screen>
      <Header title={t(lang, 'reportAbsence')} />
      <Card>
        {reported ? <Toast message="Absence reported to admin" type="success" /> : null}
        <Text style={styles.rowTitle}>{currentUser.name}</Text>
        <Input label="Reason" value={reason} onChangeText={setReason} multiline />
        <Button title="Report absence" onPress={submit} />
      </Card>
    </Screen>
  );
}

function SectionTitle({ children }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  attRow: { flexDirection: 'row', alignItems: 'center' },
  statusBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.background, marginLeft: 4 },
  statusBtnActive: { backgroundColor: colors.primary },
  statusText: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  statusTextActive: { color: colors.white },
  evalRow: { marginVertical: spacing.sm },
  rowTitle: { ...typography.title, color: colors.text },
  rowSub: { ...typography.small, color: colors.textMuted, marginTop: 4 },
  sectionTitle: { ...typography.title, color: colors.text, marginTop: spacing.md, marginBottom: spacing.sm },
});
