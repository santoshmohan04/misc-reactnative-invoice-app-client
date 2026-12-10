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
const { updatePageRecords } = loaded.exports;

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
