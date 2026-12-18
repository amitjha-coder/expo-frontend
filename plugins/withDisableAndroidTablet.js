const { withAndroidManifest } = require("@expo/config-plugins");

module.exports = function withDisableAndroidTablet(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    
    // Ensure supports-screens array exists
    if (!manifest["supports-screens"]) {
      manifest["supports-screens"] = [];
    }
    
    // Check if we already have a supports-screens element, if so, modify it
    if (manifest["supports-screens"].length === 0) {
      manifest["supports-screens"].push({ $: {} });
    }
    
    const supportsScreens = manifest["supports-screens"][0];
    
    // Set large and xlarge screens to false to disable tablet support on Android
    supportsScreens.$ = {
      ...supportsScreens.$,
      "android:smallScreens": "true",
      "android:normalScreens": "true",
      "android:largeScreens": "false",
      "android:xlargeScreens": "false",
      "android:requiresSmallestWidthDp": "320",
    };
    
    return config;
  });
};
