// Gradle properties that used to be set by hand in android/gradle.properties, so prebuild keeps them.
const { withGradleProperties } = require('expo/config-plugins');

const PROPS = [
  { key: 'expo.useLegacyPackaging', value: 'true' },
  { comment: 'The app never scans barcodes: leaves expo-camera\'s ML Kit barcode scanner (about 6 MB) out of the APK.', key: 'expo.camera.barcode-scanner-enabled', value: 'false' },
];

module.exports = function withSubtrackGradleProperties(config) {
  return withGradleProperties(config, (c) => {
    for (const { comment, key, value } of PROPS) {
      const at = c.modResults.findIndex((p) => p.type === 'property' && p.key === key);
      if (at !== -1) {
        c.modResults[at].value = value;
        continue;
      }
      if (comment) c.modResults.push({ type: 'comment', value: comment });
      c.modResults.push({ type: 'property', key, value });
    }
    return c;
  });
};
