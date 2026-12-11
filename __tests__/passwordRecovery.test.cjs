const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const { configureStore } = require('@reduxjs/toolkit');

const root = path.resolve(__dirname, '..');
function load(file, mocks = {}) {
  const filename = path.join(root, file);
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename,
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(
    (id) => Object.hasOwn(mocks, id) ? mocks[id] : require(id), module, module.exports,
  );
  return module.exports;
}

const { parseResetLink, passwordError, requestError } = load('src/pages/authentication/recoveryUtils.ts');
const token = 'a'.repeat(43);

test('parses backend-shaped links only for the configured HTTPS origin', () => {
  assert.deepEqual(parseResetLink(`https://example.test/password-reset?token=${token}`, 'https://example.test'), { token });
  assert.equal(parseResetLink(`https://attacker.test/password-reset?token=${token}`, 'https://example.test'), null);
  assert.equal(parseResetLink(`invoiceapp://password-reset?token=${token}`), null);
  assert.equal(parseResetLink(`invoiceapp://password-reset?token=${token}`, 'invoiceapp://password-reset'), null);
  assert.equal(parseResetLink(`http://example.test/password-reset?token=${token}`, 'http://example.test'), null);
  assert.equal(parseResetLink(`https://example.test/password-reset?token=${token}`, 'https://user@example.test'), null);
});

test('missing, malformed, duplicate and out-of-range tokens are rejected', () => {
  for (const suffix of ['', '?token=', '?token=short', '?token=%zz', `?token=${token}&token=${token}`]) {
    assert.deepEqual(parseResetLink(`https://example.test/password-reset${suffix}`, 'https://example.test'), { token: null });
  }
});

test('password limits match UTF-16 minimum and bcrypt UTF-8 byte limit', () => {
  assert.ok(passwordError('short'));
  assert.equal(passwordError('a'.repeat(72)), null);
  assert.ok(passwordError('a'.repeat(73)));
  assert.equal(passwordError('é'.repeat(36)), null);
  assert.ok(passwordError('é'.repeat(37)));
  assert.equal(passwordError('😀'.repeat(18)), null);
  assert.ok(passwordError('😀'.repeat(19)));
});

test('recovery errors never expose backend details', () => {
  assert.match(requestError({ status: 400, data: { message: 'secret' } }, 'reset'), /invalid or has expired/);
  assert.match(requestError({ status: 400 }, 'change'), /current password/);
  assert.match(requestError({ status: 429 }, 'forgot'), /Too many/);
  assert.doesNotMatch(requestError({ status: 500, data: { message: 'secret' } }, 'forgot'), /secret/);
});

test('recovery mutations use the existing auth API with the backend request contract', async () => {
  const calls = [];
  const endpointModule = load('packages/api-contracts/src/endpoints.ts');
  const mocks = {
    '@shared-contracts': endpointModule,
    '@shared-api': {},
    '@config/env': { getApiUrl: () => 'https://example.test' },
    '../slices/authSlice': {},
    './authenticatedBaseQuery': { createAuthenticatedBaseQuery: () => async (request) => {
      calls.push(request);
      return { data: { success: true, message: 'Generic response', data: null } };
    } },
    '../../shared/observability/apiInstrumentation': {},
  };
  const { authApi } = load('src/store/apis/authApi.ts', mocks);
  const store = configureStore({
    reducer: { [authApi.reducerPath]: authApi.reducer },
    middleware: (getDefault) => getDefault().concat(authApi.middleware),
  });
  const reset = { token, password: 'new-password', confirmPassword: 'new-password' };
  const change = { email: 'user@example.test', currentPassword: 'old-password', newPassword: 'new-password', confirmPassword: 'new-password' };
  const response = await store.dispatch(authApi.endpoints.requestPasswordReset.initiate({ email: change.email })).unwrap();
  await store.dispatch(authApi.endpoints.confirmPasswordReset.initiate(reset)).unwrap();
  await store.dispatch(authApi.endpoints.changePassword.initiate(change)).unwrap();
  assert.equal(response.message, 'Generic response');
  assert.deepEqual(calls, [
    { url: '/user/password-reset/request', method: 'POST', body: { email: change.email } },
    { url: '/user/password-reset/confirm', method: 'POST', body: reset },
    { url: '/user/change-password', method: 'PATCH', body: change },
  ]);
  assert.equal(JSON.stringify(store.getState()).includes(token), false);
  assert.equal(JSON.stringify(store.getState()).includes(change.currentPassword), false);
  store.dispatch(authApi.util.resetApiState());
});

test('recovery mutations propagate backend and network failures', async () => {
  const mocks = {
    '@shared-contracts': load('packages/api-contracts/src/endpoints.ts'),
    '@shared-api': {},
    '@config/env': { getApiUrl: () => 'https://example.test' },
    '../slices/authSlice': {},
    './authenticatedBaseQuery': { createAuthenticatedBaseQuery: () => async (request) => ({
      error: request.url.endsWith('/request')
        ? { status: 'FETCH_ERROR', error: 'offline' }
        : { status: 400, data: { message: 'Invalid or expired' } },
    }) },
    '../../shared/observability/apiInstrumentation': {},
  };
  const { authApi } = load('src/store/apis/authApi.ts', mocks);
  const store = configureStore({
    reducer: { [authApi.reducerPath]: authApi.reducer },
    middleware: (getDefault) => getDefault().concat(authApi.middleware),
  });
  await assert.rejects(
    store.dispatch(authApi.endpoints.requestPasswordReset.initiate({ email: 'user@example.test' })).unwrap(),
    (error) => error.status === 'FETCH_ERROR',
  );
  await assert.rejects(
    store.dispatch(authApi.endpoints.confirmPasswordReset.initiate({
      token, password: 'new-password', confirmPassword: 'new-password',
    })).unwrap(),
    (error) => error.status === 400,
  );
  await assert.rejects(
    store.dispatch(authApi.endpoints.changePassword.initiate({
      email: 'user@example.test', currentPassword: 'incorrect', newPassword: 'new-password', confirmPassword: 'new-password',
    })).unwrap(),
    (error) => error.status === 400,
  );
  store.dispatch(authApi.util.resetApiState());
});
