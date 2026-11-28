// Notification helpers — in-app notification center, role & school scoped.

export function createNotification(db, { schoolId, userId, type = 'info', title, body }) {
  db.notifications.push({
    id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    schoolId, userId, type, title, body, read: false, createdAt: new Date().toISOString(),
  });
}

export function notificationsForUser(db, userId, schoolId) {
  return (db.notifications || [])
    .filter((n) => n.userId === userId && (!schoolId || n.schoolId === schoolId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function unreadCount(notifs) {
  return notifs.filter((n) => !n.read).length;
}

export const NOTIF_TYPES = {
  INFO: 'info',
  SUCCESS: 'success',
  WARNING: 'warning',
  DANGER: 'danger',
};

export default { createNotification, notificationsForUser, unreadCount, NOTIF_TYPES };
