// Lightweight custom navigation: a simple stack + role-based bottom tabs.
// No heavy navigation dependency — reliable on web and native.
import React, { createContext, useContext, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, spacing, radius } from '../core/theme';

const NavContext = createContext(null);

export function useNav() {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error('useNav must be used within NavProvider');
  return ctx;
}

export function NavProvider({ children }) {
  const [stack, setStack] = useState([{ screen: 'home', params: {} }]);
  const navigate = useCallback((screen, params = {}) => {
    setStack((s) => [...s, { screen, params }]);
  }, []);
  const goBack = useCallback(() => {
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }, []);
  const replace = useCallback((screen, params = {}) => {
    setStack([{ screen, params }]);
  }, []);
  const reset = useCallback(() => {
    setStack([{ screen: 'home', params: {} }]);
  }, []);

  const current = stack[stack.length - 1];
  const value = { screen: current.screen, params: current.params, stack, navigate, goBack, replace, reset };
  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}

export function TabBar({ tabs, active, onChange, lang }) {
  return (
    <View style={styles.tabBar}>
      {tabs.map((t) => {
        const isActive = t.key === active;
        return (
          <TouchableOpacity key={t.key} style={styles.tabItem} onPress={() => onChange(t.key)}>
            <Text style={[styles.tabIcon, isActive && styles.tabIconActive]}>{t.icon}</Text>
            <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>{t.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: 1,
    borderTopColor: colors.border, paddingTop: 6, paddingBottom: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabIcon: { fontSize: 20, opacity: 0.5 },
  tabIconActive: { opacity: 1 },
  tabLabel: { fontSize: 10, fontWeight: '600', color: colors.textMuted, marginTop: 2 },
  tabLabelActive: { color: colors.primary },
});

export default { NavProvider, useNav, TabBar };
