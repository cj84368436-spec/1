const fs = require("node:fs");
const path = require("node:path");
const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");

// OS 자동 백업과 기기 이전만 제외한다. 사용자가 내보내는 JSON은 별도다.
const domains = ["root", "file", "database", "sharedpref", "external"];
const exclusions = domains.map(domain => `    <exclude domain="${domain}" path="." />`).join("\n");

module.exports = function withPrivateStorage(config) {
  config = withAndroidManifest(config, cfg => {
    const app = cfg.modResults.manifest.application[0];
    app.$ = {
      ...app.$,
      "android:allowBackup": "false",
      "android:fullBackupContent": "@xml/backup_rules",
      "android:dataExtractionRules": "@xml/data_extraction_rules",
    };
    return cfg;
  });
  return withDangerousMod(config, ["android", async cfg => {
    const dir = path.join(cfg.modRequest.platformProjectRoot, "app/src/main/res/xml");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "backup_rules.xml"), `<full-backup-content>
${exclusions}
</full-backup-content>
`);
    fs.writeFileSync(path.join(dir, "data_extraction_rules.xml"), `<data-extraction-rules>
  <cloud-backup>
${exclusions}
  </cloud-backup>
  <device-transfer>
${exclusions}
  </device-transfer>
</data-extraction-rules>
`);
    return cfg;
  }]);
};
