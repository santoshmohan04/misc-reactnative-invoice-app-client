const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const sourcePath = path.resolve(__dirname, '..', 'src', 'utils', 'list.utils.ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
  fileName: sourcePath,
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', outputText)(require, loaded, loaded.exports);
const { updatePageRecords, canLoadNextInvoicePage, ensureSelectedOption } = loaded.exports;

test('appends pages without duplicate IDs and keeps the latest returned entity', () => {
  const firstPage = updatePageRecords(
    { key: 'all', items: [] },
    'all',
    1,
    [{ _id: 'invoice-1', total: '10' }, { _id: 'invoice-2', total: '20' }],
  );
  const nextPage = updatePageRecords(firstPage, 'all', 2, [
    { _id: 'invoice-2', total: '22' },
    { _id: 'invoice-3', total: '30' },
  ]);

  assert.deepEqual(nextPage.items, [
    { _id: 'invoice-1', total: '10' },
    { _id: 'invoice-2', total: '22' },
    { _id: 'invoice-3', total: '30' },
  ]);
});

test('starts a new result set when the search or filter cache key changes', () => {
  const oldResults = { key: 'search:old', items: [{ _id: 'old-result' }] };
  const newResults = updatePageRecords(oldResults, 'search:new', 1, [{ _id: 'new-result' }]);

  assert.deepEqual(newResults, {
    key: 'search:new',
    items: [{ _id: 'new-result' }],
  });
});

test('never requests an unsupported invoice page even with older server metadata', () => {
  assert.equal(canLoadNextInvoicePage(400, 25, true), true);
  assert.equal(canLoadNextInvoicePage(401, 25, true), false);
  assert.equal(canLoadNextInvoicePage(10000, 1, true), false);
  assert.equal(canLoadNextInvoicePage(1, 25, false), false);
});

test('preserves selected customer option when the current search page changes', () => {
  const selected = { value: 'customer-outside-search', label: 'Selected Customer' };
  assert.deepEqual(ensureSelectedOption([{ value: 'other', label: 'Other' }], selected), [
    selected,
    { value: 'other', label: 'Other' },
  ]);
  assert.deepEqual(ensureSelectedOption([selected], selected), [selected]);
});

function refreshHarness(initial) {
  const slots = [];
  let index = 0;
  let effects = [];
  let state = { ...initial };
  let result;
  const react = {
    useState(initialValue) {
      const position = index++;
      if (!(position in slots)) slots[position] = initialValue;
      return [slots[position], (next) => {
        slots[position] = typeof next === 'function' ? next(slots[position]) : next;
      }];
    },
    useRef(value) {
      const position = index++;
      if (!(position in slots)) slots[position] = { current: value };
      return slots[position];
    },
    useEffect(effect, dependencies) {
      const position = index++;
      const previous = slots[position];
      if (!previous || dependencies.some((value, i) => value !== previous.dependencies[i])) {
        effects.push(() => {
          previous?.cleanup?.();
          slots[position] = { dependencies, cleanup: effect() };
        });
      }
    },
  };
  const hookPath = path.resolve(__dirname, '..', 'src', 'shared', 'hooks', 'useListRefresh.ts');
  const compiled = ts.transpileModule(fs.readFileSync(hookPath, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(
    (id) => id === 'react' ? react : require(id), module, module.exports,
  );
  const render = (updates = {}) => {
    state = { ...state, ...updates };
    index = 0;
    effects = [];
    result = module.exports.useListRefresh(
      state.page, (page) => { state.page = page; }, state.key,
      state.searchSettled, state.refetch, state.clear,
    );
    effects.forEach((effect) => effect());
    return result;
  };
  return { render, get state() { return state; } };
}

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};

test('refresh clears multiple pages, resets to page one, and refetches the selected sort', async () => {
  const pending = deferred();
  const calls = [];
  const harness = refreshHarness({
    page: 3, key: 'search=all;sort=desc', searchSettled: true,
    clear: () => calls.push('clear'),
    refetch: () => { calls.push('fetch:desc'); return pending.promise; },
  });
  harness.render().refresh();
  assert.equal(harness.state.page, 1);
  assert.deepEqual(calls, ['clear']);
  assert.equal(harness.render().refreshing, true);
  assert.deepEqual(calls, ['clear', 'fetch:desc']);
  pending.resolve();
  await pending.promise;
  await Promise.resolve();
  assert.equal(harness.render().refreshing, false);
});

test('refresh waits for the current search and ignores completion of an older query', async () => {
  const old = deferred();
  const current = deferred();
  const calls = [];
  const harness = refreshHarness({
    page: 2, key: 'search=old;sort=asc', searchSettled: true,
    clear: () => calls.push('clear'),
    refetch: () => { calls.push('old'); return old.promise; },
  });
  harness.render().refresh();
  harness.render();
  harness.render({ key: 'search=old;sort=desc', searchSettled: false });
  harness.render({
    key: 'search=new;sort=desc', searchSettled: true,
    refetch: () => { calls.push('new'); return current.promise; },
  });
  assert.deepEqual(calls, ['clear', 'old', 'new']);
  old.resolve();
  await old.promise;
  await Promise.resolve();
  assert.equal(harness.render().refreshing, true);
  current.resolve();
  await current.promise;
  await Promise.resolve();
  assert.equal(harness.render().refreshing, false);
});

test('repeated refresh gestures while a refresh is pending do not trigger duplicate refetches', async () => {
  const pending = deferred();
  let calls = 0;
  const harness = refreshHarness({
    page: 1, key: 'search=all;sort=asc', searchSettled: true,
    clear: () => {},
    refetch: () => { calls += 1; return pending.promise; },
  });
  const actions = harness.render();
  actions.refresh();
  harness.render().refresh();
  harness.render().refresh();
  assert.equal(calls, 1);
  pending.resolve();
  await pending.promise;
  await Promise.resolve();
  harness.render().refresh();
  harness.render();
  assert.equal(calls, 2);
});
