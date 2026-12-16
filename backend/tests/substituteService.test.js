import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_WEEKDAYS,
  TIMETABLE_LOCK_COLLECTION,
  createTimetableService,
} from '../src/services/timetableService.js';
import {
  createSubstituteService,
  validateAbsenceDate,
} from '../src/services/substituteService.js';
import { createSubstituteController } from '../src/controllers/substituteController.js';

function createContentionMockFirestore(initialCollections = {}) {
  const collections = {};
  for (const [colName, docs] of Object.entries(initialCollections)) {
    collections[colName] = {};
    for (const [id, data] of Object.entries(docs)) {
      collections[colName][id] = { data: structuredClone(data), _version: 1 };
    }
  }

  let autoIdCounter = 1;
  const stats = {
    lockRetries: 0,
    lockReads: [],
    lockWrites: [],
  };

  function getStore(name) {
    if (!collections[name]) collections[name] = {};
    return collections[name];
  }

  function makeSnap(id, entry) {
    return {
      id,
      exists: Boolean(entry),
      data: () => (entry ? structuredClone(entry.data) : undefined),
    };
  }

  function applyQuery(name, filters, limitCount = null) {
    const store = getStore(name);
    let docs = Object.entries(store)
      .filter(([, entry]) =>
        filters.every(({ field, op, val }) => {
          if (op === '==') return entry.data[field] === val;
          return false;
        })
      )
      .map(([id, entry]) => makeSnap(id, entry));
    if (typeof limitCount === 'number') {
      docs = docs.slice(0, limitCount);
    }
    return { docs };
  }

  function makeCollectionRef(name) {
    return {
      doc(id) {
        const docId = id || `${name}_${autoIdCounter++}`;
        return {
          _collection: name,
          id: docId,
          async get() {
            const store = getStore(name);
            return makeSnap(docId, store[docId]);
          },
        };
      },
      where(field, op, val) {
        const filters = [{ field, op, val }];
        let limitCount = null;
        const chain = {
          _collection: name,
          _filters: filters,
          get _limit() {
            return limitCount;
          },
          where(f2, op2, v2) {
            filters.push({ field: f2, op: op2, val: v2 });
            return chain;
          },
          limit(n) {
            limitCount = n;
            return chain;
          },
          async get() {
            return applyQuery(name, filters, limitCount);
          },
        };
        return chain;
      },
    };
  }

  async function runTransaction(fn) {
    const maxAttempts = 6;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const readVersions = new Map();
      const stagedWrites = [];

      const tx = {
        async get(target) {
          await Promise.resolve();
          if (target._filters) {
            return applyQuery(target._collection, target._filters, target._limit);
          }
          const store = getStore(target._collection);
          const entry = store[target.id];
          const key = `${target._collection}/${target.id}`;
          readVersions.set(key, entry ? entry._version : 0);
          if (target._collection === TIMETABLE_LOCK_COLLECTION) {
            stats.lockReads.push(target.id);
          }
          return makeSnap(target.id, entry);
        },
        set(ref, payload) {
          stagedWrites.push({ type: 'set', ref, payload });
        },
        update(ref, payload) {
          stagedWrites.push({ type: 'update', ref, payload });
        },
      };

      const result = await fn(tx);

      let conflicted = false;
      for (const [key, expectedVersion] of readVersions.entries()) {
        const [colName, docId] = key.split('/');
        const currentEntry = getStore(colName)[docId];
        const currentVersion = currentEntry ? currentEntry._version : 0;
        if (currentVersion !== expectedVersion) {
          conflicted = true;
          break;
        }
      }

      if (conflicted) {
        stats.lockRetries += 1;
        continue;
      }

      for (const w of stagedWrites) {
        const store = getStore(w.ref._collection);
        const prev = store[w.ref.id];
        const nextVer = (prev?._version || 0) + 1;
        if (w.ref._collection === TIMETABLE_LOCK_COLLECTION) {
          stats.lockWrites.push(w.ref.id);
        }
        if (w.type === 'set') {
          store[w.ref.id] = {
            data: {
              ...structuredClone(w.payload),
              createdAt: new Date(),
              updatedAt: new Date(),
            },
            _version: nextVer,
          };
        } else if (w.type === 'update') {
          store[w.ref.id] = {
            data: {
              ...(prev?.data || {}),
              ...structuredClone(w.payload),
              updatedAt: new Date(),
            },
            _version: nextVer,
          };
        }
      }

      return result;
    }

    throw new Error('Transaction exceeded max retry attempts');
  }

  return {
    collection: makeCollectionRef,
    runTransaction,
    stats,
    collections,
  };
}

function seedLocks() {
  const locks = {};
  for (const day of ALLOWED_WEEKDAYS) {
    locks[day] = { id: day, dayOfWeek: day };
  }
  return locks;
}

function seedData({ includeLocks = true } = {}) {
  return {
    users: {
      admin1: { uid: 'admin1', role: 'admin', isActive: true, displayName: 'Admin' },
      t1: { uid: 't1', role: 'teacher', isActive: true, displayName: 'Teacher One', email: 't1@school.test' },
      t2: { uid: 't2', role: 'teacher', isActive: true, displayName: 'Teacher Two', email: 't2@school.test' },
      t3: { uid: 't3', role: 'teacher', isActive: true, displayName: 'Teacher Three', email: 't3@school.test' },
      tInactive: { uid: 'tInactive', role: 'teacher', isActive: false, displayName: 'Inactive Teacher' },
    },
    classes: {
      c1: { id: 'c1', name: 'Class 1', section: 'A', academicYear: '2026-2027', isActive: true },
      c2: { id: 'c2', name: 'Class 2', section: 'A', academicYear: '2026-2027', isActive: true },
    },
    teacherAssignments: {
      t1_c1: { teacherUid: 't1', classId: 'c1', isActive: true },
      t2_c1: { teacherUid: 't2', classId: 'c1', isActive: true },
      t3_c1: { teacherUid: 't3', classId: 'c1', isActive: true },
      t2_c2: { teacherUid: 't2', classId: 'c2', isActive: true },
      t3_c2_inactive: { teacherUid: 't3', classId: 'c2', isActive: false },
    },
    timetableSlots: {
      slot1: {
        id: 'slot1', classId: 'c1', teacherUid: 't1', dayOfWeek: 'monday',
        startTime: '09:00', endTime: '09:40', startMinutes: 540, endMinutes: 580,
        subject: 'English', isActive: true,
      },
      slot2: {
        id: 'slot2', classId: 'c1', teacherUid: 't1', dayOfWeek: 'monday',
        startTime: '10:00', endTime: '10:40', startMinutes: 600, endMinutes: 640,
        subject: 'Math', isActive: true,
      },
      slotInactive: {
        id: 'slotInactive', classId: 'c1', teacherUid: 't1', dayOfWeek: 'monday',
        startTime: '11:00', endTime: '11:40', startMinutes: 660, endMinutes: 700,
        subject: 'Old', isActive: false,
      },
      slotT2Busy: {
        id: 'slotT2Busy', classId: 'c2', teacherUid: 't2', dayOfWeek: 'monday',
        startTime: '09:15', endTime: '09:55', startMinutes: 555, endMinutes: 595,
        subject: 'EVS', isActive: true,
      },
      slotT1Tue: {
        id: 'slotT1Tue', classId: 'c1', teacherUid: 't1', dayOfWeek: 'tuesday',
        startTime: '09:00', endTime: '09:40', startMinutes: 540, endMinutes: 580,
        subject: 'Art', isActive: true,
      },
    },
    teacherAbsences: {},
    substituteAssignments: {},
    ...(includeLocks ? { [TIMETABLE_LOCK_COLLECTION]: seedLocks() } : {}),
  };
}

// 2026-12-14 is Monday; 2026-12-13 is Sunday
test('Absence creation: full_day, half_day, period_specific, and validation rejections', async () => {
  const db = createContentionMockFirestore(seedData());
  const svc = createSubstituteService({ db });

  assert.deepEqual(validateAbsenceDate('2026-12-14'), {
    absenceDate: '2026-12-14',
    dayOfWeek: 'monday',
  });
  assert.throws(() => validateAbsenceDate('2026-12-13'), /Sunday/i);
  assert.throws(() => validateAbsenceDate('2026-02-30'), /valid calendar/i);
  assert.throws(() => validateAbsenceDate('14-12-2026'), /YYYY-MM-DD/);

  // Period-specific absence on slot1
  const pAbs = await svc.createAbsence(
    {
      teacherUid: 't1',
      absenceDate: '2026-12-14',
      absenceType: 'period_specific',
      slotIds: ['slot1'],
      reason: 'Doctor appointment',
    },
    'admin1'
  );
  assert.equal(pAbs.absenceType, 'period_specific');
  assert.deepEqual(pAbs.slotIds, ['slot1']);
  assert.equal(pAbs.coveredRanges[0].startMinutes, 540);

  // Overlapping period_specific or full_day on same date rejected (409)
  await assert.rejects(
    () =>
      svc.createAbsence(
        { teacherUid: 't1', absenceDate: '2026-12-14', absenceType: 'full_day' },
        'admin1'
      ),
    (e) => e.statusCode === 409
  );
  await assert.rejects(
    () =>
      svc.createAbsence(
        { teacherUid: 't1', absenceDate: '2026-12-14', absenceType: 'half_day', slotIds: ['slot1'] },
        'admin1'
      ),
    (e) => e.statusCode === 409
  );

  // Non-overlapping half_day on slot2 allowed
  const hAbs = await svc.createAbsence(
    {
      teacherUid: 't1',
      absenceDate: '2026-12-14',
      absenceType: 'half_day',
      slotIds: ['slot2'],
    },
    'admin1'
  );
  assert.equal(hAbs.absenceType, 'half_day');
  assert.deepEqual(hAbs.slotIds, ['slot2']);

  // Full-day absence on Wednesday (no slots scheduled) still allowed with empty slotIds
  const wedAbs = await svc.createAbsence(
    { teacherUid: 't1', absenceDate: '2026-12-16', absenceType: 'full_day' },
    'admin1'
  );
  assert.deepEqual(wedAbs.slotIds, []);

  // Invalid rejections: inactive teacher, duplicate slotIds, inactive slot, wrong teacher, wrong weekday
  await assert.rejects(() => svc.createAbsence({ teacherUid: 'tInactive', absenceDate: '2026-12-15', absenceType: 'full_day' }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createAbsence({ teacherUid: 't1', absenceDate: '2026-12-15', absenceType: 'half_day', slotIds: ['slotT1Tue', 'slotT1Tue'] }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createAbsence({ teacherUid: 't1', absenceDate: '2026-12-14', absenceType: 'period_specific', slotIds: ['slotInactive'] }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createAbsence({ teacherUid: 't1', absenceDate: '2026-12-14', absenceType: 'period_specific', slotIds: ['slotT2Busy'] }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createAbsence({ teacherUid: 't1', absenceDate: '2026-12-14', absenceType: 'period_specific', slotIds: ['slotT1Tue'] }, 'admin1'), (e) => e.statusCode === 400);
});

test('Substitute suggestions & eligibility: conflicts, assignment rule, and multi-slot intersection', async () => {
  const db = createContentionMockFirestore(seedData());
  const svc = createSubstituteService({ db });

  const fullAbs = await svc.createAbsence(
    { teacherUid: 't1', absenceDate: '2026-12-14', absenceType: 'full_day', reason: 'Private' },
    'admin1'
  );

  // For slot1 (09:00-09:40): t2 has slotT2Busy (09:15-09:55), so only t3 is eligible!
  // For slot2 (10:00-10:40): both t2 and t3 are eligible!
  // All-period intersection: only t3!
  const sug = await svc.getSubstituteSuggestions(fullAbs.id);
  assert.equal(sug.slots.length, 2);
  assert.deepEqual(sug.slots[0].eligibleCandidates.map((c) => c.uid), ['t3']);
  assert.deepEqual(sug.slots[1].eligibleCandidates.map((c) => c.uid), ['t3', 't2']);
  assert.deepEqual(sug.allPeriodsEligibleTeachers.map((c) => c.uid), ['t3']);

  // Mark t3 absent on 2026-12-14 for slot1 window -> t3 no longer eligible for slot1
  await svc.createAbsence(
    { teacherUid: 't3', absenceDate: '2026-12-14', absenceType: 'full_day' },
    'admin1'
  );
  const sugAfterAbs = await svc.getSubstituteSuggestions(fullAbs.id);
  assert.deepEqual(sugAfterAbs.slots[0].eligibleCandidates, []);
  assert.deepEqual(sugAfterAbs.slots[1].eligibleCandidates.map((c) => c.uid), ['t2']);
  assert.deepEqual(sugAfterAbs.allPeriodsEligibleTeachers, []);
});

test('Substitute confirmation: revalidation, snapshot mismatch, permanent records untouched, and concurrency', async () => {
  const db = createContentionMockFirestore(seedData());
  const svc = createSubstituteService({ db });
  const ttSvc = createTimetableService({ db });

  const abs = await svc.createAbsence(
    { teacherUid: 't1', absenceDate: '2026-12-14', absenceType: 'full_day', reason: 'Sick leave' },
    'admin1'
  );

  // Confirm t3 for slot1
  const sub1 = await svc.confirmSubstitute(
    { absenceId: abs.id, slotId: 'slot1', substituteTeacherUid: 't3' },
    'admin1'
  );
  assert.equal(sub1.status, 'confirmed');
  assert.equal(sub1.subject, 'English');

  // Verify permanent timetableSlots and teacherAssignments remain untouched
  assert.equal(db.collections.timetableSlots.slot1.data.teacherUid, 't1');
  assert.equal(Object.keys(db.collections.teacherAssignments).length, 5);

  // Rejects: duplicate confirmed for same slot1, unassigned/inactive teacher, self-substitute, wrong slot
  await assert.rejects(() => svc.confirmSubstitute({ absenceId: abs.id, slotId: 'slot1', substituteTeacherUid: 't3' }, 'admin1'), (e) => e.statusCode === 409);
  await assert.rejects(() => svc.confirmSubstitute({ absenceId: abs.id, slotId: 'slot2', substituteTeacherUid: 'tInactive' }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.confirmSubstitute({ absenceId: abs.id, slotId: 'slot2', substituteTeacherUid: 't1' }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.confirmSubstitute({ absenceId: abs.id, slotId: 'slotT1Tue', substituteTeacherUid: 't2' }, 'admin1'), (e) => e.statusCode === 400);

  // Changed slot timing after absence creation -> rejected with 409
  await ttSvc.updateTimetableSlot('slot2', { startTime: '10:10', endTime: '10:50' }, 'admin1');
  await assert.rejects(
    () => svc.confirmSubstitute({ absenceId: abs.id, slotId: 'slot2', substituteTeacherUid: 't2' }, 'admin1'),
    (e) => e.statusCode === 409
  );

  // Concurrent duplicate confirmations on a fresh absence -> 1 succeeds, 1 rejected (409) with lock retry
  const tueAbs = await svc.createAbsence(
    { teacherUid: 't1', absenceDate: '2026-12-15', absenceType: 'full_day' },
    'admin1'
  );
  db.stats.lockRetries = 0;
  const race = await Promise.allSettled([
    svc.confirmSubstitute({ absenceId: tueAbs.id, slotId: 'slotT1Tue', substituteTeacherUid: 't2' }, 'admin1'),
    svc.confirmSubstitute({ absenceId: tueAbs.id, slotId: 'slotT1Tue', substituteTeacherUid: 't3' }, 'admin1'),
  ]);
  assert.equal(race.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(race.filter((r) => r.status === 'rejected' && r.reason.statusCode === 409).length, 1);
  assert.ok(db.stats.lockRetries >= 1);
});

test('Cancellation: atomic cascade, history preservation, 450 limit, and concurrent cancel vs confirm', async () => {
  const db = createContentionMockFirestore(seedData());
  const svc = createSubstituteService({ db });

  const abs = await svc.createAbsence(
    { teacherUid: 't1', absenceDate: '2026-12-14', absenceType: 'full_day' },
    'admin1'
  );
  const sub1 = await svc.confirmSubstitute({ absenceId: abs.id, slotId: 'slot1', substituteTeacherUid: 't3' }, 'admin1');
  const sub2 = await svc.confirmSubstitute({ absenceId: abs.id, slotId: 'slot2', substituteTeacherUid: 't2' }, 'admin1');

  // Cancel absence -> cascade cancels both linked substitutes, preserving all docs
  const cancelRes = await svc.cancelAbsence(abs.id, 'admin1');
  assert.equal(cancelRes.absence.status, 'cancelled');
  assert.equal(cancelRes.cancelledSubstitutesCount, 2);
  assert.equal(db.collections.substituteAssignments[sub1.id].data.status, 'cancelled');
  assert.equal(db.collections.substituteAssignments[sub2.id].data.status, 'cancelled');

  // Already-cancelled rejections (409)
  await assert.rejects(() => svc.cancelAbsence(abs.id, 'admin1'), (e) => e.statusCode === 409);
  await assert.rejects(() => svc.cancelSubstitute(sub1.id, 'admin1'), (e) => e.statusCode === 409);

  // > 450 linked records rejected without partial writes
  const bulkAbs = await svc.createAbsence(
    { teacherUid: 't1', absenceDate: '2026-12-15', absenceType: 'full_day' },
    'admin1'
  );
  for (let i = 0; i < 451; i += 1) {
    db.collections.substituteAssignments[`bulk_${i}`] = {
      data: { id: `bulk_${i}`, absenceId: bulkAbs.id, status: 'confirmed' },
      _version: 1,
    };
  }
  await assert.rejects(() => svc.cancelAbsence(bulkAbs.id, 'admin1'), (e) => e.statusCode === 400);
  assert.equal(db.collections.teacherAbsences[bulkAbs.id].data.status, 'active');

  // Concurrent cancelAbsence + confirmSubstitute on same lock: no orphaned confirmed substitute
  const wedAbs = await svc.createAbsence(
    { teacherUid: 't1', absenceDate: '2026-12-21', absenceType: 'full_day' },
    'admin1'
  );
  await Promise.allSettled([
    svc.cancelAbsence(wedAbs.id, 'admin1'),
    svc.confirmSubstitute({ absenceId: wedAbs.id, slotId: 'slot1', substituteTeacherUid: 't3' }, 'admin1'),
  ]);
  assert.equal(db.collections.teacherAbsences[wedAbs.id].data.status, 'cancelled');
  const orphaned = Object.values(db.collections.substituteAssignments).filter(
    (entry) => entry.data.absenceId === wedAbs.id && entry.data.status === 'confirmed'
  );
  assert.equal(orphaned.length, 0);
});

test('Missing weekday lock fails closed with 503', async () => {
  const db = createContentionMockFirestore(seedData({ includeLocks: false }));
  const svc = createSubstituteService({ db });
  await assert.rejects(
    () => svc.createAbsence({ teacherUid: 't1', absenceDate: '2026-12-14', absenceType: 'full_day' }, 'admin1'),
    (e) => e.statusCode === 503
  );
});

test('Teacher visibility & privacy: coveringDuties, coveredClasses, isolation, and no private reason', async () => {
  const db = createContentionMockFirestore(seedData());
  const svc = createSubstituteService({ db });
  const controller = createSubstituteController(svc);

  const abs = await svc.createAbsence(
    { teacherUid: 't1', absenceDate: '2026-12-14', absenceType: 'full_day', reason: 'CONFIDENTIAL MEDICAL' },
    'admin1'
  );
  const subConfirmed = await svc.confirmSubstitute({ absenceId: abs.id, slotId: 'slot1', substituteTeacherUid: 't3' }, 'admin1');
  const subCancelled = await svc.confirmSubstitute({ absenceId: abs.id, slotId: 'slot2', substituteTeacherUid: 't2' }, 'admin1');
  await svc.cancelSubstitute(subCancelled.id, 'admin1');

  // t3 sees coveringDuties (slot1), not cancelled slot2, and no reason
  const t3View = await svc.getTeacherSubstitutes('t3');
  assert.equal(t3View.coveringDuties.length, 1);
  assert.equal(t3View.coveringDuties[0].id, subConfirmed.id);
  assert.equal(t3View.coveringDuties[0].originalTeacherName, 'Teacher One');
  assert.equal(t3View.coveredClasses.length, 0);
  assert.equal(JSON.stringify(t3View).includes('CONFIDENTIAL MEDICAL'), false);

  // t1 sees coveredClasses (slot1), not cancelled slot2, and no reason
  const t1View = await svc.getTeacherSubstitutes('t1');
  assert.equal(t1View.coveredClasses.length, 1);
  assert.equal(t1View.coveredClasses[0].substituteTeacherName, 'Teacher Three');
  assert.equal(JSON.stringify(t1View).includes('CONFIDENTIAL MEDICAL'), false);

  // t2 sees nothing (slot2 was cancelled)
  const t2View = await svc.getTeacherSubstitutes('t2');
  assert.equal(t2View.coveringDuties.length, 0);

  // Controller ignores query/body teacherUid and uses req.user.uid exclusively
  let body = null;
  await controller.getMySubstitutes(
    { user: { uid: 't2' }, query: { teacherUid: 't3' }, body: { teacherUid: 't3' } },
    { status() { return this; }, json(p) { body = p; return this; } },
    (err) => { throw err; }
  );
  assert.equal(body.coveringDuties.length, 0);
});
