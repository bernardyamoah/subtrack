// expo-updates' create<Variant>UpdatesResources task declares only string inputs, so Gradle treats it as up to date
// after its first run and keeps the old app.manifest. A logo added later (gearup.png) is then missing from the
// embedded manifest and draws blank in release builds. This makes the task run on every build.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// subtrack: always regenerate the expo-updates manifest';
const BLOCK = `
${MARK}
tasks.matching { it.name.endsWith('UpdatesResources') }.configureEach { outputs.upToDateWhen { false } }
`;

module.exports = function withFreshUpdatesManifest(config) {
  return withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes(MARK)) c.modResults.contents += BLOCK;
    return c;
  });
};
