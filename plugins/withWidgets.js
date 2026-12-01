const fs = require("fs");
const path = require("path");
const {
  withAndroidManifest,
  withDangerousMod,
  withEntitlementsPlist,
} = require("expo/config-plugins");

const APP_GROUP = "group.app.deadline.guide";
const ANDROID_PACKAGE_DIR = "app/deadline/guide/widget";

function copyDir(from, to) {
  if (!fs.existsSync(from)) return false;
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(source, target);
    else if (!fs.existsSync(target)) fs.copyFileSync(source, target);
  }
  return true;
}

/** iOS App Group — 앱과 위젯 확장이 같은 UserDefaults를 보게 한다. */
function withAppGroup(config) {
  return withEntitlementsPlist(config, (cfg) => {
    const groups = cfg.modResults["com.apple.security.application-groups"] || [];
    if (!groups.includes(APP_GROUP))
      cfg.modResults["com.apple.security.application-groups"] = [...groups, APP_GROUP];
    return cfg;
  });
}

/**
 * prebuild 뒤에 위젯 소스를 ios/·android/로 복사한다.
 * Xcode의 Widget Extension 타깃은 서명·빌드 설정이 얽혀 있어
 * 플러그인이 대신 만들지 않고, README의 1회 수동 단계로 남긴다.
 */
function withWidgetSources(config) {
  config = withDangerousMod(config, [
    "ios",
    async (cfg) => {
      const root = cfg.modRequest.projectRoot;
      copyDir(
        path.join(root, "native-widgets", "ios", "JebalWidget"),
        path.join(cfg.modRequest.platformProjectRoot, "JebalWidget"),
      );
      return cfg;
    },
  ]);

  config = withDangerousMod(config, [
    "android",
    async (cfg) => {
      const root = cfg.modRequest.projectRoot;
      const android = path.join(root, "native-widgets", "android");
      const main = path.join(
        cfg.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
      );
      copyDir(
        path.join(android, "java", ANDROID_PACKAGE_DIR),
        path.join(main, "java", ANDROID_PACKAGE_DIR),
      );
      copyDir(path.join(android, "res"), path.join(main, "res"));
      return cfg;
    },
  ]);

  return config;
}

/** Android AppWidgetProvider 등록. */
function withWidgetReceiver(config) {
  return withAndroidManifest(config, (cfg) => {
    const application = cfg.modResults.manifest.application?.[0];
    if (!application) return cfg;
    application.receiver = application.receiver || [];
    const name = ".widget.JebalWidgetProvider";
    if (application.receiver.some((r) => r.$?.["android:name"] === name))
      return cfg;
    application.receiver.push({
      $: { "android:name": name, "android:exported": "false" },
      "intent-filter": [
        {
          action: [
            { $: { "android:name": "android.appwidget.action.APPWIDGET_UPDATE" } },
          ],
        },
      ],
      "meta-data": [
        {
          $: {
            "android:name": "android.appwidget.provider",
            "android:resource": "@xml/jebal_widget_info",
          },
        },
      ],
    });
    return cfg;
  });
}

module.exports = function withWidgets(config) {
  config = withAppGroup(config);
  config = withWidgetSources(config);
  config = withWidgetReceiver(config);
  return config;
};
