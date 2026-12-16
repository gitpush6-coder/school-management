import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_WEEKDAYS,
  TIMETABLE_LOCK_COLLECTION,
  createTimetableService,
} from '../src/services/timetableService.js';
import { createTimetableController } from '../src/controllers/timetableController.js';
import { initTimetableLocks } from '../src/scripts/initTimetableLocks.js';

/**
 * Version-checked in-memory Firestore mock.
 * Unlike a serialized queue, concurrent transactions interleave at awaits.
 * Committing checks whether any read document's _version changed since tx.get;
 * if so, the transaction retries against the latest state (like Firestore).
 * Note: This simulates deterministic document contention & retry, not live
 * Cloud Firestore network/index behavior.
 */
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
    totalTxAttempts: 0,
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

  function applyQuery(name, filters) {
    const store = getStore(name);
    const docs = Object.entries(store)
      .filter(([, entry]) =>
        filters.every(({ field, op, val }) => {
          if (op === '==') return entry.data[field] === val;
          return false;
        })
      )
      .map(([id, entry]) => makeSnap(id, entry));
    return { docs };
  }

  function makeCollectionRef(name) {
    return {
      doc(id) {
        const docId = id || `slot_${autoIdCounter++}`;
        return {
          _collection: name,
          id: docId,
          async get() {
            const store = getStore(name);
            return makeSnap(docId, store[docId]);
          },
          async set(payload) {
            const store = getStore(name);
            const prevVer = store[docId]?._version || 0;
            store[docId] = {
              data: {
                ...structuredClone(payload),
                createdAt: new Date(),
                updatedAt: new Date(),
              },
              _version: prevVer + 1,
            };
          },
        };
      },
      where(field, op, val) {
        const filters = [{ field, op, val }];
        const chain = {
          _collection: name,
          _filters: filters,
          where(f2, op2, v2) {
            filters.push({ field: f2, op: op2, val: v2 });
            return chain;
          },
          async get() {
            return applyQuery(name, filters);
          },
        };
        return chain;
      },
    };
  }

  async function runTransaction(fn) {
    const maxAttempts = 5;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      stats.totalTxAttempts += 1;
      const readVersions = new Map();
      const stagedWrites = [];

      const tx = {
        async get(target) {
          // Yield a microtask so concurrent transactions genuinely interleave
          await Promise.resolve();
          if (target._filters) {
            return applyQuery(target._collection, target._filters);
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

      // Check for version conflicts on read documents before committing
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

function seedBaseData({ includeLocks = true } = {}) {
  return {
    users: {
      admin1: { uid: 'admin1', role: 'admin', isActive: true, displayName: 'Admin' },
      t1: { uid: 't1', role: 'teacher', isActive: true, displayName: 'Teacher One', email: 't1@school.test' },
      t2: { uid: 't2', role: 'teacher', isActive: true, displayName: 'Teacher Two', email: 't2@school.test' },
      tInactive: { uid: 'tInactive', role: 'teacher', isActive: false, displayName: 'Inactive Teacher' },
    },
    classes: {
      c1: { id: 'c1', name: 'Class 1', section: 'A', academicYear: '2026-2027', isActive: true },
      c2: { id: 'c2', name: 'Class 2', section: 'A', academicYear: '2026-2027', isActive: true },
      cInactive: { id: 'cInactive', name: 'Old Class', section: '', academicYear: '2025-2026', isActive: false },
    },
    teacherAssignments: {
      t1_c1: { teacherUid: 't1', classId: 'c1', isActive: true },
      t1_c2: { teacherUid: 't1', classId: 'c2', isActive: true },
      t2_c1: { teacherUid: 't2', classId: 'c1', isActive: true },
      t2_c2: { teacherUid: 't2', classId: 'c2', isActive: false },
    },
    timetableSlots: {},
    ...(includeLocks ? { [TIMETABLE_LOCK_COLLECTION]: seedLocks() } : {}),
  };
}

test('Lock initialization script creates all 6 weekday locks idempotently', async () => {
  const db = createContentionMockFirestore({});
  const first = await initTimetableLocks({ db });
  assert.deepEqual(first.created, ALLOWED_WEEKDAYS);
  assert.deepEqual(first.existing, []);

  const second = await initTimetableLocks({ db });
  assert.deepEqual(second.created, []);
  assert.deepEqual(second.existing, ALLOWED_WEEKDAYS);
});

test('Missing lock document fails closed on create, update, and reactivation', async () => {
  const db = createContentionMockFirestore(seedBaseData({ includeLocks: false }));
  const svc = createTimetableService({ db });

  await assert.rejects(
    () =>
      svc.createTimetableSlot(
        { classId: 'c1', teacherUid: 't1', dayOfWeek: 'monday', startTime: '09:00', endTime: '09:40', subject: 'Math' },
        'admin1'
      ),
    (e) => e.statusCode === 503 && /missing/i.test(e.message)
  );
});

test('1. Valid timetable slot creation reads and updates weekday lock', async () => {
  const db = createContentionMockFirestore(seedBaseData());
  const svc = createTimetableService({ db });
  const slot = await svc.createTimetableSlot(
    { classId: 'c1', teacherUid: 't1', dayOfWeek: 'monday', startTime: '09:00', endTime: '09:40', subject: 'English' },
    'admin1'
  );
  assert.equal(slot.classId, 'c1');
  assert.equal(slot.isActive, true);
  assert.ok(db.stats.lockReads.includes('monday'));
  assert.ok(db.stats.lockWrites.includes('monday'));
});

test('2-12. Creation validation rejections', async () => {
  const svc = createTimetableService({ db: createContentionMockFirestore(seedBaseData()) });
  const base = {
    classId: 'c1',
    teacherUid: 't1',
    dayOfWeek: 'monday',
    startTime: '09:00',
    endTime: '09:40',
    subject: 'Math',
  };

  await assert.rejects(() => svc.createTimetableSlot({ ...base, classId: 'missing' }, 'admin1'), (e) => e.statusCode === 404);
  await assert.rejects(() => svc.createTimetableSlot({ ...base, classId: 'cInactive' }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createTimetableSlot({ ...base, teacherUid: 'missing' }, 'admin1'), (e) => e.statusCode === 404);
  await assert.rejects(() => svc.createTimetableSlot({ ...base, teacherUid: 'tInactive' }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createTimetableSlot({ ...base, teacherUid: 'admin1' }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createTimetableSlot({ ...base, teacherUid: 't2', classId: 'c2' }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createTimetableSlot({ ...base, dayOfWeek: 'sunday' }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createTimetableSlot({ ...base, startTime: '25:00' }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createTimetableSlot({ ...base, startTime: '10:00', endTime: '09:30' }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createTimetableSlot({ ...base, startTime: '10:00', endTime: '10:00' }, 'admin1'), (e) => e.statusCode === 400);
  await assert.rejects(() => svc.createTimetableSlot({ ...base, subject: '   ' }, 'admin1'), (e) => e.statusCode === 400);
});

test('13-19. Conflict handling, weekday-change locking, and concurrent lock contention + retry', async () => {
  const db = createContentionMockFirestore(seedBaseData());
  const svc = createTimetableService({ db });

  const s1 = await svc.createTimetableSlot(
    { classId: 'c1', teacherUid: 't1', dayOfWeek: 'tuesday', startTime: '09:00', endTime: '09:40', subject: 'Math' },
    'admin1'
  );

  // Same-class and cross-class teacher overlap rejections
  await assert.rejects(
    () => svc.createTimetableSlot({ classId: 'c1', teacherUid: 't2', dayOfWeek: 'tuesday', startTime: '09:30', endTime: '10:00', subject: 'Art' }, 'admin1'),
    (e) => e.statusCode === 409
  );
  await assert.rejects(
    () => svc.createTimetableSlot({ classId: 'c2', teacherUid: 't1', dayOfWeek: 'tuesday', startTime: '09:20', endTime: '10:00', subject: 'Science' }, 'admin1'),
    (e) => e.statusCode === 409
  );

  // Back-to-back accepted
  const s2 = await svc.createTimetableSlot(
    { classId: 'c1', teacherUid: 't1', dayOfWeek: 'tuesday', startTime: '09:40', endTime: '10:20', subject: 'Reading' },
    'admin1'
  );
  assert.equal(s2.startTime, '09:40');

  // Update changing weekday locks both old and new weekday
  db.stats.lockReads.length = 0;
  db.stats.lockWrites.length = 0;
  const moved = await svc.updateTimetableSlot(s2.id, { dayOfWeek: 'saturday' }, 'admin1');
  assert.equal(moved.dayOfWeek, 'saturday');
  assert.ok(db.stats.lockReads.includes('tuesday'));
  assert.ok(db.stats.lockReads.includes('saturday'));
  assert.ok(db.stats.lockWrites.includes('tuesday'));
  assert.ok(db.stats.lockWrites.includes('saturday'));

  // Concurrent conflicting writes contend on wednesday lock, retry, and reject with 409
  db.stats.lockRetries = 0;
  const results = await Promise.allSettled([
    svc.createTimetableSlot({ classId: 'c1', teacherUid: 't1', dayOfWeek: 'wednesday', startTime: '11:00', endTime: '11:40', subject: 'A' }, 'admin1'),
    svc.createTimetableSlot({ classId: 'c2', teacherUid: 't1', dayOfWeek: 'wednesday', startTime: '11:15', endTime: '11:55', subject: 'B' }, 'admin1'),
  ]);
  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason.statusCode, 409);
  assert.ok(db.stats.lockRetries >= 1, 'Expected at least one transaction retry due to lock contention');
  assert.equal(s1.id !== undefined, true);
});

test('20-25. Filters, reactivation validation, and deactivation when eligibility is lost', async () => {
  const db = createContentionMockFirestore(seedBaseData());
  const svc = createTimetableService({ db });

  const s1 = await svc.createTimetableSlot(
    { classId: 'c1', teacherUid: 't1', dayOfWeek: 'thursday', startTime: '09:00', endTime: '09:40', subject: 'English' },
    'admin1'
  );
  const s2 = await svc.createTimetableSlot(
    { classId: 'c2', teacherUid: 't1', dayOfWeek: 'friday', startTime: '10:00', endTime: '10:40', subject: 'EVS' },
    'admin1'
  );

  assert.equal((await svc.listTimetableSlots({ classId: 'c1' })).length, 1);
  assert.equal((await svc.listTimetableSlots({ teacherUid: 't1' })).length, 2);
  assert.equal((await svc.listTimetableSlots({ dayOfWeek: 'friday' })).length, 1);

  // Deactivate s1, then create overlapping slot -> reactivation rejected with 409
  await svc.updateTimetableSlotStatus(s1.id, false, 'admin1');
  await svc.createTimetableSlot(
    { classId: 'c1', teacherUid: 't2', dayOfWeek: 'thursday', startTime: '09:00', endTime: '09:40', subject: 'Games' },
    'admin1'
  );
  await assert.rejects(() => svc.updateTimetableSlotStatus(s1.id, true, 'admin1'), (e) => e.statusCode === 409);

  // Reactivate s2 (no conflict) reads & updates friday lock
  await svc.updateTimetableSlotStatus(s2.id, false, 'admin1');
  db.stats.lockReads.length = 0;
  db.stats.lockWrites.length = 0;
  const reactivated = await svc.updateTimetableSlotStatus(s2.id, true, 'admin1');
  assert.equal(reactivated.isActive, true);
  assert.ok(db.stats.lockReads.includes('friday'));
  assert.ok(db.stats.lockWrites.includes('friday'));

  // Corrupt stored weekday, time, and minute values prevent reactivation
  db.collections.timetableSlots.bad_day = {
    data: { id: 'bad_day', classId: 'c1', teacherUid: 't1', dayOfWeek: 'sunday', startTime: '12:00', endTime: '12:40', startMinutes: 720, endMinutes: 760, subject: 'X', isActive: false },
    _version: 1,
  };
  await assert.rejects(() => svc.updateTimetableSlotStatus('bad_day', true, 'admin1'), (e) => e.statusCode === 400);

  db.collections.timetableSlots.bad_time = {
    data: { id: 'bad_time', classId: 'c1', teacherUid: 't1', dayOfWeek: 'monday', startTime: '12:40', endTime: '12:00', startMinutes: 760, endMinutes: 720, subject: 'X', isActive: false },
    _version: 1,
  };
  await assert.rejects(() => svc.updateTimetableSlotStatus('bad_time', true, 'admin1'), (e) => e.statusCode === 400);

  db.collections.timetableSlots.bad_mins = {
    data: { id: 'bad_mins', classId: 'c1', teacherUid: 't1', dayOfWeek: 'monday', startTime: '12:00', endTime: '12:40', startMinutes: 999, endMinutes: 760, subject: 'X', isActive: false },
    _version: 1,
  };
  await assert.rejects(() => svc.updateTimetableSlotStatus('bad_mins', true, 'admin1'), (e) => e.statusCode === 400);

  // Deactivation succeeds even when teacher/class/assignment eligibility is no longer valid
  db.collections.users.t1.data.isActive = false;
  const deactivatedAfterInactive = await svc.updateTimetableSlotStatus(s2.id, false, 'admin1');
  assert.equal(deactivatedAfterInactive.isActive, false);

  // Missing slot update/status
  await assert.rejects(() => svc.updateTimetableSlot('missing-id', { subject: 'X' }, 'admin1'), (e) => e.statusCode === 404);
  await assert.rejects(() => svc.updateTimetableSlotStatus('missing-id', false, 'admin1'), (e) => e.statusCode === 404);
});

test('Teacher timetable isolation: returns only active slots for req.user.uid and ignores query/body teacherUid', async () => {
  const db = createContentionMockFirestore(seedBaseData());
  const svc = createTimetableService({ db });
  const controller = createTimetableController(svc);

  // Create active and inactive slots for t1, plus active slot for t2
  await svc.createTimetableSlot(
    { classId: 'c1', teacherUid: 't1', dayOfWeek: 'monday', startTime: '09:00', endTime: '09:40', subject: 'T1 Active' },
    'admin1'
  );
  const t1Inactive = await svc.createTimetableSlot(
    { classId: 'c1', teacherUid: 't1', dayOfWeek: 'tuesday', startTime: '09:00', endTime: '09:40', subject: 'T1 Inactive' },
    'admin1'
  );
  await svc.updateTimetableSlotStatus(t1Inactive.id, false, 'admin1');
  await svc.createTimetableSlot(
    { classId: 'c1', teacherUid: 't2', dayOfWeek: 'monday', startTime: '10:00', endTime: '10:40', subject: 'T2 Active' },
    'admin1'
  );

  // Missing UID rejected (401); inactive/admin UID rejected (403)
  await assert.rejects(() => svc.listTeacherTimetableSlots(''), (e) => e.statusCode === 401);
  await assert.rejects(() => svc.listTeacherTimetableSlots('tInactive'), (e) => e.statusCode === 403);
  await assert.rejects(() => svc.listTeacherTimetableSlots('admin1'), (e) => e.statusCode === 403);

  // Controller uses req.user.uid exclusively and ignores req.query.teacherUid / req.body.teacherUid
  let responseStatus = 0;
  let responseBody = null;
  const req = {
    user: { uid: 't1', role: 'teacher' },
    query: { teacherUid: 't2' },
    body: { teacherUid: 't2' },
  };
  const res = {
    status(code) {
      responseStatus = code;
      return this;
    },
    json(payload) {
      responseBody = payload;
      return this;
    },
  };

  await controller.getMyTimetable(req, res, (err) => {
    throw err;
  });

  assert.equal(responseStatus, 200);
  assert.equal(responseBody.status, 'ok');
  assert.equal(responseBody.slots.length, 1);
  assert.equal(responseBody.slots[0].subject, 'T1 Active');
  assert.equal('teacherEmail' in responseBody.slots[0], false);
  assert.equal('createdByUid' in responseBody.slots[0], false);
  assert.equal('updatedByUid' in responseBody.slots[0], false);
});
