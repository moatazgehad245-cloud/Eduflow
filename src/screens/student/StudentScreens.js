import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useApp } from '../../store/AppContext';
import { useNav } from '../../navigation/Router';
import { Screen, Header, Card, ListItem, Badge, StatCard, EmptyState } from '../../components/ui';
import { colors, spacing, typography } from '../../core/theme';
import { translate as t } from '../../core/i18n';
import { formatDate, formatPercent } from '../../core/utils';
import { TimetableGrid } from '../schedule/ScheduleScreens';

export function StudentDashboard() {
  const { currentUser, repo, lang } = useApp();
  const { navigate } = useNav();
  const studentRec = repo.all('students').find((s) => s.userId === currentUser.id);
  const cls = repo.all('classes').find((c) => c.id === studentRec?.classId);
  const myEvals = repo.all('weekly_evaluations').filter((e) => e.studentId === currentUser.id);
  const myGrades = repo.all('grades').filter((g) => g.studentId === currentUser.id);
  const myAttendance = repo.all('student_attendance').filter((a) => a.studentId === currentUser.id);
  const avgRating = myEvals.length ? (myEvals.reduce((s, e) => s + e.rating, 0) / myEvals.length).toFixed(1) : '—';
  const presentPct = myAttendance.length ? myAttendance.filter((a) => a.status === 'present').length / myAttendance.length : 0;

  return (
    <Screen>
      <Header title={currentUser.name.split(' ')[0]} subtitle={cls ? `Class ${cls.name}` : t(lang, 'roleStudent')} />
      <View style={styles.statsRow}>
        <StatCard label={t(lang, 'rating')} value={avgRating} icon="⭐" color={colors.gold} />
        <StatCard label={t(lang, 'attendance')} value={formatPercent(presentPct, lang)} icon="📋" color={colors.success} />
      </View>
      {[
        { key: 'myTimetable', label: 'My Timetable', icon: '🗓️' },
        { key: 'grades', label: 'Grades', icon: '📊' },
        { key: 'attendance', label: 'Attendance', icon: '📋' },
        { key: 'evaluations', label: 'Weekly Evaluations', icon: '⭐' },
      ].map((q) => (
        <ListItem key={q.key} title={t(lang, q.label)} avatar={<Text style={{ fontSize: 22 }}>{q.icon}</Text>}
          right={<Text style={{ fontSize: 22, color: colors.textLight }}>›</Text>} onPress={() => navigate(q.key)} />
      ))}
    </Screen>
  );
}

export function StudentTimetable() {
  const { currentUser, repo, lang } = useApp();
  const studentRec = repo.all('students').find((s) => s.userId === currentUser.id);
  const lessons = repo.all('lessons').filter((l) => l.classId === studentRec?.classId);
  const periods = repo.all('periods');
  const subjects = repo.all('subjects');
  const teachers = repo.all('users').filter((u) => u.role === 'teacher');
  const classes = repo.all('classes');
  const rooms = repo.all('classrooms');
  return (
    <Screen>
      <Header title={t(lang, 'myTimetable')} />
      <TimetableGrid lessons={lessons.map((l) => ({ ...l, slot: l.slot ?? l.slotIndex, roomId: l.roomId || l.classroomId }))} periods={periods} subjects={subjects} teachers={teachers} classes={classes} rooms={rooms} lang={lang} />
    </Screen>
  );
}

export function StudentGrades() {
  const { currentUser, repo, lang } = useApp();
  const grades = repo.all('grades').filter((g) => g.studentId === currentUser.id);
  const assessments = repo.all('assessments');
  const subjects = repo.all('subjects');
  return (
    <Screen>
      <Header title={t(lang, 'grades')} />
      {!grades.length ? <EmptyState title={t(lang, 'empty')} /> : null}
      {grades.map((g) => {
        const a = assessments.find((x) => x.id === g.assessmentId);
        const subj = subjects.find((s) => s.id === a?.subjectId);
        return (
          <ListItem key={g.id} title={a?.name || 'Assessment'} subtitle={subj?.name}
            right={<Badge label={`${g.score}/${a?.maxScore}`} color={colors.primary} />} />
        );
      })}
    </Screen>
  );
}

export function StudentAttendance() {
  const { currentUser, repo, lang } = useApp();
  const recs = repo.all('student_attendance').filter((a) => a.studentId === currentUser.id).slice().reverse();
  const present = recs.filter((a) => a.status === 'present').length;
  const late = recs.filter((a) => a.status === 'late').length;
  const absent = recs.filter((a) => a.status === 'absent').length;
  return (
    <Screen>
      <Header title={t(lang, 'attendance')} />
      <View style={styles.statsRow}>
        <StatCard label={t(lang, 'present')} value={present} icon="✅" color={colors.success} />
        <StatCard label={t(lang, 'late')} value={late} icon="⏰" color={colors.warning} />
      </View>
      <View style={styles.statsRow}>
        <StatCard label={t(lang, 'absent')} value={absent} icon="🚫" color={colors.danger} />
      </View>
      {recs.map((r) => (
        <ListItem key={r.id} title={formatDate(r.date, lang)}
          right={<Badge label={r.status} color={r.status === 'absent' ? colors.danger : r.status === 'late' ? colors.warning : colors.success} />} />
      ))}
    </Screen>
  );
}

export function StudentEvaluations() {
  const { currentUser, repo, lang } = useApp();
  const evals = repo.all('weekly_evaluations').filter((e) => e.studentId === currentUser.id).slice().reverse();
  const subjects = repo.all('subjects');
  const teachers = repo.all('users').filter((u) => u.role === 'teacher');
  return (
    <Screen>
      <Header title={t(lang, 'evaluations')} />
      {!evals.length ? <EmptyState title={t(lang, 'empty')} /> : null}
      {evals.map((e) => {
        const subj = subjects.find((s) => s.id === e.subjectId);
        const tr = teachers.find((x) => x.id === e.teacherId);
        return (
          <Card key={e.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.rowTitle}>{subj?.name}</Text>
              <Text style={{ color: colors.gold, fontSize: 18 }}>{'★'.repeat(e.rating)}</Text>
            </View>
            <Text style={styles.rowSub}>Week {e.week} · {tr?.name}</Text>
            {e.comment ? <Text style={styles.rowSub}>{e.comment}</Text> : null}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  rowTitle: { ...typography.title, color: colors.text },
  rowSub: { ...typography.small, color: colors.textMuted, marginTop: 4 },
});
