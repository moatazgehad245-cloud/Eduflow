// Reusable UI primitives for EduFlow
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, Modal, StyleSheet,
  ActivityIndicator, Platform, Pressable,
} from 'react-native';
import { colors, spacing, radius, typography, shadow } from '../core/theme';
import { initials } from '../core/utils';

// ---- Screen wrapper ----
export function Screen({ children, scroll = true, style, contentStyle }) {
  const inner = <View style={[styles.screen, style]}>{children}</View>;
  if (!scroll) return inner;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.screenContent, contentStyle]} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

// ---- Header ----
export function Header({ title, subtitle, right, onBack, lang }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text style={styles.backText}>{lang === 'ar' ? '→' : '←'}</Text>
          </TouchableOpacity>
        )}
        <View>
          <Text style={styles.headerTitle}>{title}</Text>
          {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      {right ? <View>{right}</View> : null}
    </View>
  );
}

// ---- Card ----
export function Card({ children, style, onPress }) {
  const content = <View style={[styles.card, style]}>{children}</View>;
  if (onPress) return <TouchableOpacity onPress={onPress} activeOpacity={0.7}>{content}</TouchableOpacity>;
  return content;
}

// ---- Button ----
export function Button({ title, onPress, variant = 'primary', size = 'md', disabled, loading, style, icon }) {
  const bg = variant === 'primary' ? colors.primary : variant === 'secondary' ? colors.secondary
    : variant === 'danger' ? colors.danger : variant === 'ghost' ? 'transparent'
    : variant === 'outline' ? 'transparent' : colors.primary;
  const txtColor = variant === 'ghost' ? colors.primary : variant === 'outline' ? colors.primary : colors.white;
  const border = variant === 'outline' ? { borderWidth: 1.5, borderColor: colors.primary } : {};
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={[styles.btn, { backgroundColor: bg }, border, size === 'sm' && styles.btnSm, size === 'lg' && styles.btnLg, disabled && styles.btnDisabled, style]}
    >
      {loading ? <ActivityIndicator color={txtColor} /> : (
        <View style={styles.btnRow}>
          {icon ? <Text style={styles.btnIcon}>{icon}</Text> : null}
          <Text style={[styles.btnText, { color: txtColor }, size === 'sm' && styles.btnTextSm]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// ---- Input ----
export function Input({ label, value, onChangeText, placeholder, secureTextEntry, multiline, error, keyboardType, style, required }) {
  return (
    <View style={[styles.field, style]}>
      {label ? (
        <Text style={styles.label}>
          {label} {required ? <Text style={styles.required}>*</Text> : null}
        </Text>
      ) : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textLight}
        secureTextEntry={secureTextEntry}
        multiline={multiline}
        keyboardType={keyboardType}
        style={[styles.input, multiline && styles.inputMultiline, error && styles.inputError]}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

// ---- Select (custom dropdown) ----
export function Select({ label, value, options, onChange, placeholder, style, required }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <View style={[styles.field, style]}>
      {label ? (
        <Text style={styles.label}>{label} {required ? <Text style={styles.required}>*</Text> : null}</Text>
      ) : null}
      <TouchableOpacity style={styles.select} onPress={() => setOpen(!open)}>
        <Text style={selected ? styles.selectText : styles.selectPlaceholder}>
          {selected ? selected.label : placeholder || 'Select…'}
        </Text>
        <Text style={styles.selectCaret}>{open ? '▲' : '▼'}</Text>
      </TouchableOpacity>
      {open && (
        <View style={styles.selectOptions}>
          {options.map((o) => (
            <TouchableOpacity
              key={o.value}
              style={[styles.selectOption, o.value === value && styles.selectOptionActive]}
              onPress={() => { onChange(o.value); setOpen(false); }}
            >
              <Text style={[styles.selectOptionText, o.value === value && styles.selectOptionTextActive]}>{o.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

// ---- Badge ----
export function Badge({ label, color = colors.primary, light = true }) {
  return (
    <View style={[styles.badge, { backgroundColor: light ? color + '1A' : color }]}>
      <Text style={[styles.badgeText, { color: light ? color : colors.white }]}>{label}</Text>
    </View>
  );
}

// ---- StarRating ----
export function StarRating({ value, onChange, size = 22, disabled }) {
  const [hover, setHover] = useState(0);
  const active = hover || value || 0;
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map((n) => (
        <TouchableOpacity key={n} disabled={disabled} onPress={() => onChange && onChange(n)} onPressIn={() => !disabled && setHover(n)} onPressOut={() => setHover(0)}>
          <Text style={{ fontSize: size, color: n <= active ? colors.gold : colors.border }}>★</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ---- Avatar ----
export function Avatar({ name, size = 40 }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.4 }]}>{initials(name)}</Text>
    </View>
  );
}

// ---- EmptyState ----
export function EmptyState({ icon = '📭', title, subtitle }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyIcon}>{icon}</Text>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

// ---- StatCard ----
export function StatCard({ label, value, icon, color = colors.primary }) {
  return (
    <Card style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: color + '1A' }]}>
        <Text style={{ fontSize: 20 }}>{icon}</Text>
      </View>
      <View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
    </Card>
  );
}

// ---- ListItem ----
export function ListItem({ title, subtitle, right, onPress, avatar }) {
  return (
    <TouchableOpacity style={styles.listItem} onPress={onPress} activeOpacity={onPress ? 0.7 : 1} disabled={!onPress}>
      {avatar ? <View style={styles.listAvatar}>{avatar}</View> : null}
      <View style={styles.listBody}>
        <Text style={styles.listTitle} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.listSubtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right ? <View>{right}</View> : null}
    </TouchableOpacity>
  );
}

// ---- Table ----
export function Table({ headers, rows, renderCell, emptyText }) {
  if (!rows.length) return <EmptyState title={emptyText || 'No records'} />;
  return (
    <View style={styles.table}>
      <View style={styles.tableHeader}>
        {headers.map((h, i) => (
          <Text key={i} style={[styles.tableHeaderCell, { flex: h.flex || 1 }]}>{h.label}</Text>
        ))}
      </View>
      {rows.map((row, ri) => (
        <View key={ri} style={[styles.tableRow, ri % 2 === 1 && styles.tableRowAlt]}>
          {headers.map((h, ci) => (
            <View key={ci} style={{ flex: h.flex || 1 }}>
              {renderCell ? renderCell(row, h.key, ci) : <Text style={styles.tableCell}>{row[h.key]}</Text>}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

// ---- Modal ----
export function ModalSheet({ visible, onClose, title, children }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
          {title ? (
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{title}</Text>
              <TouchableOpacity onPress={onClose}><Text style={styles.modalClose}>✕</Text></TouchableOpacity>
            </View>
          ) : null}
          <ScrollView>{children}</ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ---- Tabs ----
export function Tabs({ tabs, active, onChange }) {
  return (
    <View style={styles.tabs}>
      {tabs.map((t) => (
        <TouchableOpacity key={t.key} style={[styles.tab, active === t.key && styles.tabActive]} onPress={() => onChange(t.key)}>
          <Text style={[styles.tabText, active === t.key && styles.tabTextActive]}>{t.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ---- SearchBar ----
export function SearchBar({ value, onChangeText, placeholder }) {
  return (
    <View style={styles.searchBar}>
      <Text style={styles.searchIcon}>🔍</Text>
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.textLight} style={styles.searchInput} />
    </View>
  );
}

// ---- Toast (simple) ----
export function Toast({ message, type = 'info' }) {
  if (!message) return null;
  const bg = type === 'success' ? colors.success : type === 'error' ? colors.danger : type === 'warning' ? colors.warning : colors.primary;
  return (
    <View style={[styles.toast, { backgroundColor: bg }]}>
      <Text style={styles.toastText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  screenContent: { padding: spacing.md, paddingBottom: spacing.xxl },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, paddingVertical: spacing.md,
    backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  backBtn: { marginRight: spacing.sm, padding: 2 },
  backText: { fontSize: 22, color: colors.primary, fontWeight: '700' },
  headerTitle: { ...typography.h3, color: colors.text },
  headerSubtitle: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  card: {
    backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.md,
    ...shadow.card, marginBottom: spacing.md,
  },
  btn: {
    backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 14,
    paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center',
  },
  btnSm: { paddingVertical: 9, paddingHorizontal: spacing.md, borderRadius: radius.sm },
  btnLg: { paddingVertical: 16 },
  btnDisabled: { opacity: 0.5 },
  btnRow: { flexDirection: 'row', alignItems: 'center' },
  btnIcon: { color: colors.white, marginRight: 6, fontSize: 16 },
  btnText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  btnTextSm: { fontSize: 13 },
  field: { marginBottom: spacing.md },
  label: { ...typography.smallStrong, color: colors.text, marginBottom: 6 },
  required: { color: colors.danger },
  input: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 12,
    fontSize: 15, color: colors.text,
  },
  inputMultiline: { minHeight: 90, textAlignVertical: 'top' },
  inputError: { borderColor: colors.danger },
  errorText: { color: colors.danger, fontSize: 12, marginTop: 4 },
  select: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 13,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  selectText: { fontSize: 15, color: colors.text },
  selectPlaceholder: { fontSize: 15, color: colors.textLight },
  selectCaret: { color: colors.textMuted, fontSize: 11 },
  selectOptions: {
    backgroundColor: colors.card, borderRadius: radius.md, marginTop: 4,
    borderWidth: 1, borderColor: colors.border, overflow: 'hidden',
  },
  selectOption: { paddingVertical: 12, paddingHorizontal: spacing.md },
  selectOptionActive: { backgroundColor: colors.primaryLight },
  selectOptionText: { fontSize: 15, color: colors.text },
  selectOptionTextActive: { color: colors.primary, fontWeight: '600' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  stars: { flexDirection: 'row' },
  avatar: { backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primary, fontWeight: '800' },
  empty: { alignItems: 'center', padding: spacing.xl },
  emptyIcon: { fontSize: 44, marginBottom: spacing.sm },
  emptyTitle: { ...typography.title, color: colors.text },
  emptySubtitle: { ...typography.small, color: colors.textMuted, marginTop: 4, textAlign: 'center' },
  statCard: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 150 },
  statIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  statValue: { ...typography.h2, color: colors.text },
  statLabel: { ...typography.caption, color: colors.textMuted },
  listItem: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card,
    borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm,
    ...shadow.card,
  },
  listAvatar: { marginRight: spacing.md },
  listBody: { flex: 1 },
  listTitle: { ...typography.title, color: colors.text },
  listSubtitle: { ...typography.small, color: colors.textMuted, marginTop: 2 },
  table: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  tableHeader: { flexDirection: 'row', backgroundColor: colors.primaryLight, paddingVertical: 10, paddingHorizontal: spacing.sm },
  tableHeaderCell: { fontSize: 12, fontWeight: '700', color: colors.primary, paddingHorizontal: 4 },
  tableRow: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  tableRowAlt: { backgroundColor: '#FAFBFF' },
  tableCell: { fontSize: 13, color: colors.text, paddingHorizontal: 4 },
  modalOverlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', padding: spacing.lg },
  modalCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  modalTitle: { ...typography.h3, color: colors.text },
  modalClose: { fontSize: 18, color: colors.textMuted },
  tabs: { flexDirection: 'row', marginBottom: spacing.md, backgroundColor: colors.card, borderRadius: radius.md, padding: 4 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.sm, alignItems: 'center' },
  tabActive: { backgroundColor: colors.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  tabTextActive: { color: colors.white },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card,
    borderRadius: radius.md, paddingHorizontal: spacing.md, marginBottom: spacing.md,
    borderWidth: 1, borderColor: colors.border,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 15, color: colors.text },
  toast: { padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.md },
  toastText: { color: colors.white, fontWeight: '600', textAlign: 'center' },
});

export default { Screen, Header, Card, Button, Input, Select, Badge, StarRating, Avatar, EmptyState, StatCard, ListItem, Table, ModalSheet, Tabs, SearchBar, Toast };
