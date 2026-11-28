import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { AppProvider, useApp } from './src/store/AppContext';
import { NavProvider, useNav, TabBar } from './src/navigation/Router';
import { LoginScreen, RegisterScreen, SchoolSetupScreen } from './src/screens/auth/AuthScreens';
import { NotificationsScreen, ProfileScreen, SettingsScreen } from './src/screens/common/CommonScreens';
import { AdminDashboard, ManageTeachers, ManageStudents, ManageParents, ManageClasses, ManageSubjects, ManageStages, ManageYears, ManageClassrooms, AssignTeachers, JoiningCodes, AuditLog, AdminSettings } from './src/screens/admin/AdminScreens';
import { ImportScreen } from './src/screens/admin/ImportScreen';
import { ScheduleDashboard, TimetableBuilder, TimetableView as ScheduleTimetableView, Conflicts, Substitutes } from './src/screens/schedule/ScheduleScreens';
import { TeacherDashboard, MyTimetable, MyClasses, StudentAttendance, TeacherAttendance, Evaluations, Grades, ReportAbsence } from './src/screens/teacher/TeacherScreens';
import { StudentDashboard, StudentTimetable, StudentGrades, StudentAttendance as StudentAtt, StudentEvaluations } from './src/screens/student/StudentScreens';
import { ParentDashboard, ChildReports } from './src/screens/parent/ParentScreens';
import { colors } from './src/core/theme';
import { getDirection } from './src/core/i18n';

function Splash() {
  return (
    <View style={styles.splash}>
      <View style={styles.splashLogo}><Text style={styles.splashLogoText}>ƒ</Text></View>
      <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
    </View>
  );
}

function AuthFlow() {
  const { lang } = useApp();
  const nav = useNav();
  const screen = nav.screen;
  if (screen === 'register') return <RegisterScreen />;
  if (screen === 'schoolSetup') return <SchoolSetupScreen params={nav.params} />;
  return <LoginScreen />;
}

function buildRoleScreens(role) {
  const common = { notifications: NotificationsScreen, profile: ProfileScreen, settings: SettingsScreen };
  if (role === 'admin') {
    return {
      ...common,
      dashboard: AdminDashboard,
      teachers: ManageTeachers, students: ManageStudents, parents: ManageParents,
      classes: ManageClasses, subjects: ManageSubjects, stages: ManageStages,
      years: ManageYears, classrooms: ManageClassrooms, assignTeachers: AssignTeachers,
      joincodes: JoiningCodes, auditlog: AuditLog, settingsAdmin: AdminSettings,
      import: ImportScreen,
    };
  }
  if (role === 'schedule') {
    return {
      ...common,
      dashboard: ScheduleDashboard,
      timetableBuilder: TimetableBuilder, timetableView: ScheduleTimetableView,
      conflicts: Conflicts, substitutes: Substitutes,
    };
  }
  if (role === 'teacher') {
    return {
      ...common,
      dashboard: TeacherDashboard,
      myTimetable: MyTimetable, myClasses: MyClasses,
      studentAttendance: StudentAttendance, teacherAttendance: TeacherAttendance,
      evaluations: Evaluations, grades: Grades, reportAbsence: ReportAbsence,
    };
  }
  if (role === 'student') {
    return {
      ...common,
      dashboard: StudentDashboard,
      myTimetable: StudentTimetable, grades: StudentGrades,
      attendance: StudentAtt, evaluations: StudentEvaluations,
    };
  }
  if (role === 'parent') {
    return {
      ...common,
      dashboard: ParentDashboard,
      childReports: ChildReports,
    };
  }
  return common;
}

function MainApp() {
  const { currentUser, lang } = useApp();
  const nav = useNav();
  const role = currentUser.role;
  const screens = buildRoleScreens(role);
  const ScreenComp = screens[nav.screen] || screens.dashboard;

  const tabs = [
    { key: 'dashboard', label: lang === 'ar' ? 'الرئيسية' : 'Home', icon: '🏠' },
    { key: 'notifications', label: lang === 'ar' ? 'الإشعارات' : 'Alerts', icon: '🔔' },
    { key: 'profile', label: lang === 'ar' ? 'الملف' : 'Profile', icon: '👤' },
  ];
  const activeTab = ['dashboard', 'notifications', 'profile'].includes(nav.screen) ? nav.screen : 'dashboard';

  return (
    <View style={styles.main}>
      <View style={styles.content}>
        <ScreenComp params={nav.params} />
      </View>
      <TabBar tabs={tabs} active={activeTab} onChange={(k) => nav.replace(k)} lang={lang} />
    </View>
  );
}

function Root() {
  const { ready, session, currentUser, logout, lang } = useApp();

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = getDirection(lang);
      document.documentElement.lang = lang;
    }
  }, [lang]);

  if (!ready) return <Splash />;
  if (!session || !currentUser) {
    if (session && !currentUser) logout();
    return (
      <NavProvider>
        <AuthFlow />
      </NavProvider>
    );
  }
  return (
    <NavProvider>
      <MainApp />
    </NavProvider>
  );
}

export default function App() {
  return (
    <AppProvider>
      <StatusBar style="dark" />
      <Root />
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  splashLogo: { width: 72, height: 72, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  splashLogoText: { color: colors.white, fontSize: 40, fontWeight: '800' },
  main: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1 },
});
