// Expo reads app.json first. Share the same signing team with the app and WidgetKit.
module.exports = ({ config }) => {
  const appleTeamId = process.env.APPLE_TEAM_ID?.trim() || config.ios?.appleTeamId;
  if (!appleTeamId) return config;
  if (!/^[A-Z0-9]{10}$/.test(appleTeamId)) {
    throw new Error("APPLE_TEAM_ID는 Apple Developer의 10자리 Team ID여야 합니다.");
  }
  return { ...config, ios: { ...config.ios, appleTeamId } };
};
