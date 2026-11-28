// Global app state: db, session, language, notifications, offline sync.
import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { loadDB, saveDB, getSession, setSession, getLang, setLang } from '../db/storage';
import { buildSeed } from '../db/seed';
import { defaultDB } from '../db/schema';
import { createRepository } from '../db/repository';
import {
  createSession, getSessionUser, login as authLogin, registerUser, createSchool,
  linkParentChild, createJoinCode,
} from '../db/auth';
import { uid, nowISO } from '../core/utils';

const AppContext = createContext(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

export function AppProvider({ children }) {
  const [db, setDb] = useState(null);
  const [session, setSessionState] = useState(null);
  const [lang, setLangState] = useState('en');
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [syncStatus, setSyncStatus] = useState('idle');
  const dbRef = useRef(null);

  // ---- init ----
  useEffect(() => {
    (async () => {
      let data = await loadDB();
      if (!data || !data.meta || !data.meta.seeded) {
        data = buildSeed();
        await saveDB(data);
      }
      dbRef.current = data;
      setDb(data);
      const sess = await getSession();
      setSessionState(sess);
      setLangState(await getLang());
      setReady(true);
    })();
  }, []);

  const persist = useCallback(async (data = dbRef.current) => {
    dbRef.current = data;
    setDb({ ...data }); // new top-level ref -> triggers re-render
    await saveDB(data);
  }, []);

  const mutate = useCallback(async (fn) => {
    const data = dbRef.current;
    const repo = createRepository(data, ctxFor(session), () => { persist(data); });
    const result = await fn(repo, data);
    await persist(data);
    return result;
  }, [session]);

  const ctxFor = (sess) => ({
    schoolId: sess ? sess.schoolId : null,
    userId: sess ? sess.userId : null,
    role: sess ? sess.role : null,
  });

  // ---- auth actions ----
  const login = useCallback(async (email, password) => {
    const user = authLogin(dbRef.current, email, password);
    const sess = createSession(user);
    setSessionState(sess);
    await setSession(sess);
    return user;
  }, []);

  const register = useCallback(async (payload) => {
    const { user } = registerUser(dbRef.current, payload);
    await persist();
    if (user.status === 'active') {
      const sess = createSession(user);
      setSessionState(sess);
      await setSession(sess);
    }
    return user;
  }, []);

  const createSchoolWorkspace = useCallback(async (payload) => {
    const { school, user } = createSchool(dbRef.current, payload);
    await persist();
    const sess = createSession(user);
    setSessionState(sess);
    await setSession(sess);
    return { school, user };
  }, []);

  const logout = useCallback(async () => {
    setSessionState(null);
    await setSession(null);
  }, []);

  const linkChild = useCallback(async (childCode) => {
    const child = linkParentChild(dbRef.current, session.userId, childCode);
    await persist();
    return child;
  }, [session]);

  const makeJoinCode = useCallback(async (role) => {
    const code = createJoinCode(dbRef.current, session.schoolId, role);
    await persist();
    return code;
  }, [session]);

  // ---- language ----
  const setLanguage = useCallback(async (l) => {
    setLangState(l);
    await setLang(l);
  }, []);

  // ---- notifications ----
  const notify = useCallback(async ({ userId, type = 'info', title, body }) => {
    const data = dbRef.current;
    data.notifications.push({
      id: uid('notif'), schoolId: session ? session.schoolId : null,
      userId, type, title, body, read: false, createdAt: nowISO(),
    });
    await persist(data);
  }, [session]);

  const markNotificationsRead = useCallback(async (userId) => {
    const data = dbRef.current;
    data.notifications.forEach((n) => {
      if (n.userId === userId) n.read = true;
    });
    await persist(data);
  }, []);

  // ---- offline sync ----
  const enqueueOp = useCallback(async (op) => {
    const data = dbRef.current;
    data.sync_queue.push({ id: uid('sync'), ...op, status: 'pending', createdAt: nowISO() });
    await persist(data);
    setSyncStatus('pending');
  }, []);

  const flushSyncQueue = useCallback(async () => {
    const data = dbRef.current;
    if (!data.sync_queue.length) { setSyncStatus('synced'); return; }
    setSyncStatus('syncing');
    // In this standalone build, the local DB is the source of truth, so pending
    // ops are considered applied once the db is persisted. We clear the queue.
    await new Promise((r) => setTimeout(r, 400));
    data.sync_queue = [];
    await persist(data);
    setSyncStatus('synced');
  }, []);

  // ---- derived ----
  const currentUser = useMemo(() => (session ? getSessionUser(db, session) : null), [db, session]);
  const school = useMemo(() => {
    if (!session || !db) return null;
    return db.schools.find((s) => s.id === session.schoolId) || null;
  }, [db, session]);

  const repo = useMemo(() => {
    if (!db) return null;
    return createRepository(db, ctxFor(session), () => { persist(db); });
  }, [db, session]);

  const value = {
    db, ready, session, currentUser, school, lang, online, syncStatus,
    login, register, createSchoolWorkspace, logout, linkChild, makeJoinCode,
    setLanguage, notify, markNotificationsRead, repo, mutate, persist,
    enqueueOp, flushSyncQueue, setOnline,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export default AppProvider;
