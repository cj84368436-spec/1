const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { expo } = require("../app.json");
const withWidgets = require("../plugins/withWidgets");

test("Android prebuild가 홈 위젯 receiver의 Kotlin 소스와 XML을 같은 앱에 설치한다", async () => {
  const root = path.resolve(__dirname, "..");
  const platformProjectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "jebal-widget-"));
  const modRequest = { projectRoot: root, platformProjectRoot, platform: "android" };
  try {
    const config = withWidgets({
      ...expo,
      ios: { ...expo.ios, appleTeamId: "TESTTEAM01" },
      _internal: { projectRoot: root },
    });
    await config.mods.android.dangerous({ ...config, modRequest });
    const manifest = { manifest: { application: [{}] } };
    await config.mods.android.manifest({ ...config, modResults: manifest, modRequest });
    const [receiver] = manifest.manifest.application[0].receiver;
    const className = expo.android.package + receiver.$["android:name"];
    const main = path.join(platformProjectRoot, "app/src/main");
    const kotlin = fs.readFileSync(path.join(main, "java", className.replaceAll(".", "/") + ".kt"), "utf8");
    expect(kotlin).toContain("package app.deadline.guide.widget");
    expect(kotlin).toContain("class JebalWidgetProvider : AppWidgetProvider()");
    const resource = receiver["meta-data"][0].$["android:resource"].replace("@xml/", "");
    const metadata = fs.readFileSync(path.join(main, "res/xml", resource + ".xml"), "utf8");
    expect(metadata).toContain('android:initialLayout="@layout/jebal_widget"');
    expect(fs.existsSync(path.join(main, "res/layout/jebal_widget.xml"))).toBe(true);
  } finally {
    fs.rmSync(platformProjectRoot, { recursive: true, force: true });
  }
});
