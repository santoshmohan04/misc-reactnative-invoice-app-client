const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');

const loadTypeScriptModule = (filePath, mocks = {}) => {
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
  const mockRequire = (id) => {
    if (Object.prototype.hasOwnProperty.call(mocks, id)) return mocks[id];
    return require(id);
  };
  new Function('require', 'module', 'exports', outputText)(
    mockRequire,
    loaded,
    loaded.exports,
  );
  return loaded.exports;
};

const mutexModule = loadTypeScriptModule(
  path.join(root, 'packages', 'shared-api', 'src', 'refreshMutex.ts'),
);
const events = { errors: [], successes: [] };
const { createAuthenticatedBaseQuery } = loadTypeScriptModule(
  path.join(root, 'src', 'store', 'apis', 'authenticatedBaseQuery.ts'),
  {
    '@shared-contracts': { API_ENDPOINTS: { user: { refreshPrimary: '/user/refresh' } } },
    '@shared-api': {
      RefreshMutex: mutexModule.RefreshMutex,
      unwrapSuccessPayload: (value) => (
        value && typeof value === 'object' && 'data' in value ? value.data : value
      ),
      extractAccessToken: (_response, value) => value?.accessToken ?? null,
      extractRefreshToken: (_response, value) => value?.refreshToken ?? null,
    },
    '../slices/authSlice': {
      logout: () => ({ type: 'auth/logout' }),
      updateTokens: (payload) => ({ type: 'auth/updateTokens', payload }),
    },
    '../../shared/observability/apiInstrumentation': {
      instrumentApiError: (...args) => events.errors.push(args),
      instrumentApiSuccess: (...args) => events.successes.push(args),
    },
    '../../shared/observability/performance': {
      withLatencyMetric: (_operation, run) => run(),
    },
  },
);

const authenticatedState = () => ({
  auth: {
    user: { _id: 'user-1' },
    token: 'expired-access',
    refreshToken: 'old-refresh',
    isAuthenticated: true,
    sessionVersion: 1,
  },
});

const createApi = (state = authenticatedState()) => {
  const actions = [];
  return {
    actions,
    api: {
      endpoint: 'getInvoices',
      getState: () => state,
      dispatch: (action) => {
        actions.push(action);
        if (action.type === 'auth/updateTokens') {
          state.auth.token = action.payload.access_token;
          state.auth.refreshToken = action.payload.refresh_token;
        }
        if (action.type === 'auth/logout') {
          state.auth.user = null;
          state.auth.token = null;
          state.auth.refreshToken = null;
          state.auth.isAuthenticated = false;
          state.auth.sessionVersion += 1;
        }
        return action;
      },
    },
    state,
  };
};

const success = (data) => ({ data });
const unauthorized = () => ({ error: { status: 401, data: { message: 'Unauthorized' } } });

const createRefreshingBaseQuery = (refreshResponse, calls = []) => async (args) => {
  const request = typeof args === 'string' ? { url: args } : args;
  const authorization = new Headers(request.headers).get('authorization');
  calls.push({ url: request.url, authorization, body: request.body });

  if (request.url === '/user/refresh') {
    return typeof refreshResponse === 'function'
      ? refreshResponse(request)
      : refreshResponse;
  }
  if (authorization === 'Bearer fresh-access') return success({ result: request.url });
  return unauthorized();
};

const refreshSuccess = success({
  success: true,
  data: { accessToken: 'fresh-access', refreshToken: 'fresh-refresh' },
});

test('refreshes an expired access token and retries the original request', async () => {
  events.errors.length = 0;
  events.successes.length = 0;
  const calls = [];
  const { api, state, actions } = createApi();
  const baseQuery = createAuthenticatedBaseQuery(
    createRefreshingBaseQuery(refreshSuccess, calls),
    'data',
  );

  const result = await baseQuery('/invoices', api, {});

  assert.deepEqual(result, success({ result: '/invoices' }));
  assert.deepEqual(calls.map((call) => call.url), [
    '/invoices',
    '/user/refresh',
    '/invoices',
  ]);
  assert.equal(calls[0].authorization, 'Bearer expired-access');
  assert.equal(calls[1].body.refresh_token, 'old-refresh');
  assert.equal(calls[2].authorization, 'Bearer fresh-access');
  assert.equal(state.auth.refreshToken, 'fresh-refresh');
  assert.equal(actions.filter((action) => action.type === 'auth/updateTokens').length, 1);
});

test('concurrent 401 responses share one refresh request', async () => {
  const calls = [];
  let releaseRefresh;
  const refreshGate = new Promise((resolve) => { releaseRefresh = resolve; });
  const { api } = createApi();
  const rawBaseQuery = createRefreshingBaseQuery(async () => {
    await refreshGate;
    return refreshSuccess;
  }, calls);
  const baseQuery = createAuthenticatedBaseQuery(rawBaseQuery, 'data');

  const first = baseQuery('/invoices', api, {});
  const second = baseQuery('/customers', api, {});
  while (calls.filter((call) => call.url === '/invoices' || call.url === '/customers').length < 2) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  releaseRefresh();
  const results = await Promise.all([first, second]);

  assert.equal(results.length, 2);
  assert.ok(results.every((result) => !result.error));
  assert.equal(calls.filter((call) => call.url === '/user/refresh').length, 1);
  assert.equal(calls.filter((call) => call.authorization === 'Bearer fresh-access').length, 2);
});

test('logs out when the backend rejects a revoked refresh token', async () => {
  const calls = [];
  const { api, state, actions } = createApi();
  const baseQuery = createAuthenticatedBaseQuery(
    createRefreshingBaseQuery(unauthorized(), calls),
    'auth',
  );

  const result = await baseQuery('/user/user', api, {});

  assert.equal(result.error.status, 401);
  assert.equal(state.auth.isAuthenticated, false);
  assert.equal(actions.filter((action) => action.type === 'auth/logout').length, 1);
  assert.equal(calls.filter((call) => call.url === '/user/user').length, 1);
});

test('preserves the session on offline and server errors', async (t) => {
  const failures = [
    ['offline network error', { error: { status: 'FETCH_ERROR', error: 'Network request failed' } }],
    ['server error', { error: { status: 500, data: { message: 'Unavailable' } } }],
  ];

  for (const [name, refreshFailure] of failures) {
    await t.test(name, async () => {
      const { api, state, actions } = createApi();
      const calls = [];
      const baseQuery = createAuthenticatedBaseQuery(
        createRefreshingBaseQuery(refreshFailure, calls),
        'data',
      );

      const result = await baseQuery('/items', api, {});

      assert.equal(result.error.status, 401);
      assert.equal(state.auth.isAuthenticated, true);
      assert.equal(state.auth.token, 'expired-access');
      assert.equal(actions.some((action) => action.type === 'auth/logout'), false);
      assert.equal(calls.filter((call) => call.url === '/items').length, 1);
    });
  }
});

test('does not restore credentials or retry when logout occurs during refresh', async () => {
  const calls = [];
  let releaseRefresh;
  const refreshGate = new Promise((resolve) => { releaseRefresh = resolve; });
  const { api, state, actions } = createApi();
  const baseQuery = createAuthenticatedBaseQuery(
    createRefreshingBaseQuery(async () => {
      await refreshGate;
      return refreshSuccess;
    }, calls),
    'data',
  );

  const pendingRequest = baseQuery('/invoices', api, {});
  while (calls.filter((call) => call.url === '/user/refresh').length === 0) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  api.dispatch({ type: 'auth/logout' });
  releaseRefresh();
  const result = await pendingRequest;

  assert.equal(result.error.status, 401);
  assert.equal(state.auth.token, null);
  assert.equal(state.auth.refreshToken, null);
  assert.equal(calls.filter((call) => call.url === '/invoices').length, 1);
  assert.equal(actions.some((action) => action.type === 'auth/updateTokens'), false);
});

test('does not loop when the retried request also returns 401', async () => {
  const calls = [];
  const { api } = createApi();
  const rawBaseQuery = async (args) => {
    const request = typeof args === 'string' ? { url: args } : args;
    calls.push(request.url);
    if (request.url === '/user/refresh') return refreshSuccess;
    return unauthorized();
  };
  const baseQuery = createAuthenticatedBaseQuery(rawBaseQuery, 'data');

  const result = await baseQuery('/invoices', api, {});

  assert.equal(result.error.status, 401);
  assert.deepEqual(calls, ['/invoices', '/user/refresh', '/invoices']);
});

test('uses restored credentials and persists rotated tokens in auth state', async () => {
  const restoredState = authenticatedState();
  const { api, state } = createApi(restoredState);
  const baseQuery = createAuthenticatedBaseQuery(
    createRefreshingBaseQuery(refreshSuccess),
    'data',
  );

  const result = await baseQuery('/customers', api, {});

  assert.equal(result.data.result, '/customers');
  assert.equal(state.auth.token, 'fresh-access');
  assert.equal(state.auth.refreshToken, 'fresh-refresh');
  assert.equal(state.auth.sessionVersion, 1);
});

test('does not refresh recursively when the refresh endpoint itself returns 401', async () => {
  const calls = [];
  const { api, state, actions } = createApi();
  const baseQuery = createAuthenticatedBaseQuery(
    createRefreshingBaseQuery(unauthorized(), calls),
    'auth',
  );

  const result = await baseQuery('/user/refresh', api, {});

  assert.equal(result.error.status, 401);
  assert.equal(calls.filter((call) => call.url === '/user/refresh').length, 1);
  assert.equal(actions.some((action) => action.type === 'auth/logout'), false);
  assert.equal(state.auth.isAuthenticated, true);
});
