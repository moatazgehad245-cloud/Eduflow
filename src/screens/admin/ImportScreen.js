import React, { useState } from 'react';
import { View, Text, StyleSheet, Platform, TouchableOpacity } from 'react-native';
import { useApp } from '../../store/AppContext';
import { Screen, Header, Card, Button, Select, Table, Badge, EmptyState, Toast } from '../../components/ui';
import { colors, spacing, radius, typography } from '../../core/theme';
import { translate as t } from '../../core/i18n';
import { parseCSV, parseWorkbook, validateImport, sampleTemplate } from '../../services/excelImport';
import { randomSalt, hashPassword } from '../../db/hash';

const ENTITY_OPTIONS = [
  { value: 'teachers', label: 'Teachers' },
  { value: 'students', label: 'Students' },
  { value: 'classes', label: 'Classes' },
  { value: 'sections', label: 'Sections' },
  { value: 'subjects', label: 'Subjects' },
  { value: 'assignments', label: 'Teacher Assignments' },
];

export function ImportScreen() {
  const { repo, lang } = useApp();
  const [entity, setEntity] = useState('teachers');
  const [rows, setRows] = useState(null);
  const [result, setResult] = useState(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [imported, setImported] = useState(false);

  const existingMap = () => {
    const map = {};
    if (entity === 'teachers' || entity === 'students') {
      repo.all('users').forEach((u) => { map[u.email] = true; });
    } else if (entity === 'classes' || entity === 'sections' || entity === 'subjects') {
      repo.all(entity).forEach((r) => { map[r.name] = true; });
    }
    return map;
  };

  const pickFile = () => {
    if (Platform.OS !== 'web') { setError('File upload is available on the web preview'); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,.xlsx,.xls';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      setFileName(file.name);
      setError(''); setImported(false);
      try {
        let parsed;
        if (file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls')) {
          const buf = await file.arrayBuffer();
          parsed = parseWorkbook(buf);
        } else {
          const text = await file.text();
          parsed = parseCSV(text);
        }
        setRows(parsed);
        const res = validateImport(entity, parsed, existingMap());
        setResult(res);
      } catch (err) {
        setError(err.message);
      }
    };
    input.click();
  };

  const downloadTemplate = () => {
    const text = sampleTemplate(entity);
    const blob = new Blob([text], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${entity}_template.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = () => {
    const recs = result.records;
    let inserted = 0;
    recs.forEach((r) => {
      if (entity === 'teachers') {
        const salt = randomSalt();
        const user = repo.insert('users', { name: r.name, email: r.email.toLowerCase(), phone: r.phone || '', role: 'teacher', status: 'active', passwordHash: hashPassword('admin123', salt), salt });
        repo.insert('teachers', { userId: user.id, name: r.name, subject: r.subject || '' });
      } else if (entity === 'students') {
        const salt = randomSalt();
        const cls = repo.all('classes').find((c) => c.name.toLowerCase() === (r.class || '').toLowerCase());
        const user = repo.insert('users', { name: r.name, email: r.email.toLowerCase(), role: 'student', status: 'active', passwordHash: hashPassword('admin123', salt), salt, studentCode: r.code || `STU${1000 + repo.all('students').length}` });
        repo.insert('students', { userId: user.id, name: r.name, classId: cls?.id });
      } else if (entity === 'classes') {
        repo.insert('classes', { name: r.name, year: r.year || '' });
      } else if (entity === 'sections') {
        const cls = repo.all('classes').find((c) => c.name.toLowerCase() === (r.class || '').toLowerCase());
        repo.insert('sections', { name: r.name, classId: cls?.id });
      } else if (entity === 'subjects') {
        repo.insert('subjects', { name: r.name, code: r.code || r.name.slice(0, 3).toUpperCase() });
      } else if (entity === 'assignments') {
        const tr = repo.all('users').find((u) => u.role === 'teacher' && u.email.toLowerCase() === (r.teacher || '').toLowerCase());
        const sb = repo.all('subjects').find((s) => s.name.toLowerCase() === (r.subject || '').toLowerCase());
        const cl = repo.all('classes').find((c) => c.name.toLowerCase() === (r.class || '').toLowerCase());
        if (tr && sb && cl) repo.insert('teacher_assignments', { teacherId: tr.id, subjectId: sb.id, classId: cl.id });
      }
      inserted++;
    });
    setImported(true);
  };

  const previewKeys = result?.records?.length ? Object.keys(result.records[0]) : [];

  return (
    <Screen>
      <Header title={t(lang, 'importData')} />
      <Card>
        <Select label="Data type" value={entity} options={ENTITY_OPTIONS} onChange={setEntity} />
        <View style={styles.btnRow}>
          <Button title={t(lang, 'downloadTemplate')} variant="outline" size="sm" onPress={downloadTemplate} />
          <Button title={t(lang, 'uploadFile')} size="sm" onPress={pickFile} />
        </View>
        {fileName ? <Text style={styles.rowSub}>File: {fileName}</Text> : null}
        {error ? <Toast message={error} type="error" /> : null}
      </Card>

      {result && (
        <Card>
          <Text style={styles.resultTitle}>Import preview</Text>
          <View style={styles.statsRow}>
            <Badge label={`${result.records.length} valid`} color={colors.success} />
            <Badge label={`${result.errors.length} errors`} color={colors.danger} />
            <Badge label={`${result.warnings.length} warnings`} color={colors.warning} />
          </View>
          {result.errors.length > 0 && (
            <View style={styles.errorBox}>
              {result.errors.slice(0, 5).map((e, i) => <Text key={i} style={styles.errorLine}>Row {e.row}: {e.message}</Text>)}
            </View>
          )}
          {result.records.length > 0 && (
            <>
              <Table
                headers={previewKeys.map((key) => ({ key, label: key }))}
                rows={result.records.slice(0, 8)}
                renderCell={(row, key) => <Text style={styles.tableCell}>{row[key]}</Text>}
              />
              <Button title={t(lang, 'confirmImport')} onPress={doImport} style={{ marginTop: spacing.md }} />
            </>
          )}
          {imported ? <Toast message={`Imported ${result.records.length} records. Report saved.`} type="success" /> : null}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  btnRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md, flexWrap: 'wrap' },
  resultTitle: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  errorBox: { backgroundColor: colors.dangerLight, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  errorLine: { ...typography.small, color: colors.danger, marginTop: 2 },
  tableCell: { fontSize: 12, color: colors.text },
  rowSub: { ...typography.small, color: colors.textMuted, marginTop: 6 },
});
