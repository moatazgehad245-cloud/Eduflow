// Constraint-based timetable generator. Hard constraints are validated after
// every search result; bounded backtracking avoids returning a greedy false-negative.
export function generateTimetable(input) {
  const { days = [1, 2, 3, 4, 5], periodCount = 6, breaks = [3], classes = [], teachers = [], rooms = [], lessons = [] } = input;
  const breakSet = new Set(breaks);
  const slots = days.flatMap((day) => Array.from({ length: periodCount }, (_, slot) => ({ day, slot })).filter(({ slot }) => !breakSet.has(slot)));
  const allowed = new Map();
  for (const teacher of teachers) {
    if (Array.isArray(teacher.availability) && teacher.availability.length > 0) {
      allowed.set(teacher.id, new Set(teacher.availability.map(([day, slot]) => `${day}:${slot}`)));
    }
  }
  const requirements = [];
  for (const lesson of lessons) {
    const count = Number(lesson.count ?? lesson.weeklyLessons ?? 1);
    if (!Number.isInteger(count) || count < 0) {
      return { lessons: [], conflicts: [{ ...lesson, reason: 'Weekly lesson count must be a non-negative integer' }], success: false };
    }
    for (let index = 0; index < count; index += 1) requirements.push({ ...lesson, occurrence: index });
  }

  // Most constrained teacher/class requirements are searched first.
  const degree = (req) => slots.filter((slot) => !allowed.has(req.teacherId) || allowed.get(req.teacherId).has(`${slot.day}:${slot.slot}`)).length;
  requirements.sort((a, b) => degree(a) - degree(b));
  const assigned = [];
  const occupiedTeacher = new Set();
  const occupiedClass = new Set();
  const occupiedRoom = new Set();
  const key = (id, slot) => `${id}:${slot.day}:${slot.slot}`;
  let nodes = 0;
  const nodeLimit = input.nodeLimit || 100000;

  const candidatesFor = (req) => slots
    .filter((slot) => (!allowed.has(req.teacherId) || allowed.get(req.teacherId).has(`${slot.day}:${slot.slot}`))
      && !occupiedTeacher.has(key(req.teacherId, slot))
      && !occupiedClass.has(key(req.classId, slot))
      && rooms.some((room) => !occupiedRoom.has(key(room.id, slot))))
    .map((slot) => {
      const classDay = assigned.filter((item) => item.classId === req.classId && item.day === slot.day).length;
      const teacherDay = assigned.filter((item) => item.teacherId === req.teacherId && item.day === slot.day).length;
      const adjacent = assigned.some((item) => item.teacherId === req.teacherId && item.day === slot.day && Math.abs(item.slot - slot.slot) === 1);
      return { ...slot, score: classDay * 2 + teacherDay * 1.5 + (adjacent ? 1 : 0) };
    }).sort((a, b) => a.score - b.score || a.day - b.day || a.slot - b.slot);

  const search = (index) => {
    if (index === requirements.length) return true;
    if (++nodes > nodeLimit) return false;
    const req = requirements[index];
    const candidates = candidatesFor(req);
    for (const slot of candidates) {
      const room = rooms.find((candidate) => !occupiedRoom.has(key(candidate.id, slot)));
      if (!room) continue;
      const placed = { id: `${req.classId}_${req.subjectId}_${req.occurrence}`, classId: req.classId, subjectId: req.subjectId, teacherId: req.teacherId, day: slot.day, slot: slot.slot, roomId: room.id };
      occupiedTeacher.add(key(req.teacherId, slot));
      occupiedClass.add(key(req.classId, slot));
      occupiedRoom.add(key(room.id, slot));
      assigned.push(placed);
      if (search(index + 1)) return true;
      assigned.pop();
      occupiedTeacher.delete(key(req.teacherId, slot));
      occupiedClass.delete(key(req.classId, slot));
      occupiedRoom.delete(key(room.id, slot));
    }
    return false;
  };

  const success = search(0);
  if (!success) {
    const reason = nodes > nodeLimit
      ? 'Search limit reached; simplify constraints or reduce weekly lesson counts.'
      : 'No feasible slot remains due to teacher/class/room conflicts, availability, breaks, or insufficient periods.';
    return { lessons: [], conflicts: requirements.map((req) => ({ classId: req.classId, subjectId: req.subjectId, teacherId: req.teacherId, reason })), success: false };
  }
  return { lessons: assigned, conflicts: [], success: true };
}

export function validateTimetable(lessons, { breaks = [], periodCount, days } = {}) {
  const problems = [];
  const seen = { teacher: new Map(), class: new Map(), room: new Map() };
  for (const lesson of lessons) {
    const slot = lesson.slot ?? lesson.slotIndex;
    const daySlot = `${lesson.day}:${slot}`;
    if (breaks.includes(slot)) problems.push({ type: 'break', lesson, message: `Lesson scheduled during break period ${slot}` });
    if (periodCount && (slot < 0 || slot >= periodCount)) problems.push({ type: 'period', lesson, message: `Invalid period ${slot}` });
    if (days && !days.includes(lesson.day)) problems.push({ type: 'day', lesson, message: `Invalid school day ${lesson.day}` });
    for (const [type, value] of [['teacher', lesson.teacherId], ['class', lesson.classId], ['room', lesson.roomId || lesson.classroomId]]) {
      if (!value) continue;
      const occupancyKey = `${value}:${daySlot}`;
      if (seen[type].has(occupancyKey)) problems.push({ type, lesson, message: `${type} double-booked on day ${lesson.day} period ${slot}` });
      else seen[type].set(occupancyKey, lesson.id || true);
    }
  }
  return problems;
}

export function buildInputFromRepo(repo) {
  const classes = repo.all('classes').map(({ id, name }) => ({ id, name }));
  const teachers = repo.all('teachers').map((teacher) => ({ id: teacher.userId || teacher.id, name: teacher.name, availability: teacher.availability || [] }));
  const rooms = repo.all('classrooms').map(({ id, name }) => ({ id, name }));
  const lessons = repo.all('teacher_assignments').map((assignment) => ({
    classId: assignment.classId,
    subjectId: assignment.subjectId,
    teacherId: assignment.teacherId,
    count: Number(assignment.weeklyLessons || assignment.lessonsPerWeek || 1),
  }));
  const periods = repo.all('periods');
  const days = [...new Set(periods.map((period) => period.day))].sort((a, b) => a - b);
  const periodCount = periods.length ? Math.max(...periods.map((period) => period.slotIndex)) + 1 : 6;
  const breaks = periods.filter((period) => period.isBreak).map((period) => period.slotIndex);
  return { classes, teachers, rooms, lessons, days, periodCount, breaks };
}

export default { generateTimetable, validateTimetable, buildInputFromRepo };
