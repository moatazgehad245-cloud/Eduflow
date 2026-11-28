import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useApp } from '../../store/AppContext';
import { useNav } from '../../navigation/Router';
import {
  Screen, Header, Card, Button, Select, Badge, ListItem, EmptyState, Toast, ModalSheet, StatCard,
} from '../../components/ui';
import { colors, spacing, radius, typography } from '../../core/theme';
import { translate as t } from '../../core/i18n';
import { generateTimetable, validateTimetable, buildInputFromRepo } from '../../services/timetableEngine';
import { findSubstitutes, confirmSubstitute } from '../../services/substitute';
import { createNotification } from '../../services/notifications';

// ---------- Timetable grid (reusable) ----------
export function TimetableGrid({ lessons, periods, subjects, teachers, classes, rooms, lang, highlightTeacherId }) {
  const days = [...new Set(periods.map((p) => p.day))].sort();
  const periodCount = periods.length ? Math.max(...periods.map((p) => p.slotIndex)) + 1 : 6;
  const breaks = periods.filter((p) => p.isBreak).map((p) => p.slotIndex);
  const subjName = (id) => subjects.find((s) => s.id === id)?.name || '—';
  const teacherName = (id) => teachers.find((x) => x.id === id)?.name || '—';
  const className = (id) => classes.find((c) => c.id === id)?.name || '—';
  const roomName = (id) => rooms.find((r) => r.id === id)?.name || '';

  const cellFor = (day, slot) => lessons.find((l) => l.day === day && (l.slot ?? l.slotIndex) === slot);

  return (
    <View style={styles.gridWrap}>
      <View style={styles.gridHeaderRow}>
        <View style={styles.gridCorner} />
        {days.map((d) => (
          <View key={d} style={styles.gridDayHeader}>
            <Text style={styles.gridDayText}>{t(lang, ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][d - 1])}</Text>
          </View>
        ))}
      </View>
      {Array.from({ length: periodCount }, (_, slot) => {
        const isBreak = breaks.includes(slot);
        return (
          <View key={slot} style={styles.gridRow}>
            <View style={[styles.gridPeriod, isBreak && styles.gridBreakCell]}>
              <Text style={styles.gridPeriodText}>{isBreak ? '☕' : `P${slot + 1}`}</Text>
            </View>
            {days.map((day) => {
              const lesson = cellFor(day, slot);
              const highlight = highlightTeacherId && lesson && lesson.teacherId === highlightTeacherId;
              return (
                <View key={day} style={[styles.gridCell, isBreak && styles.gridBreakCell, highlight && styles.gridCellHighlight]}>
                  {lesson ? (
                    <View>
                      <Text style={styles.gridSubject} numberOfLines={1}>{subjName(lesson.subjectId)}</Text>
                      <Text style={styles.gridTeacher} numberOfLines={1}>{teacherName(lesson.teacherId)}</Text>
                      <Text style={styles.gridRoom} numberOfLines={1}>{roomName(lesson.roomId || lesson.classroomId)}</Text>
                    </View>
                  ) : isBreak ? (
                    <Text style={styles.gridBreakText}>{t(lang, 'breaks')}</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

// ---------- Dashboard ----------
export function ScheduleDashboard() {
  const { repo, lang } = useApp();
  const { navigate } = useNav();
  const lessons = repo.all('lessons').length;
  const classes = repo.all('classes').length;
  const teachers = repo.all('teachers').length;
  const subs = repo.all('substitute_assignments').length;
  return (
    <Screen>
      <Header title={t(lang, 'dashboard')} subtitle={t(lang, 'roleSchedule')} />
      <View style={styles.statsRow}>
        <StatCard label={t(lang, 'lessons')} value={lessons} icon="🗓️" color={colors.primary} />
        <StatCard label={t(lang, 'classes')} value={classes} icon="🏫" color={colors.secondary} />
      </View>
      <View style={styles.statsRow}>
        <StatCard label={t(lang, 'teachers')} value={teachers} icon="👩‍🏫" color={colors.success} />
        <StatCard label="Substitutions" value={subs} icon="🔄" color={colors.warning} />
      </View>
      {[
        { key: 'timetableBuilder', label: 'Generate Timetable', icon: '⚙️' },
        { key: 'timetableView', label: 'View Timetable', icon: '🗓️' },
        { key: 'conflicts', label: 'Conflicts', icon: '⚠️' },
        { key: 'substitutes', label: 'Substitute Teachers', icon: '🔄' },
      ].map((q) => (
        <ListItem key={q.key} title={t(lang, q.label)} avatar={<Text style={{ fontSize: 22 }}>{q.icon}</Text>}
          right={<Text style={{ fontSize: 22, color: colors.textLight }}>›</Text>} onPress={() => navigate(q.key)} />
      ))}
    </Screen>
  );
}

// ---------- Builder ----------
export function TimetableBuilder() {
  const { repo, lang } = useApp();
  const classes = repo.all('classes');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const generate = () => {
    setError(''); setSaved(false);
    if (!classId) { setError('Select a class'); return; }
    const input = buildInputFromRepo(repo);
    const res = generateTimetable(input);
    if (res.success) {
      const violations = validateTimetable(res.lessons, { breaks: input.breaks, periodCount: input.periodCount, days: input.days });
      if (violations.length) {
        res.success = false;
        res.conflicts = violations.map((problem) => ({ classId: problem.lesson.classId, subjectId: problem.lesson.subjectId, teacherId: problem.lesson.teacherId, reason: problem.message }));
        res.lessons = [];
      }
    }
    setResult(res);
    if (!res.success) setError('Could not generate a valid schedule — see conflicts below.');
  };

  const save = () => {
    if (!result?.success) return;
    const input = buildInputFromRepo(repo);
    const violations = validateTimetable(result.lessons, { breaks: input.breaks, periodCount: input.periodCount, days: input.days });
    if (violations.length) {
      setError(violations.map((problem) => problem.message).join('; '));
      return;
    }
    // remove existing lessons for this class, insert generated ones
    const existing = repo.all('lessons');
    existing.forEach((l) => repo.remove('lessons', l.id));
    result.lessons.forEach((l) => {
      repo.insert('lessons', { ...l, classId, classroomId: l.roomId, slotIndex: l.slot, source: 'generated', weekType: 'every' });
    });
    setSaved(true);
  };

  return (
    <Screen>
      <Header title={t(lang, 'generateTimetable')} />
      <Card>
        <Select label={t(lang, 'class')} value={classId} options={classes.map((c) => ({ value: c.id, label: c.name }))} onChange={setClassId} />
        <Button title={t(lang, 'generateTimetable')} onPress={generate} />
        {error ? <Toast message={error} type="warning" /> : null}
        {saved ? <Toast message="Timetable saved and published" type="success" /> : null}
      </Card>
      {result && (
        <Card>
          <Text style={styles.resultTitle}>Generated {result.lessons.length} school-wide lessons</Text>
          {result.conflicts.length > 0 ? (
            <View style={styles.conflictBox}>
              <Text style={styles.conflictTitle}>Conflicting constraints:</Text>
              {result.conflicts.map((c, i) => (
                <Text key={i} style={styles.conflictLine}>• Subject {c.subjectId} for class {c.classId}: {c.reason}</Text>
              ))}
            </View>
          ) : (
            <Button title="Save & Publish" onPress={save} />
          )}
        </Card>
      )}
    </Screen>
  );
}

// ---------- View ----------
export function TimetableView() {
  const { repo, lang } = useApp();
  const classes = repo.all('classes');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const lessons = repo.all('lessons').filter((l) => l.classId === classId);
  const periods = repo.all('periods');
  const subjects = repo.all('subjects');
  const teachers = repo.all('users').filter((u) => u.role === 'teacher');
  const rooms = repo.all('classrooms');
  const cls = classes.find((c) => c.id === classId);
  return (
    <Screen>
      <Header title={t(lang, 'timetable')} subtitle={cls?.name} />
      <Card style={{ padding: spacing.sm }}>
        <Select label={t(lang, 'class')} value={classId} options={classes.map((c) => ({ value: c.id, label: c.name }))} onChange={setClassId} />
      </Card>
      <TimetableGrid lessons={lessons} periods={periods} subjects={subjects} teachers={teachers} classes={classes} rooms={rooms} lang={lang} />
    </Screen>
  );
}

// ---------- Conflicts ----------
export function Conflicts() {
  const { repo, lang } = useApp();
  const lessons = repo.all('lessons');
  const problems = validateTimetable(lessons);
  const teachers = repo.all('users').filter((u) => u.role === 'teacher');
  const classes = repo.all('classes');
  const teacherName = (id) => teachers.find((x) => x.id === id)?.name || '—';
  const className = (id) => classes.find((c) => c.id === id)?.name || '—';
  return (
    <Screen>
      <Header title={t(lang, 'conflicts')} subtitle={`${problems.length} found`} />
      {!problems.length ? <EmptyState icon="✅" title="No conflicts" subtitle="All lessons satisfy hard constraints" /> : null}
      {problems.map((p, i) => (
        <Card key={i} style={styles.conflictCard}>
          <Badge label={p.type} color={p.type === 'teacher' ? colors.danger : colors.warning} />
          <Text style={styles.conflictLine}>{p.message}</Text>
          <Text style={styles.rowSub}>{className(p.lesson.classId)} · {teacherName(p.lesson.teacherId)}</Text>
        </Card>
      ))}
    </Screen>
  );
}

// ---------- Substitutes ----------
export function Substitutes() {
  const { repo, lang } = useApp();
  const teachers = repo.all('users').filter((u) => u.role === 'teacher');
  const lessons = repo.all('lessons');
  const assignments = repo.all('teacher_assignments');
  const [teacherId, setTeacherId] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [affected, setAffected] = useState([]);
  const [selected, setSelected] = useState({});

  const find = () => {
    if (!teacherId) return;
    const res = findSubstitutes({ absentTeacherId: teacherId, lessons, teachers, assignments });
    setSuggestions(res.suggestions);
    setAffected(res.affected);
  };

  const confirm = (lesson, subId) => {
    confirmSubstitute({ db: repo.db, repo, lesson, substituteTeacherId: subId, reason: 'Teacher absence', confirmedBy: repo.ctx.userId });
    repo.insert('notifications', { userId: subId, type: 'info', title: 'Substitute assignment', body: 'You are assigned to cover a lesson.' });
    setSelected({});
  };

  return (
    <Screen>
      <Header title={t(lang, 'substituteTeachers')} />
      <Card>
        <Select label="Absent teacher" value={teacherId} options={teachers.map((u) => ({ value: u.id, label: u.name }))} onChange={setTeacherId} />
        <Button title="Find substitutes" onPress={find} />
      </Card>
      {suggestions.map((s) => {
        const lesson = s.lesson;
        const cls = repo.all('classes').find((c) => c.id === lesson.classId);
        const subj = repo.all('subjects').find((x) => x.id === lesson.subjectId);
        return (
          <Card key={lesson.id}>
            <Text style={styles.rowTitle}>{subj?.name} · {cls?.name} (Day {lesson.day}, P{lesson.slot + 1})</Text>
            {s.substitutes.length === 0 ? (
              <Text style={styles.rowSub}>No qualified available substitute.</Text>
            ) : (
              <>
                <Text style={styles.rowSub}>Suggested substitutes:</Text>
                {s.substitutes.map((sid) => {
                  const sub = teachers.find((u) => u.id === sid);
                  return (
                    <TouchableOpacity key={sid} style={styles.subRow} onPress={() => confirm(lesson, sid)}>
                      <Text style={styles.rowTitle}>{sub?.name}</Text>
                      <Text style={[styles.linkText, { color: colors.primary }]}>Assign →</Text>
                    </TouchableOpacity>
                  );
                })}
              </>
            )}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  gridWrap: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...{ shadowColor: '#0F172A', shadowOpacity: 0.05, shadowRadius: 6, elevation: 1 } },
  gridHeaderRow: { flexDirection: 'row', backgroundColor: colors.primaryLight },
  gridCorner: { width: 52 },
  gridDayHeader: { flex: 1, paddingVertical: 8, alignItems: 'center' },
  gridDayText: { fontSize: 11, fontWeight: '700', color: colors.primary },
  gridRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border },
  gridPeriod: { width: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAFBFF' },
  gridPeriodText: { fontSize: 11, color: colors.textMuted },
  gridCell: { flex: 1, minHeight: 52, padding: 4, borderLeftWidth: 1, borderLeftColor: colors.border },
  gridBreakCell: { backgroundColor: colors.background },
  gridCellHighlight: { backgroundColor: colors.warningLight },
  gridSubject: { fontSize: 11, fontWeight: '700', color: colors.text },
  gridTeacher: { fontSize: 9, color: colors.textMuted },
  gridRoom: { fontSize: 9, color: colors.textLight },
  gridBreakText: { fontSize: 10, color: colors.textLight, textAlign: 'center' },
  resultTitle: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  conflictBox: { backgroundColor: colors.dangerLight, borderRadius: radius.md, padding: spacing.md },
  conflictTitle: { fontWeight: '700', color: colors.danger, marginBottom: 4 },
  conflictLine: { ...typography.small, color: colors.text, marginTop: 2 },
  conflictCard: { borderLeftWidth: 3, borderLeftColor: colors.warning },
  subRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowTitle: { ...typography.title, color: colors.text },
  rowSub: { ...typography.small, color: colors.textMuted, marginTop: 2 },
  linkText: { fontWeight: '700', fontSize: 13 },
});
