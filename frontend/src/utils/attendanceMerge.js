export function mergeDraftAttendance(activeStudents = [], savedAttendance = []) {
  const savedMap = new Map();
  for (const entry of savedAttendance) {
    if (entry?.studentId) {
      savedMap.set(
        entry.studentId,
        entry.status === 'absent' ? 'absent' : 'present'
      );
    }
  }

  const attendanceMap = {};
  for (const student of activeStudents) {
    attendanceMap[student.id] = savedMap.has(student.id)
      ? savedMap.get(student.id)
      : 'present';
  }

  return {
    students: activeStudents,
    attendanceMap,
  };
}
