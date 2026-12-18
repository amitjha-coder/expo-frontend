/*
 * WebEngage React Native docs — Android steps the webengage-expo plugin does not do:
 *
 * 1. `WebengageBridge.getInstance()` in Application.onCreate (docs: "Add This").
 *    It registers the WebEngage push / in-app click callbacks at process start. Without
 *    it they are only registered when React Native creates its modules, which is after
 *    WebEngage has handled a push tapped while the app was closed — so that deep link
 *    could be lost. The bridge queues the event until JS listeners attach.
 *
 * 2. `com.android.installreferrer:installreferrer:2.2` (docs: needed for the
 *    "App Installed" event and First Acquisition Details).
 *
 * Native change: needs a new build (EAS build / expo run:android), not an OTA update.
 */
const { withMainApplication, withAppBuildGradle } = require("@expo/config-plugins");

const BRIDGE_CALL = "com.webengage.WebengageBridge.getInstance()";
const INSTALL_REFERRER = "com.android.installreferrer:installreferrer:2.2";

function addWebEngageBridge(contents, language) {
  if (contents.includes("WebengageBridge.getInstance()")) return contents;
  const isKotlin = language === "kt";
  const anchor = isKotlin ? /super\.onCreate\(\)[ \t]*\n/ : /super\.onCreate\(\);[ \t]*\n/;
  const match = contents.match(anchor);
  if (!match) {
    throw new Error("[withWebEngageAndroidExtras] super.onCreate() not found in MainApplication");
  }
  const lineStart = contents.lastIndexOf("\n", match.index) + 1;
  const indent = contents.slice(lineStart, match.index).match(/^[ \t]*/)[0];
  const line = `${indent}// WebEngage: register push / in-app click callbacks at process start (RN docs)\n${indent}${BRIDGE_CALL}${isKotlin ? "" : ";"}\n`;
  const insertAt = match.index + match[0].length;
  return contents.slice(0, insertAt) + line + contents.slice(insertAt);
}

function addInstallReferrer(contents) {
  if (contents.includes("com.android.installreferrer:installreferrer")) return contents;
  const match = contents.match(/^dependencies\s*\{[ \t]*\n/m);
  if (!match) {
    throw new Error("[withWebEngageAndroidExtras] dependencies { } block not found in app/build.gradle");
  }
  const insertAt = match.index + match[0].length;
  const line = `    // WebEngage: App Installed event + First Acquisition Details (RN docs)\n    implementation("${INSTALL_REFERRER}")\n`;
  return contents.slice(0, insertAt) + line + contents.slice(insertAt);
}

const withWebEngageAndroidExtras = (config) => {
  config = withMainApplication(config, (cfg) => {
    cfg.modResults.contents = addWebEngageBridge(cfg.modResults.contents, cfg.modResults.language);
    return cfg;
  });
  config = withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== "groovy" && cfg.modResults.language !== "kt") return cfg;
    cfg.modResults.contents = addInstallReferrer(cfg.modResults.contents);
    return cfg;
  });
  return config;
};

module.exports = withWebEngageAndroidExtras;
module.exports.addWebEngageBridge = addWebEngageBridge;
module.exports.addInstallReferrer = addInstallReferrer;
