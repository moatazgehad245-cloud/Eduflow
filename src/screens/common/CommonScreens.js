import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useApp } from '../../store/AppContext';
import { Screen, Header, Card, Button, ListItem, Avatar, Badge, EmptyState } from '../../components/ui';
import { colors, spacing, radius, typography } from '../../core/theme';
import { translate as t } from '../../core/i18n';
import { formatDate } from '../../core/utils';
import { notificationsForUser } from '../../services/notifications';

export function NotificationsScreen() {
  const { db, session, currentUser, lang, markNotificationsRead } = useApp();
  const notifs = notificationsForUser(db, currentUser.id, session.schoolId);
  const unread = notifs.filter((n) => !n.read).length;

  const colorFor = (type) => type === 'success' ? colors.success : type === 'warning' ? colors.warning : type === 'danger' ? colors.danger : colors.primary;

  return (
    <Screen>
      <Header title={t(lang, 'notificationsCenter')} subtitle={`${unread} unread`}
        right={unread > 0 ? (
          <TouchableOpacity onPress={() => markNotificationsRead(currentUser.id)}>
            <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 13 }}>{t(lang, 'markAllRead')}</Text>
          </TouchableOpacity>
        ) : null} />
      {!notifs.length ? <EmptyState icon="🔔" title={t(lang, 'empty')} /> : null}
      {notifs.map((n) => (
        <Card key={n.id} style={[styles.notif, !n.read && styles.notifUnread]}>
          <View style={[styles.notifDot, { backgroundColor: colorFor(n.type) }]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.notifTitle}>{n.title}</Text>
            <Text style={styles.notifBody}>{n.body}</Text>
            <Text style={styles.notifDate}>{formatDate(n.createdAt.slice(0, 10), lang)}</Text>
          </View>
        </Card>
      ))}
    </Screen>
  );
}

export function ProfileScreen() {
  const { currentUser, school, lang, logout } = useApp();
  const roleLabels = { admin: 'roleAdmin', schedule: 'roleSchedule', teacher: 'roleTeacher', student: 'roleStudent', parent: 'roleParent' };
  return (
    <Screen>
      <Header title={t(lang, 'profile')} />
      <Card style={styles.profileCard}>
        <Avatar name={currentUser.name} size={72} />
        <Text style={styles.profileName}>{currentUser.name}</Text>
        <Badge label={t(lang, roleLabels[currentUser.role])} color={colors.primary} />
        <Text style={styles.profileEmail}>{currentUser.email}</Text>
        {currentUser.phone ? <Text style={styles.profileEmail}>{currentUser.phone}</Text> : null}
      </Card>
      {school ? (
        <Card>
          <Text style={styles.sectionTitle}>{t(lang, 'schoolProfile')}</Text>
          <Text style={styles.schoolName}>{school.name}</Text>
          <Text style={styles.profileEmail}>Join code: <Text style={{ fontWeight: '700' }}>{school.joinCode}</Text></Text>
        </Card>
      ) : null}
      <Button title={t(lang, 'logout')} variant="danger" onPress={logout} />
    </Screen>
  );
}

export function SettingsScreen() {
  const { lang, setLanguage } = useApp();
  return (
    <Screen>
      <Header title={t(lang, 'settings')} />
      <Card>
        <Text style={styles.sectionTitle}>{t(lang, 'language')}</Text>
        <TouchableOpacity style={[styles.langRow, lang === 'en' && styles.langRowActive]} onPress={() => setLanguage('en')}>
          <Text style={styles.langText}>English</Text>
          {lang === 'en' ? <Text style={{ color: colors.primary }}>✓</Text> : null}
        </TouchableOpacity>
        <TouchableOpacity style={[styles.langRow, lang === 'ar' && styles.langRowActive]} onPress={() => setLanguage('ar')}>
          <Text style={styles.langText}>العربية</Text>
          {lang === 'ar' ? <Text style={{ color: colors.primary }}>✓</Text> : null}
        </TouchableOpacity>
      </Card>
      <Card>
        <Text style={styles.sectionTitle}>{t(lang, 'version')}</Text>
        <Text style={styles.profileEmail}>EduFlow 1.0.0 · Expo SDK 56</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  notif: { flexDirection: 'row', alignItems: 'flex-start' },
  notifUnread: { borderLeftWidth: 3, borderLeftColor: colors.primary },
  notifDot: { width: 10, height: 10, borderRadius: 5, marginRight: spacing.md, marginTop: 6 },
  notifTitle: { ...typography.title, color: colors.text },
  notifBody: { ...typography.small, color: colors.textMuted, marginTop: 4 },
  notifDate: { ...typography.caption, color: colors.textLight, marginTop: 6 },
  profileCard: { alignItems: 'center' },
  profileName: { ...typography.h3, color: colors.text, marginTop: spacing.sm, marginBottom: 6 },
  profileEmail: { ...typography.small, color: colors.textMuted, marginTop: 4 },
  sectionTitle: { ...typography.title, color: colors.text, marginBottom: spacing.sm },
  schoolName: { ...typography.body, color: colors.text, fontWeight: '700' },
  langRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  langText: { fontSize: 15, color: colors.text },
});
