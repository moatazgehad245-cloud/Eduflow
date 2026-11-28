import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useApp } from '../../store/AppContext';
import { useNav } from '../../navigation/Router';
import { Screen, Input, Button, Select, Card, Toast } from '../../components/ui';
import { colors, spacing, radius, typography } from '../../core/theme';
import { translate as t } from '../../core/i18n';
import { isValidEmail } from '../../core/utils';

const ROLE_OPTIONS = [
  { value: 'teacher', label: 'roleTeacher' },
  { value: 'student', label: 'roleStudent' },
  { value: 'parent', label: 'roleParent' },
  { value: 'schedule', label: 'roleSchedule' },
];

function BrandHeader({ lang }) {
  return (
    <View style={styles.brand}>
      <View style={styles.logo}><Text style={styles.logoText}>ƒ</Text></View>
      <Text style={styles.brandName}>{t(lang, 'appName')}</Text>
      <Text style={styles.brandTagline}>{t(lang, 'tagline')}</Text>
    </View>
  );
}

export function LoginScreen() {
  const { login, lang } = useApp();
  const { navigate } = useNav();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    if (!isValidEmail(email)) { setError(t(lang, 'email') + ' invalid'); return; }
    if (!password) { setError(t(lang, 'password') + ' ' + t(lang, 'required')); return; }
    setLoading(true);
    try {
      await login(email, password);
    } catch (e) {
      setError(e.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <BrandHeader lang={lang} />
      <Card>
        <Text style={styles.screenTitle}>{t(lang, 'login')}</Text>
        {error ? <Toast message={error} type="error" /> : null}
        <Input label={t(lang, 'email')} value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@school.com" required />
        <Input label={t(lang, 'password')} value={password} onChangeText={setPassword} secureTextEntry placeholder="••••••••" required />
        <Button title={t(lang, 'login')} onPress={submit} loading={loading} />
        <TouchableOpacity style={styles.switchLink} onPress={() => navigate('register')}>
          <Text style={styles.switchText}>{t(lang, 'noAccount')} {t(lang, 'registerNow')}</Text>
        </TouchableOpacity>
      </Card>
    </Screen>
  );
}

export function RegisterScreen() {
  const { register, lang } = useApp();
  const { navigate } = useNav();
  const [mode, setMode] = useState('join'); // join | create
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', role: 'teacher', joinCode: '', schoolName: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    setError('');
    if (!form.name || !isValidEmail(form.email) || !form.password) {
      setError('Please fill name, email and password');
      return;
    }
    if (form.password.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (mode === 'join') {
      if (!form.joinCode) { setError('School joining code is required'); return; }
      setLoading(true);
      try {
        const user = await register({ name: form.name, email: form.email, password: form.password, phone: form.phone, role: form.role, joinCode: form.joinCode });
        if (user.status === 'pending') setError('Account created. Please wait for school administrator approval before signing in.');
      } catch (e) { setError(e.message || 'Registration failed'); } finally { setLoading(false); }
    } else {
      navigate('schoolSetup', { name: form.name, email: form.email, password: form.password, phone: form.phone });
    }
  };

  return (
    <Screen>
      <BrandHeader lang={lang} />
      <Card>
        <Text style={styles.screenTitle}>{t(lang, 'register')}</Text>
        {error ? <Toast message={error} type="error" /> : null}
        <View style={styles.modeToggle}>
          <TouchableOpacity style={[styles.modeBtn, mode === 'join' && styles.modeBtnActive]} onPress={() => setMode('join')}>
            <Text style={[styles.modeText, mode === 'join' && styles.modeTextActive]}>{t(lang, 'joinSchool')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.modeBtn, mode === 'create' && styles.modeBtnActive]} onPress={() => setMode('create')}>
            <Text style={[styles.modeText, mode === 'create' && styles.modeTextActive]}>{t(lang, 'createSchool')}</Text>
          </TouchableOpacity>
        </View>

        <Input label={t(lang, 'fullName')} value={form.name} onChangeText={set('name')} required />
        <Input label={t(lang, 'email')} value={form.email} onChangeText={set('email')} keyboardType="email-address" required />
        <Input label={t(lang, 'password')} value={form.password} onChangeText={set('password')} secureTextEntry required />
        <Input label={t(lang, 'phone')} value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" />

        {mode === 'join' ? (
          <>
            <Input label={t(lang, 'joinCode')} value={form.joinCode} onChangeText={set('joinCode')} placeholder="EDU123" required />
            <Select label={t(lang, 'role')} value={form.role} options={ROLE_OPTIONS.map((o) => ({ ...o, label: t(lang, o.label) }))} onChange={set('role')} required />
          </>
        ) : (
          <Input label={t(lang, 'schoolName')} value={form.schoolName} onChangeText={set('schoolName')} placeholder="Nile International School" />
        )}

        <Button title={mode === 'join' ? t(lang, 'register') : 'Next'} onPress={submit} loading={loading} />
        <TouchableOpacity style={styles.switchLink} onPress={() => navigate('login')}>
          <Text style={styles.switchText}>{t(lang, 'haveAccount')} {t(lang, 'loginNow')}</Text>
        </TouchableOpacity>
      </Card>
    </Screen>
  );
}

export function SchoolSetupScreen({ params }) {
  const { createSchoolWorkspace, lang } = useApp();
  const { goBack } = useNav();
  const [schoolName, setSchoolName] = useState(params?.schoolName || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    if (!schoolName) { setError('School name is required'); return; }
    setLoading(true);
    try {
      await createSchoolWorkspace({ name: schoolName, adminName: params.name, email: params.email, password: params.password });
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  };

  return (
    <Screen>
      <BrandHeader lang={lang} />
      <Card>
        <Text style={styles.screenTitle}>{t(lang, 'createSchool')}</Text>
        {error ? <Toast message={error} type="error" /> : null}
        <Text style={styles.hint}>You are creating the workspace as <Text style={{ fontWeight: '700' }}>{params?.name}</Text> ({params?.email}).</Text>
        <Input label={t(lang, 'schoolName')} value={schoolName} onChangeText={setSchoolName} required />
        <Button title="Create School" onPress={submit} loading={loading} />
        <TouchableOpacity style={styles.switchLink} onPress={goBack}>
          <Text style={styles.switchText}>← Back</Text>
        </TouchableOpacity>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', paddingVertical: spacing.xl },
  logo: {
    width: 64, height: 64, borderRadius: 18, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md,
  },
  logoText: { color: colors.white, fontSize: 36, fontWeight: '800' },
  brandName: { ...typography.h1, color: colors.text },
  brandTagline: { ...typography.small, color: colors.textMuted, marginTop: 4 },
  screenTitle: { ...typography.h3, color: colors.text, marginBottom: spacing.md },
  hint: { ...typography.small, color: colors.textMuted, marginBottom: spacing.md },
  modeToggle: { flexDirection: 'row', backgroundColor: colors.background, borderRadius: radius.md, padding: 4, marginBottom: spacing.md },
  modeBtn: { flex: 1, paddingVertical: 10, borderRadius: radius.sm, alignItems: 'center' },
  modeBtnActive: { backgroundColor: colors.primary },
  modeText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  modeTextActive: { color: colors.white },
  switchLink: { marginTop: spacing.md, alignItems: 'center' },
  switchText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
});
