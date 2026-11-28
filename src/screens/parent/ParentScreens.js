import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useApp } from '../../store/AppContext';
import { useNav } from '../../navigation/Router';
import { Screen, Header, Card, ListItem, Badge, StatCard, EmptyState, Button, Input, Toast } from '../../components/ui';
import { colors, spacing, typography } from '../../core/theme';
import { translate as t } from '../../core/i18n';
import { formatDate, formatPercent } from '../../core/utils';
import { TimetableGrid } from '../schedule/ScheduleScreens';

export function ParentDashboard() {
  const { currentUser, repo, lang } = useApp();
  const { navigate } = useNav();
  const allLinks = repo.all('guardian_students').filter((g) => g.guardianId === currentUser.id);
  const links = allLinks.filter((g) => g.status === 'verified');
  const pendingLinks = allLinks.filter((g) => g.status === 'pending');
  const students = repo.all('users').filter((u) => u.role === 'student');

  return (
    <Screen>
      <Header title={t(lang, 'welcome') + ', ' + currentUser.name.split(' ')[0]} subtitle={t(lang, 'roleParent')} />
      <Text style={styles.sectionTitle}>{t(lang, 'children')} ({links.length})</Text>
      {!links.length ? <EmptyState title="No linked children" subtitle="Link your child using their student code" /> : null}
      {links.map((g) => {
        const child = students.find((u) => u.id === g.studentId);
        return (
          <ListItem key={g.id} title={child?.name} subtitle={child?.studentCode || ''} avatar={<Text style={{ fontSize: 20 }}>🧒</Text>}
            right={<Text style={{ fontSize: 22, color: colors.textLight }}>›</Text>}
            onPress={() => navigate('childReports', { studentId: child.id })} />
        );
      })}
      {pendingLinks.length > 0 ? <Card><Text style={styles.rowSub}>Child link request submitted; school approval is required before reports are visible.</Text></Card> : null}
      <Card>
        <Text style={styles.sectionTitle}>{t(lang, 'addChild')}</Text>
        <LinkChildForm />
      </Card>
    </Screen>
  );
}

function LinkChildForm() {
  const { linkChild, lang } = useApp();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const submit = async () => {
    setMsg(''); setErr('');
    try {
      const child = await linkChild(code.trim());
      setMsg(`Request sent for ${child.name}. School approval is required.`);
      setCode('');
    } catch (e) { setErr(e.message); }
  };
  return (
    <View>
      {msg ? <Toast message={msg} type="success" /> : null}
      {err ? <Toast message={err} type="error" /> : null}
      <Input label={t(lang, 'childCode')} value={code} onChangeText={setCode} placeholder="STU1000" />
      <Button title={t(lang, 'link')} onPress={submit} />
    </View>
  );
}

export function ChildReports({ params }) {
  const { repo, lang, currentUser } = useApp();
  const { goBack } = useNav();
  const studentId = params.studentId;
  const [tab, setTab] = useState('timetable');
  const hasVerifiedLink = repo.all('guardian_students').some((link) => link.guardianId === currentUser.id && link.studentId === studentId && link.status === 'verified');
  if (!hasVerifiedLink) return <Screen><Header title="Access denied" onBack={goBack} lang={lang} /><EmptyState title="This student is not linked to your account" /></Screen>;
  const child = repo.all('users').find((u) => u.id === studentId);
  const studentRec = repo.all('students').find((s) => s.userId === studentId);
  const cls = repo.all('classes').find((c) => c.id === studentRec?.classId);

  const evals = repo.all('weekly_evaluations').filter((e) => e.studentId === studentId);
  const grades = repo.all('grades').filter((g) => g.studentId === studentId);
  const attendance = repo.all('student_attendance').filter((a) => a.studentId === studentId);
  const subjects = repo.all('subjects');
  const teachers = repo.all('users').filter((u) => u.role === 'teacher');
  const assessments = repo.all('assessments');
  const presentPct = attendance.length ? attendance.filter((a) => a.status === 'present').length / attendance.length : 0;

  return (
    <Screen>
      <Header title={child?.name} subtitle={cls ? `Class ${cls.name}` : ''} onBack={goBack} lang={lang} />
      <View style={styles.tabs}>
        {[{ key: 'timetable', label: t(lang, 'timetable') }, { key: 'attendance', label: t(lang, 'attendance') }, { key: 'grades', label: t(lang, 'grades') }, { key: 'evals', label: t(lang, 'evaluations') }].map((x) => (
          <TouchableOpacity key={x.key} style={[styles.tab, tab === x.key && styles.tabActive]} onPress={() => setTab(x.key)}>
            <Text style={[styles.tabText, tab === x.key && styles.tabTextActive]}>{x.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'timetable' && (
        <TimetableGrid
          lessons={repo.all('lessons').filter((l) => l.classId === studentRec?.classId).map((l) => ({ ...l, slot: l.slot ?? l.slotIndex, roomId: l.roomId || l.classroomId }))}
          periods={repo.all('periods')} subjects={subjects} teachers={teachers}
          classes={repo.all('classes')} rooms={repo.all('classrooms')} lang={lang} />
      )}

      {tab === 'attendance' && (
        <>
          <StatCard label={t(lang, 'attendance')} value={formatPercent(presentPct, lang)} icon="📋" color={colors.success} />
          {attendance.slice().reverse().map((a) => (
            <ListItem key={a.id} title={formatDate(a.date, lang)}
              right={<Badge label={a.status} color={a.status === 'absent' ? colors.danger : a.status === 'late' ? colors.warning : colors.success} />} />
          ))}
        </>
      )}

      {tab === 'grades' && (
        grades.map((g) => {
          const a = assessments.find((x) => x.id === g.assessmentId);
          const subj = subjects.find((s) => s.id === a?.subjectId);
          return <ListItem key={g.id} title={a?.name} subtitle={subj?.name} right={<Badge label={`${g.score}/${a?.maxScore}`} color={colors.primary} />} />;
        })
      )}

      {tab === 'evals' && (
        evals.slice().reverse().map((e) => {
          const subj = subjects.find((s) => s.id === e.subjectId);
          const tr = teachers.find((x) => x.id === e.teacherId);
          return (
            <Card key={e.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.rowTitle}>{subj?.name}</Text>
                <Text style={{ color: colors.gold }}>{'★'.repeat(e.rating)}</Text>
              </View>
              <Text style={styles.rowSub}>Week {e.week} · {tr?.name}</Text>
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  tabs: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 12, padding: 4, marginBottom: spacing.md },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  tabActive: { backgroundColor: colors.primary },
  tabText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  tabTextActive: { color: colors.white },
  rowTitle: { ...typography.title, color: colors.text },
  rowSub: { ...typography.small, color: colors.textMuted, marginTop: 4 },
});
