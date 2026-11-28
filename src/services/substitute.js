// Substitute matching and approval with hard overlap and qualification checks.
const lessonSlot = (lesson) => lesson.slot ?? lesson.slotIndex;

export function findSubstitutes({ absentTeacherId, lessons, teachers, assignments, maxWorkload = 6 }) {
  const affected = lessons.filter((lesson) => lesson.teacherId === absentTeacherId);
  const qualifiedBySubject = new Map();
  assignments.forEach((assignment) => {
    if (!qualifiedBySubject.has(assignment.subjectId)) qualifiedBySubject.set(assignment.subjectId, new Set());
    qualifiedBySubject.get(assignment.subjectId).add(assignment.teacherId);
  });
  const suggestions = affected.map((lesson) => {
    const qualified = [...(qualifiedBySubject.get(lesson.subjectId) || [])].filter((id) => id !== absentTeacherId);
    const candidates = qualified.map((teacherId) => {
      const assignedLessons = lessons.filter((item) => item.teacherId === teacherId);
      const load = assignedLessons.length;
      const overlaps = assignedLessons.some((item) => item.day === lesson.day && lessonSlot(item) === lessonSlot(lesson));
      return { teacherId, load, overlaps, available: !overlaps && load < maxWorkload };
    }).filter((candidate) => candidate.available).sort((a, b) => a.load - b.load);
    return { lesson, substitutes: candidates.map((candidate) => candidate.teacherId) };
  });
  return { affected, suggestions };
}

export function confirmSubstitute({ repo, lesson, substituteTeacherId, reason, confirmedBy }) {
  const teacherAssignment = repo.all('teacher_assignments').some((assignment) =>
    assignment.teacherId === substituteTeacherId && assignment.subjectId === lesson.subjectId
    && assignment.classId === lesson.classId);
  if (!teacherAssignment) throw new Error('Substitute is not qualified for this class and subject');
  const overlaps = repo.all('lessons').some((item) =>
    item.id !== lesson.id && item.teacherId === substituteTeacherId
    && item.day === lesson.day && lessonSlot(item) === lessonSlot(lesson));
  if (overlaps) throw new Error('Substitute already has an overlapping lesson');
  const existing = repo.all('substitute_assignments').find((item) => item.lessonId === lesson.id && item.status === 'approved');
  if (existing) throw new Error('This lesson already has an approved substitute');
  const originalTeacherId = lesson.teacherId;
  const rec = repo.insert('substitute_assignments', {
    originalTeacherId, substituteTeacherId, lessonId: lesson.id,
    classId: lesson.classId, subjectId: lesson.subjectId,
    date: lesson.date || null, day: lesson.day, slot: lessonSlot(lesson),
    status: 'approved', reason, confirmedBy,
  });
  repo.update('lessons', lesson.id, { teacherId: substituteTeacherId, substituteOf: originalTeacherId, substituted: true });
  return rec;
}

export default { findSubstitutes, confirmSubstitute };
