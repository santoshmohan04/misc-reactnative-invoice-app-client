const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
function load(file, mocks = {}) {
  const filename = path.join(root, file);
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: filename,
  });
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(
    (id) => Object.hasOwn(mocks, id) ? mocks[id] : require(id), loaded, loaded.exports,
  );
  return loaded.exports;
}

const { redactSentryData } = load('src/shared/observability/sentryRedaction.ts');

test('redacts sensitive nested request, response, headers and error data', () => {
  const event = {
    request: {
      url: 'https://example.test/password-reset?token=reset-secret',
      headers: { AUTHORIZATION: 'Bearer access-secret', Cookie: 'cookie-secret' },
      data: '{"password":"password-secret"}',
    },
    extra: {
      newPassword: 'new-secret',
      auth: { refresh_token: 'refresh-secret' },
      response: { data: { accessToken: 'response-secret' } },
      error: 'Authorization: Bearer error-secret',
      safeStatus: 400,
    },
    exception: { values: [{ value: 'Failed: {"password":"exception-secret"}' }] },
  };
  const result = JSON.stringify(redactSentryData(event));
  for (const secret of ['reset-secret', 'access-secret', 'cookie-secret', 'password-secret', 'new-secret', 'refresh-secret', 'response-secret', 'error-secret', 'exception-secret']) {
    assert.equal(result.includes(secret), false, secret);
  }
  assert.equal(JSON.parse(result).extra.safeStatus, 400);
});

test('strips URL queries and fragments from nested spans and breadcrumbs', () => {
  const data = {
    spans: [{ description: 'GET https://example.test/path?unknown=private-value#fragment', data: { 'http.response.status_code': 200, 'http.query': 'other=private-value' } }],
    breadcrumb: { category: 'xhr', data: { url: 'https://example.test/path?unknown=private-value' } },
  };
  const clean = redactSentryData(data);
  assert.equal(clean.spans[0].description, 'GET https://example.test/path');
  assert.equal(clean.breadcrumb.data.url, 'https://example.test/path');
  assert.equal(clean.spans[0].data['http.response.status_code'], 200);
  assert.equal(clean.spans[0].data['http.query'], '[Filtered]');
  assert.equal(data.breadcrumb.data.url.includes('private-value'), true);
});

test('filters cyclic or deeply nested values rather than leaking or throwing', () => {
  const value = { safe: 1 };
  value.self = value;
  assert.deepEqual(redactSentryData(value), { safe: 1, self: '[Filtered]' });
});

test('Sentry installs redaction for errors, transactions, spans and breadcrumbs', () => {
  let options;
  const mockSentry = {
    init: (value) => { options = value; },
    reactNavigationIntegration: () => ({ registerNavigationContainer() {} }),
  };
  const sentry = load('src/shared/observability/sentry.ts', {
    'react-native': { Platform: { OS: 'android' } },
    'expo-constants': { __esModule: true, default: { expoConfig: {} } },
    '@sentry/react-native': mockSentry,
    './sentryRedaction': { redactSentryData },
  });
  sentry.initSentry();
  assert.equal(options.enableCaptureFailedRequests, false);
  assert.equal(options.enableLogs, false);
  assert.equal(options.beforeBreadcrumb({ category: 'console', message: 'unlabelled-secret' }), null);
  const payload = { data: { authorization: 'bearer-secret', url: 'https://example.test/path?token=reset-secret' } };
  for (const hook of ['beforeSend', 'beforeSendTransaction', 'beforeSendSpan', 'beforeBreadcrumb']) {
    const output = JSON.stringify(options[hook](payload));
    assert.equal(output.includes('bearer-secret'), false, hook);
    assert.equal(output.includes('reset-secret'), false, hook);
  }
});
