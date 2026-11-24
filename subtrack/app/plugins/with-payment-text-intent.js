// Copies the "Add payment text" App Intent into the iOS app target (BRIEF.md › I). Shortcuts only lists
// actions compiled into the app itself, not ones in a pod, so modules/payment-texts can't carry it alone.
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withXcodeProject, IOSConfig } = require('expo/config-plugins');

const FILE = 'AddPaymentTextIntent.swift';
const SOURCE = path.join(__dirname, '..', 'modules', 'payment-texts', 'intent', FILE);

module.exports = function withPaymentTextIntent(config) {
  config = withDangerousMod(config, [
    'ios',
    (c) => {
      const dir = path.join(c.modRequest.platformProjectRoot, c.modRequest.projectName);
      fs.copyFileSync(SOURCE, path.join(dir, FILE));
      return c;
    },
  ]);
  return withXcodeProject(config, (c) => {
    const name = c.modRequest.projectName;
    const filepath = `${name}/${FILE}`;
    if (!c.modResults.hasFile(filepath)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath, groupName: name, project: c.modResults });
    }
    return c;
  });
};
