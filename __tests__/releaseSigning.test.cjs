const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const test = require('node:test');
const { configureReleaseSigning } = require('../plugins/withReleaseSigning');

const generated = `
android {
  buildTypes {
    debug {
      signingConfig signingConfigs.debug
    }
    release {
      signingConfig signingConfigs.debug
    }
  }
}
`;

test('Expo-generated release builds cannot fall back to the debug key', () => {
  const result = configureReleaseSigning(generated);
  assert.match(result, /debug\s*\{\s*signingConfig signingConfigs\.debug/);
  assert.match(result, /release\s*\{\s*signingConfig null/);
  assert.match(result, /apply from: new File\(rootDir, '\.\.\/plugins\/releaseSigning\.gradle'\)/);
  assert.equal(configureReleaseSigning(result), result);
});

test('plugin fails closed if the generated signing configuration changes', () => {
  assert.throws(() => configureReleaseSigning('android { buildTypes { release {} } }'));
  assert.throws(() => configureReleaseSigning(`${generated}\napply from: new File(rootDir, '../plugins/releaseSigning.gradle')`));
});

test('checked-in Android project applies the same secure signing script', () => {
  const source = fs.readFileSync(path.join(__dirname, '../android/app/build.gradle'), 'utf8');
  assert.equal(configureReleaseSigning(source), source);
  assert.match(source, /release\s*\{\s*signingConfig null/);
});

test('Expo prebuild template is rewritten to release-only secure signing', () => {
  const template = execFileSync('tar', [
    '-xOzf', path.join(__dirname, '../node_modules/expo/template.tgz'),
    'package/android/app/build.gradle',
  ], { encoding: 'utf8' });
  const rewritten = configureReleaseSigning(template);
  assert.match(rewritten, /debug\s*\{\s*signingConfig signingConfigs\.debug/);
  assert.match(rewritten, /release\s*\{\s*[\s\S]*?signingConfig null/);
  assert.match(rewritten, /apply from: new File\(rootDir, '\.\.\/plugins\/releaseSigning\.gradle'\)/);
});

test('release task graph requires all credentials and rejects the debug keystore', () => {
  const source = fs.readFileSync(path.join(__dirname, '../plugins/releaseSigning.gradle'), 'utf8');
  for (const variable of [
    'ANDROID_RELEASE_STORE_FILE',
    'ANDROID_RELEASE_STORE_PASSWORD',
    'ANDROID_RELEASE_KEY_ALIAS',
    'ANDROID_RELEASE_KEY_PASSWORD',
  ]) {
    assert.ok(source.includes(`'${variable}'`), `missing guard for ${variable}`);
  }
  assert.match(source, /gradle\.taskGraph\.whenReady/);
  assert.match(source, /Release signing requires environment variables/);
  assert.match(source, /Release signing keystore does not exist/);
  assert.match(source, /The debug keystore cannot be used for release signing/);
  assert.match(source, /signingConfigs\.getByName\('secureRelease'\)/);
});
