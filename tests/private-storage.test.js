const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { expo } = require("../app.json");
const privateStorage = require("../plugins/withPrivateStorage");

test("자동 백업과 기기 이전에서 기록·사진·설정 파일을 제외한다", async () => {
  expect(expo.plugins).toContain("./plugins/withPrivateStorage");
  const platformProjectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "private-storage-"));
  try {
    const modRequest = { platformProjectRoot, platform: "android", projectRoot: process.cwd() };
    const cfg = privateStorage({ ...expo, _internal: { projectRoot: process.cwd() } });
    const app = { $: { "android:allowBackup": "true" } };
    await cfg.mods.android.manifest({ ...cfg, modRequest, modResults: { manifest: { application: [app] } } });
    await cfg.mods.android.dangerous({ ...cfg, modRequest });
    expect(app.$["android:allowBackup"]).toBe("false");
    for (const [key, sections] of [
      ["fullBackupContent", ["full-backup-content"]],
      ["dataExtractionRules", ["cloud-backup", "device-transfer"]],
    ]) {
      const file = app.$["android:" + key].slice(1) + ".xml";
      const xml = fs.readFileSync(path.join(platformProjectRoot, "app/src/main/res", file), "utf8");
      for (const section of sections) {
        const rules = xml.split("<" + section + ">")[1].split("</" + section + ">")[0];
        for (const domain of ["root", "file", "database", "sharedpref", "external"])
          expect(rules).toContain(`<exclude domain="${domain}" path="." />`);
      }
    }
  } finally {
    fs.rmSync(platformProjectRoot, { recursive: true, force: true });
  }
});
