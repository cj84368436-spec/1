module.exports = (config) => ({
  type: "widget",
  name: "JebalWidget",
  bundleIdentifier: ".JebalWidget",
  deploymentTarget: "15.1",
  entitlements: {
    "com.apple.security.application-groups": config.ios.entitlements["com.apple.security.application-groups"],
  },
});
