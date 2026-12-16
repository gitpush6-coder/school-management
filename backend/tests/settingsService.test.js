import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SETTINGS_COLLECTION,
  SETTINGS_DOC_ID,
  createSettingsService,
} from '../src/services/settingsService.js';
import { createClassService } from '../src/services/classService.js';
import authorize from '../src/middleware/authorize.js';

function createMockDb(initialCollections = {}) {
  const collections = structuredClone(initialCollections);
  let autoId = 1;
  const writes = [];

  function getStore(name) {
    if (!collections[name]) collections[name] = {};
    return collections[name];
  }

  function makeSnap(id, data) {
    return {
      id,
      exists: Boolean(data),
      data: () => (data ? structuredClone(data) : undefined),
    };
  }

  function applyQuery(name, filters) {
    const store = getStore(name);
    const docs = Object.entries(store)
      .filter(([, data]) =>
        filters.every(({ field, op, val }) => {
          if (op === '==') return data[field] === val;
          return false;
        })
      )
      .map(([id, data]) => makeSnap(id, data));
    return { docs };
  }

  return {
    collections,
    writes,
    collection(name) {
      return {
        doc(id) {
          const docId = id || `${name}_${autoId++}`;
          return {
            id: docId,
            async get() {
              return makeSnap(docId, getStore(name)[docId]);
            },
            async set(payload, options) {
              writes.push({ type: 'set', collection: name, id: docId });
              const store = getStore(name);
              const existing = options?.merge ? store[docId] || {} : {};
              store[docId] = {
                ...existing,
                ...structuredClone(payload),
                createdAt: existing.createdAt || new Date(),
                updatedAt: new Date(),
              };
            },
          };
        },
        where(field, op, val) {
          const filters = [{ field, op, val }];
          const chain = {
            where(f2, op2, v2) {
              filters.push({ field: f2, op: op2, val: v2 });
              return chain;
            },
            count() {
              return {
                async get() {
                  const res = applyQuery(name, filters);
                  return { data: () => ({ count: res.docs.length }) };
                },
              };
            },
            async get() {
              return applyQuery(name, filters);
            },
          };
          return chain;
        },
        async get() {
          return applyQuery(name, []);
        },
      };
    },
  };
}

test('GET when settings document does not exist returns defaults without writing', async () => {
  const db = createMockDb({
    users: {
      a1: { role: 'admin', isActive: true },
      t1: { role: 'teacher', isActive: true },
      t2: { role: 'teacher', isActive: false },
    },
    classes: {
      c1: { id: 'c1', name: 'Class 1', section: 'A', academicYear: '2025-2026', isActive: true },
    },
    timetableDayLocks: {
      monday: { id: 'monday', dayOfWeek: 'monday' },
      tuesday: { id: 'tuesday', dayOfWeek: 'tuesday' },
    },
  });

  const svc = createSettingsService({
    db,
    appEnv: {
      nodeEnv: 'test',
      firebaseProjectId: 'aasha-sm-teacher-productivity',
      hasServiceAccountFile: false,
      googleApplicationCredentials: 'C:/secret/path/serviceAccountKey.json',
    },
  });

  const res = await svc.getAdminSettings();
  assert.equal(res.settings.schoolName, 'Aasha School');
  assert.equal(res.settings.hasSavedSettings, false);
  assert.equal(db.writes.length, 0);
  assert.deepEqual(res.userAccessSummary, {
    adminCount: 1,
    activeTeacherCount: 1,
    inactiveTeacherCount: 1,
    activeClassCount: 1,
  });
  assert.equal(res.timetableLocks.totalDays, 6);
  assert.equal(res.timetableLocks.initializedCount, 2);
  assert.equal(
    res.timetableLocks.days.some((d) => d.dayOfWeek === 'sunday'),
    false
  );
  // Secrets/paths must never be exposed
  assert.equal(JSON.stringify(res.systemInfo).includes('secret'), false);
  assert.equal('googleApplicationCredentials' in res.systemInfo, false);
});

test('PUT validates fields, rejects unknown/server-controlled keys, and saves cleanly', async () => {
  const db = createMockDb({});
  const svc = createSettingsService({ db });

  // Invalid email rejected
  await assert.rejects(
    () => svc.updateAdminSettings({ schoolName: 'Aasha School', email: 'not-an-email' }, 'admin1'),
    (e) => e.statusCode === 400
  );

  // Invalid academic year (< 4 chars) rejected
  await assert.rejects(
    () => svc.updateAdminSettings({ schoolName: 'Aasha School', currentAcademicYear: '202' }, 'admin1'),
    (e) => e.statusCode === 400
  );

  // Unknown field rejected
  await assert.rejects(
    () => svc.updateAdminSettings({ schoolName: 'Aasha School', extraField: 'hack' }, 'admin1'),
    (e) => e.statusCode === 400
  );

  // Server-controlled fields cannot be supplied by client
  await assert.rejects(
    () => svc.updateAdminSettings({ schoolName: 'Aasha School', updatedByUid: 'spoof' }, 'admin1'),
    (e) => e.statusCode === 400
  );
  await assert.rejects(
    () => svc.updateAdminSettings({ schoolName: 'Aasha School', createdAt: '2020-01-01' }, 'admin1'),
    (e) => e.statusCode === 400
  );

  // Valid save
  const saved = await svc.updateAdminSettings(
    {
      schoolName: '  Aasha School  ',
      tagline: 'Learning Together',
      address: 'Pune, Maharashtra',
      phone: '+91-9999999999',
      email: 'office@aashaschool.edu.in',
      currentAcademicYear: '2026-2027',
    },
    'admin1'
  );
  assert.equal(saved.schoolName, 'Aasha School');
  assert.equal(saved.currentAcademicYear, '2026-2027');
  assert.equal(saved.updatedByUid, 'admin1');
  assert.equal(saved.hasSavedSettings, true);
  assert.equal(
    db.collections[SETTINGS_COLLECTION][SETTINGS_DOC_ID].schoolName,
    'Aasha School'
  );
});

test('Academic year integration: new class uses central default only when omitted; existing classes unchanged', async () => {
  const db = createMockDb({
    classes: {
      existing1: {
        id: 'existing1',
        name: 'Class 1',
        section: 'A',
        academicYear: '2025-2026',
        isActive: true,
      },
    },
  });
  const settingsSvc = createSettingsService({ db });
  const classSvc = createClassService({ db });

  await settingsSvc.updateAdminSettings(
    { schoolName: 'Aasha School', currentAcademicYear: '2026-2027' },
    'admin1'
  );

  // Existing class academicYear remains untouched
  assert.equal(db.collections.classes.existing1.academicYear, '2025-2026');

  // New class without explicit academicYear uses central currentAcademicYear
  const cDefault = await classSvc.createClass({
    name: 'Nursery',
    section: 'A',
    academicYear: '',
    createdByUid: 'admin1',
  });
  assert.equal(cDefault.academicYear, '2026-2027');

  // New class with explicit academicYear preserves explicit value
  const cExplicit = await classSvc.createClass({
    name: 'LKG',
    section: 'B',
    academicYear: '2027-2028',
    createdByUid: 'admin1',
  });
  assert.equal(cExplicit.academicYear, '2027-2028');
});

test('Authorization middleware blocks teacher role on admin settings endpoints', () => {
  const middleware = authorize('admin');
  let statusCode = 0;
  let body = null;
  let nextCalled = false;

  middleware(
    { user: { uid: 't1', role: 'teacher' } },
    {
      status(code) {
        statusCode = code;
        return this;
      },
      json(payload) {
        body = payload;
        return this;
      },
    },
    () => {
      nextCalled = true;
    }
  );

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 403);
  assert.equal(body.status, 'error');
});
