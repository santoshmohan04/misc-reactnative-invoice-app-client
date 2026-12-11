const { withAppBuildGradle } = require('expo/config-plugins');

const marker = "apply from: new File(rootDir, '../plugins/releaseSigning.gradle')";
const debugRelease = /(\brelease\s*\{(?:(?!\n\s*\}).)*?\bsigningConfig\s+)signingConfigs\.debug/s;

function configureReleaseSigning(source) {
  if (source.includes(marker)) {
    if (debugRelease.test(source)) throw new Error('Release signing still uses the debug key');
    return source;
  }
  if (!debugRelease.test(source)) {
    throw new Error('Unable to secure generated Android release signing configuration');
  }
  return `${source.replace(debugRelease, '$1null')}\n${marker}\n`;
}

const withReleaseSigning = (config) => withAppBuildGradle(config, (result) => {
  if (result.modResults.language !== 'groovy') {
    throw new Error('Release signing plugin requires Groovy app/build.gradle');
  }
  result.modResults.contents = configureReleaseSigning(result.modResults.contents);
  return result;
});

module.exports = withReleaseSigning;
module.exports.configureReleaseSigning = configureReleaseSigning;
