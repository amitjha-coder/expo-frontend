const { withDangerousMod, withInfoPlist, IOSConfig } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

/**
 * Ensures iOS 27.0 + Expo SDK 58 compatibility during prebuild:
 * 1. Injects `import FirebaseCore` and `FirebaseApp.configure()` into SDK 58's
 *    SceneDelegate-based `AppDelegate.swift` (which `@react-native-firebase/app` 23.x
 *    otherwise skips because `factory.startReactNative` moved to `SceneDelegate`).
 * 2. Guarantees `UIApplicationSceneManifest` is present in `Info.plist`, which
 *    iOS 27 strictly enforces at launch (`UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`).
 */
function ensureFirebaseInSwiftAppDelegate(contents) {
  let updated = contents;

  if (!/^\s*import\s+FirebaseCore\b/m.test(updated)) {
    if (/^\s*(?:internal\s+)?import\s+Expo\b/m.test(updated)) {
      updated = updated.replace(
        /^(\s*(?:internal\s+)?import\s+Expo\b[^\r\n]*)/m,
        "$1\nimport FirebaseCore"
      );
    } else {
      updated = `import FirebaseCore\n${updated}`;
    }
  }

  if (!updated.includes("FirebaseApp.configure()")) {
    const configureSnippet =
      "    if FirebaseApp.app() == nil {\n      FirebaseApp.configure()\n    }\n";
    const superReturnRegex =
      /([ \t]*return\s+super\.application\(\s*application\s*,\s*didFinishLaunchingWithOptions:\s*launchOptions\s*\))/;
    const delegateAssignRegex = /([ \t]*let\s+delegate\s*=\s*ReactNativeDelegate\(\))/;

    if (delegateAssignRegex.test(updated)) {
      updated = updated.replace(delegateAssignRegex, `${configureSnippet}$1`);
    } else if (superReturnRegex.test(updated)) {
      updated = updated.replace(superReturnRegex, `${configureSnippet}$1`);
    }
  }

  return updated;
}

function withIos27SceneManifest(config) {
  return withInfoPlist(config, (cfg) => {
    const plist = cfg.modResults;
    if (!plist.UIApplicationSceneManifest) {
      plist.UIApplicationSceneManifest = {
        UIApplicationSupportsMultipleScenes: false,
        UISceneConfigurations: {
          UIWindowSceneSessionRoleApplication: [
            {
              UISceneConfigurationName: "Default Configuration",
              UISceneDelegateClassName: "$(PRODUCT_MODULE_NAME).SceneDelegate",
            },
          ],
        },
      };
    }
    return cfg;
  });
}

function withIos27FirebaseAppDelegate(config) {
  return withDangerousMod(config, [
    "ios",
    async (cfg) => {
      try {
        const fileInfo = IOSConfig.Paths.getAppDelegate(cfg.modRequest.projectRoot);
        if (fileInfo && fileInfo.language === "swift" && fileInfo.path) {
          const current = await fs.promises.readFile(fileInfo.path, "utf8");
          const updated = ensureFirebaseInSwiftAppDelegate(current);
          if (updated !== current) {
            await fs.promises.writeFile(fileInfo.path, updated, "utf8");
          }
        }
      } catch (err) {
        console.warn("[withIos27Compatibility] Could not patch AppDelegate.swift:", err?.message);
      }
      return cfg;
    },
  ]);
}

/**
 * Prevents `react-native-webengage` from pulling `webengage-ios-sdk` via Swift
 * Package Manager while `webengage-expo` already depends on the `WebEngage` CocoaPod,
 * which otherwise causes duplicate `WebEngage.xcframework-ios.signature` archive errors.
 */
function withWebEngagePodfileDisableSpm(config) {
  return withDangerousMod(config, [
    "ios",
    async (cfg) => {
      try {
        const podfilePath = path.join(cfg.modRequest.platformProjectRoot, "Podfile");
        if (fs.existsSync(podfilePath)) {
          const current = await fs.promises.readFile(podfilePath, "utf8");
          if (!current.includes("WEBENGAGE_DISABLE_SPM")) {
            const snippet = "ENV['WEBENGAGE_DISABLE_SPM'] ||= 'true'\n";
            await fs.promises.writeFile(podfilePath, `${snippet}${current}`, "utf8");
          }
        }
      } catch (err) {
        console.warn("[withIos27Compatibility] Could not patch Podfile:", err?.message);
      }
      return cfg;
    },
  ]);
}

module.exports = function withIos27Compatibility(config) {
  config = withIos27SceneManifest(config);
  config = withIos27FirebaseAppDelegate(config);
  config = withWebEngagePodfileDisableSpm(config);
  return config;
};
