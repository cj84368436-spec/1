// Expo reads app.json first. Share the same signing team with the app and WidgetKit.
module.exports = ({ config }) => {
  config = { ...config, experiments: { ...config.experiments, baseUrl: webExport() ? "/1" : undefined } };
  const appleTeamId = process.env.APPLE_TEAM_ID?.trim() || config.ios?.appleTeamId;
  if (!appleTeamId) return config;
  if (!/^[A-Z0-9]{10}$/.test(appleTeamId)) {
    throw new Error("APPLE_TEAM_ID는 Apple Developer의 10자리 Team ID여야 합니다.");
  }
  return { ...config, ios: { ...config.ios, appleTeamId } };
};
// GitHub Pages prefixes would create invalid Android resource names like 1_*.png.
function webExport() {
  return process.env.npm_lifecycle_event === "export:web" ||
    process.argv.includes("--web") || process.argv.includes("--platform=web") ||
    process.argv.some((arg, i) => arg === "--platform" && process.argv[i + 1] === "web");
}
