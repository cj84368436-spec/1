const fs = require("fs");
const path = require("path");
const {
  withAndroidManifest,
  withDangerousMod,
  withPlugins,
} = require("expo/config-plugins");

const ANDROID_PACKAGE_DIR = "app/deadline/guide/widget";

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(source, target);
    else fs.copyFileSync(source, target);
  }
}

function withWidgetSources(config) {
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
  config = withPlugins(config, [
    ["@bacons/apple-targets", { root: "./native-widgets/ios", appleTeamId: process.env.APPLE_TEAM_ID || config.ios?.appleTeamId }],
  ]);
  config = withWidgetSources(config);
  config = withWidgetReceiver(config);
  return config;
};
