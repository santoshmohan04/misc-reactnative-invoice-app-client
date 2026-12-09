const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');

const loadPersistenceModule = (storage) => {
  const filePath = path.join(
    root,
    'src',
    'features',
    'invoices',
    'utils',
    'invoiceDraftPersistence.ts',
  );
  const source = fs.readFileSync(filePath, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: filePath,
  });
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(
    (id) => {
      if (id === '@react-native-async-storage/async-storage') return storage;
      return require(id);
    },
    loaded,
    loaded.exports,
  );
  return loaded.exports;
};

const createMemoryStorage = (overrides = {}) => {
  const values = new Map();
  return {
    values,
    async getItem(key) {
      if (overrides.getItem) return overrides.getItem(key, values);
      return values.has(key) ? values.get(key) : null;
    },
    async setItem(key, value) {
      if (overrides.setItem) return overrides.setItem(key, value, values);
      values.set(key, value);
    },
    async removeItem(key) {
      if (overrides.removeItem) return overrides.removeItem(key, values);
      values.delete(key);
    },
  };
};

const accountId = 'account-a';
const payload = {
  customer: 'customer-1',
  issued: '2026-12-09',
  due: '2027-01-08',
  items: [{ item: 'item-1', quantity: 2 }],
  discount: '0',
};

const preparePersistence = (storage) => {
  const {
    InvoiceDraftPersistence,
    invoiceDraftKey,
    saveInvoiceWithRecovery,
    createInvoiceSaveLock,
  } = loadPersistenceModule(storage);
  return {
    persistence: new InvoiceDraftPersistence(storage),
    invoiceDraftKey,
    saveInvoiceWithRecovery,
    createInvoiceSaveLock,
  };
};

test('restores a user-scoped draft after creating a new persistence instance', async () => {
  const storage = createMemoryStorage();
  const { persistence, invoiceDraftKey } = preparePersistence(storage);
  const key = invoiceDraftKey(accountId);
  const draft = {
    version: 1,
    accountId,
    draftId: 'draft-1',
    values: { customer: 'customer-1', items: [{ item: 'item-1', quantity: 2 }] },
  };
  await persistence.saveDraft(key, draft);

  const restartedPersistence = preparePersistence(storage).persistence;
  const restored = await restartedPersistence.load(key, accountId);

  assert.deepEqual(restored.draft, draft);
  assert.equal(restored.operation, null);
});

test('preserves stable line keys when an unresolved create is recovered after restart', async () => {
  const storage = createMemoryStorage();
  const first = preparePersistence(storage);
  const draftKey = first.invoiceDraftKey(accountId);
  const original = { ...payload, items: [{ item: 'item-1', quantity: 2, clientLineKey: 'line-stable-123' }] };
  const calls = [];
  const save = async (body, key) => {
    calls.push({ body, key });
    if (calls.length === 1) throw { status: 'FETCH_ERROR' };
    return { invoice: { _id: 'server-invoice-1' } };
  };
  const options = {
    persistence: first.persistence, draftKey, accountId, draftId: 'draft-1',
    values: { items: original.items }, payload: original, save, onServerSaved: () => {},
  };
  await assert.rejects(first.saveInvoiceWithRecovery(options));
  const restarted = preparePersistence(storage);
  const restored = await restarted.persistence.load(draftKey, accountId);
  assert.equal(restored.draft.values.items[0].clientLineKey, 'line-stable-123');
  const changed = { ...original, items: [{ ...original.items[0], quantity: 3 }] };
  await restarted.saveInvoiceWithRecovery({ ...options, persistence: restarted.persistence, payload: changed });
  assert.equal(calls[0].key, calls[1].key);
  assert.equal(calls[1].body.items[0].clientLineKey, 'line-stable-123');
  assert.equal(calls[2].body.items[0].clientLineKey, 'line-stable-123');
  assert.equal(calls[2].body.items[0].quantity, 3);
});

test('uses the same idempotency key to recover a create after client timeout', async () => {
  const storage = createMemoryStorage();
  const { persistence, invoiceDraftKey, saveInvoiceWithRecovery } = preparePersistence(storage);
  const draftKey = invoiceDraftKey(accountId);
  const keys = [];
  const createdInvoices = new Map();
  let firstCall = true;
  const save = async (body, key) => {
    keys.push({ body, key });
    if (!createdInvoices.has(key)) {
      createdInvoices.set(key, { invoice: { _id: 'server-invoice-1', number: 'INV-1' } });
    }
    if (firstCall) {
      firstCall = false;
      throw { status: 'FETCH_ERROR', error: 'Network request failed' };
    }
    return createdInvoices.get(key);
  };
  const options = {
    persistence,
    draftKey,
    accountId,
    draftId: 'draft-timeout',
    values: { customer: 'customer-1' },
    payload,
    save,
    onServerSaved() {},
  };

  await assert.rejects(saveInvoiceWithRecovery(options));
  const pending = await preparePersistence(storage).persistence.load(draftKey, accountId);
  assert.ok(pending.operation);
  const retryResult = await saveInvoiceWithRecovery({
    ...options,
    persistence: preparePersistence(storage).persistence,
  });

  assert.equal(keys.length, 2);
  assert.equal(keys[0].key, keys[1].key);
  assert.deepEqual(keys[0].body, keys[1].body);
  assert.equal(retryResult.invoiceId, 'server-invoice-1');
  assert.equal(retryResult.cleanupError, null);
  assert.equal((await persistence.load(draftKey, accountId)).draft, null);
});

test('recovers the original create before applying changed values with the recovered invoice ID', async () => {
  const storage = createMemoryStorage();
  const { persistence, invoiceDraftKey, saveInvoiceWithRecovery } = preparePersistence(storage);
  const draftKey = invoiceDraftKey(accountId);
  const originalKeys = [];
  const createdByKey = new Map();
  const updateBodies = [];
  let firstCall = true;
  const save = async (body, key) => {
    if (body._id) {
      updateBodies.push({ body, key });
      return { invoice: { _id: body._id, number: 'INV-2' } };
    }
    originalKeys.push({ body, key });
    if (!createdByKey.has(key)) {
      createdByKey.set(key, { invoice: { _id: 'server-invoice-2', number: 'INV-2' } });
    }
    if (firstCall) {
      firstCall = false;
      throw { status: 'FETCH_ERROR', error: 'Request timed out' };
    }
    return createdByKey.get(key);
  };

  const commonOptions = {
    persistence,
    draftKey,
    accountId,
    draftId: 'draft-changed',
    values: { changed: false },
    save,
    onServerSaved() {},
  };
  await assert.rejects(saveInvoiceWithRecovery({ ...commonOptions, payload }));

  const changedPayload = { ...payload, discount: '5' };
  const result = await saveInvoiceWithRecovery({
    ...commonOptions,
    values: { changed: true },
    payload: changedPayload,
  });

  assert.equal(originalKeys.length, 2);
  assert.equal(originalKeys[0].key, originalKeys[1].key);
  assert.deepEqual(originalKeys[0].body, originalKeys[1].body);
  assert.equal(updateBodies.length, 1);
  assert.equal(updateBodies[0].body._id, 'server-invoice-2');
  assert.equal(updateBodies[0].body.discount, '5');
  assert.equal(result.invoiceId, 'server-invoice-2');
});

test('does not apply an orphaned legacy server ID to a new invoice', async () => {
  const storage = createMemoryStorage();
  const { persistence, invoiceDraftKey, saveInvoiceWithRecovery } = preparePersistence(storage);
  const draftKey = invoiceDraftKey(accountId);
  storage.values.set(`${draftKey}:server-id`, 'old-server-invoice');
  const requests = [];
  const result = await saveInvoiceWithRecovery({
    persistence,
    draftKey,
    accountId,
    draftId: 'draft-new',
    values: {},
    payload,
    save: async (body, key) => {
      requests.push({ body, key });
      return { invoice: { _id: 'new-server-invoice' } };
    },
    onServerSaved() {},
  });

  assert.equal(requests.length, 1);
  assert.equal(requests[0].body._id, undefined);
  assert.equal(result.invoiceId, 'new-server-invoice');
});

test('storage read and write failures reject before issuing an invoice request', async () => {
  let calls = 0;
  const writeStorage = createMemoryStorage({
    setItem: async () => { throw new Error('device storage write failed'); },
  });
  const writeSetup = preparePersistence(writeStorage);
  const draftKey = writeSetup.invoiceDraftKey(accountId);
  await assert.rejects(writeSetup.saveInvoiceWithRecovery({
    persistence: writeSetup.persistence,
    draftKey,
    accountId,
    draftId: 'draft-write-failure',
    values: {},
    payload,
    save: async () => { calls += 1; return {}; },
    onServerSaved() {},
  }), /device storage write failed/);

  const readStorage = createMemoryStorage({
    getItem: async () => { throw new Error('device storage read failed'); },
  });
  const readSetup = preparePersistence(readStorage);
  await assert.rejects(
    readSetup.persistence.load(readSetup.invoiceDraftKey(accountId), accountId),
    /device storage read failed/,
  );
  assert.equal(calls, 0);
});

test('retains the same account draft across logout and isolates another account', async () => {
  const storage = createMemoryStorage();
  const { persistence, invoiceDraftKey, saveInvoiceWithRecovery } = preparePersistence(storage);
  const firstKey = invoiceDraftKey('account-a');
  const secondKey = invoiceDraftKey('account-b');
  await persistence.saveDraft(firstKey, {
    version: 1,
    accountId: 'account-a',
    draftId: 'draft-a',
    values: { marker: 'a' },
  });
  await assert.rejects(saveInvoiceWithRecovery({
    persistence,
    draftKey: firstKey,
    accountId: 'account-a',
    draftId: 'draft-a',
    values: { marker: 'a' },
    payload,
    save: async () => { throw { status: 'FETCH_ERROR' }; },
    onServerSaved() {},
  }));

  const afterLogout = preparePersistence(storage).persistence;
  const restored = await afterLogout.load(firstKey, 'account-a');
  assert.ok(restored.draft);
  assert.ok(restored.operation);
  assert.equal(await afterLogout.discard(firstKey), false);
  assert.deepEqual(await afterLogout.load(secondKey, 'account-b'), {
    draft: null,
    operation: null,
  });
});

test('does not overlap simultaneous save attempts', async () => {
  const { createInvoiceSaveLock } = preparePersistence(createMemoryStorage());
  const lock = createInvoiceSaveLock();
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let saves = 0;

  const first = lock.run(async () => {
    saves += 1;
    await gate;
    return 'saved';
  });
  const second = await lock.run(async () => {
    saves += 1;
    return 'duplicate';
  });
  release();
  const firstResult = await first;

  assert.equal(firstResult.started, true);
  assert.equal(firstResult.value, 'saved');
  assert.equal(second.started, false);
  assert.equal(saves, 1);
});

test('serializes overlapping autosave writes for the same draft key', async () => {
  let activeWrites = 0;
  let maxActiveWrites = 0;
  const storage = createMemoryStorage({
    setItem: async (key, value, values) => {
      activeWrites += 1;
      maxActiveWrites = Math.max(maxActiveWrites, activeWrites);
      await new Promise((resolve) => setTimeout(resolve, 10));
      values.set(key, value);
      activeWrites -= 1;
    },
  });
  const { persistence, invoiceDraftKey } = preparePersistence(storage);
  const key = invoiceDraftKey(accountId);
  const makeDraft = (value) => ({
    version: 1,
    accountId,
    draftId: 'draft-serial',
    values: { value },
  });

  await Promise.all([
    persistence.saveDraft(key, makeDraft('first')),
    persistence.saveDraft(key, makeDraft('second')),
  ]);
  const restored = await persistence.load(key, accountId);

  assert.equal(maxActiveWrites, 1);
  assert.equal(restored.draft.values.value, 'second');
});

test('cleans up a discarded draft but retains a completed invoice operation if cleanup fails', async () => {
  const storage = createMemoryStorage();
  const { persistence, invoiceDraftKey } = preparePersistence(storage);
  const key = invoiceDraftKey(accountId);
  await persistence.saveDraft(key, {
    version: 1,
    accountId,
    draftId: 'draft-discard',
    values: { test: true },
  });
  assert.equal(await persistence.discard(key), true);
  assert.equal((await persistence.load(key, accountId)).draft, null);

  const failingCleanup = createMemoryStorage({
    removeItem: async (removeKey, values) => {
      if (removeKey === key) throw new Error('cleanup failed');
      values.delete(removeKey);
    },
  });
  const failedSetup = preparePersistence(failingCleanup);
  const failedKey = failedSetup.invoiceDraftKey(accountId);
  const operation = { key: 'invoice-key-1', requestText: JSON.stringify(payload), payload };
  await failedSetup.persistence.saveOperation(failedKey, operation);
  const cleanupError = await failedSetup.persistence.finish(failedKey, {
    ...operation,
    invoiceId: 'server-invoice-3',
  });

  assert.match(cleanupError.message, /cleanup failed/);
  const recovered = await failedSetup.persistence.load(failedKey, accountId);
  assert.equal(recovered.operation.completed, true);
});
