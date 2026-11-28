// General utilities: ids, dates, numbers, validation
export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function nowISO() {
  return new Date().toISOString();
}

export function weekNumber(dateISO = todayISO()) {
  const d = new Date(dateISO + 'T00:00:00');
  const start = new Date(d.getFullYear(), 0, 1);
  const dayCount = Math.floor((d - start) / (24 * 60 * 60 * 1000));
  return Math.ceil((dayCount + start.getDay() + 1) / 7);
}

export function formatDate(dateISO, lang = 'en') {
  if (!dateISO) return '';
  const d = new Date(dateISO + 'T00:00:00');
  try {
    return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  } catch (e) {
    return dateISO;
  }
}

export function formatTime(timeStr, lang = 'en') {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h)) return timeStr;
  if (lang === 'ar') {
    return `${h}:${String(m ?? 0).padStart(2, '0')}`;
  }
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m ?? 0).padStart(2, '0')} ${ampm}`;
}

export function formatNumber(n, lang = 'en') {
  if (n === null || n === undefined || Number.isNaN(n)) return '0';
  try {
    return Number(n).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US');
  } catch (e) {
    return String(n);
  }
}

export function formatPercent(n, lang = 'en') {
  return `${formatNumber(Math.round(n * 100) / 100, lang)}%`;
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '');
}

export function isValidPhone(phone) {
  return /^[+0-9()\-\s]{6,20}$/.test(phone || '');
}

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

export function initials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function groupBy(arr, keyFn) {
  return arr.reduce((acc, item) => {
    const k = keyFn(item);
    (acc[k] = acc[k] || []).push(item);
    return acc;
  }, {});
}

export function sortBy(arr, keyFn, desc = false) {
  return [...arr].sort((a, b) => {
    const av = keyFn(a), bv = keyFn(b);
    if (av < bv) return desc ? 1 : -1;
    if (av > bv) return desc ? -1 : 1;
    return 0;
  });
}

export function debounce(fn, ms = 250) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export function isToday(dateISO) {
  return dateISO === todayISO();
}

export default {
  uid, todayISO, nowISO, weekNumber, formatDate, formatTime, formatNumber,
  formatPercent, isValidEmail, isValidPhone, clamp, capitalize, initials,
  groupBy, sortBy, debounce, isToday,
};
