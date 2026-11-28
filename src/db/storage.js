// Persistence layer — AsyncStorage (native + web via localStorage)
import AsyncStorage from '@react-native-async-storage/async-storage';

const DB_KEY = 'eduflow:db:v1';
const SESSION_KEY = 'eduflow:session:v1';
const LANG_KEY = 'eduflow:lang:v1';

let cache = null;

export async function loadDB() {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(DB_KEY);
    cache = raw ? JSON.parse(raw) : null;
  } catch (e) {
    cache = null;
  }
  return cache;
}

export async function saveDB(db) {
  cache = db;
  await AsyncStorage.setItem(DB_KEY, JSON.stringify(db));
}

export async function resetDB() {
  cache = null;
  await AsyncStorage.removeItem(DB_KEY);
}

export async function getSession() {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export async function setSession(session) {
  if (session) await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else await AsyncStorage.removeItem(SESSION_KEY);
}

export async function getLang() {
  try {
    return (await AsyncStorage.getItem(LANG_KEY)) || 'en';
  } catch (e) {
    return 'en';
  }
}

export async function setLang(lang) {
  await AsyncStorage.setItem(LANG_KEY, lang);
}

export default { loadDB, saveDB, resetDB, getSession, setSession, getLang, setLang };
