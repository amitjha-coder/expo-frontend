const { execFileSync } = require("child_process");

/*
 * WebEngage native setup (webengage-expo config plugin). Any change here needs a
 * NEW native build (EAS build / expo run:*); an OTA update cannot apply it.
 *
 * The WebEngage licence code & data centre live ONLY in `app-backend/.env`
 * (`WEBENGAGE_LICENCE_CODE` / `WEBENGAGE_LICENSE_CODE`, `WEBENGAGE_ENV`) and
 * are fetched synchronously at build time from `${EXPO_PUBLIC_API_BASE_URL}/api/settings/webengage-config`
 * (Expo requires `app.config.js` to be synchronous).
 * Explicit env overrides (`EXPO_PUBLIC_WEBENGAGE_LICENSE_CODE`, `EXPO_PUBLIC_WEBENGAGE_ENV`)
 * still take precedence if provided.
 */

function fetchBackendWebEngageConfigSync() {
  const apiBase = String(
    process.env.EXPO_PUBLIC_API_BASE_URL || "https://server.lucirajewelry.com"
  )
    .trim()
    .replace(/\/+$/, "");

  const script = `
    (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch(${JSON.stringify(`${apiBase}/api/settings/webengage-config`)}, { signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) return;
        const data = await res.json();
        process.stdout.write(JSON.stringify({
          licenseCode: String(data?.licenseCode || "").trim(),
          env: String(data?.env || "").trim().toLowerCase(),
        }));
      } catch (_) {
        clearTimeout(timer);
      }
    })();
  `;

  try {
    const out = execFileSync(process.execPath, ["-e", script], {
      timeout: 5500,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return out ? JSON.parse(out) : null;
  } catch (_err) {
    return null;
  }
}

module.exports = ({ config }) => {
  const base = config || {};
  const plugins = Array.isArray(base.plugins) ? [...base.plugins] : [];

  let licenseCode = String(
    process.env.EXPO_PUBLIC_WEBENGAGE_LICENSE_CODE || process.env.WEBENGAGE_LICENSE_CODE || ""
  ).trim();

  let region = String(
    process.env.EXPO_PUBLIC_WEBENGAGE_ENV || process.env.WEBENGAGE_ENV || ""
  )
    .trim()
    .toLowerCase();

  if (!licenseCode) {
    const remote = fetchBackendWebEngageConfigSync();
    if (remote?.licenseCode) licenseCode = remote.licenseCode;
    if (!region && remote?.env) region = remote.env;
  }

  if (!region) region = "us";

  if (!licenseCode) {
    console.warn(
      "[app.config] WebEngage licence code could not be resolved from backend (/api/settings/webengage-config) " +
        "or env: skipping WebEngage native plugin for this config read."
    );
  }

  // iOS uses DEFAULT for the global data centre, IN / KSA / EUG otherwise.
  const iosEnv = region === "us" ? "DEFAULT" : region.toUpperCase();

  // aps-environment: "development" only for dev-client builds; store / TestFlight
  // / preview builds must be "production" or APNs pushes are rejected.
  // Local `npx expo run:*` builds are dev-signed too.
  const isDevBuild =
    process.env.EAS_BUILD_PROFILE === "development" ||
    (!process.env.EAS_BUILD && process.env.NODE_ENV === "development");

  const isWebEngageDebug =
    String(process.env.EXPO_PUBLIC_WEBENGAGE_DEBUG || "").trim().toLowerCase() === "true" ||
    process.env.EAS_BUILD_PROFILE === "webengage-debug";

  if (licenseCode) {
    plugins.push([
      "./node_modules/webengage-expo/src/withWebEngage.js",
      {
        push: {
          mode: isDevBuild ? "development" : "production",
        },
        ios: {
          WEGLicenseCode: licenseCode,
          WEGLogLevel: isWebEngageDebug ? "VERBOSE" : "DEFAULT",
          WEGEnvironment: iosEnv,
          // The app asks for notification permission itself (expo-notifications in
          // app/_layout.jsx); WebEngage still registers for the APNs token.
          WEGAutoRegister: true,
        },
        android: {
          manifest: {
            "com.webengage.sdk.android.environment": region,
            "com.webengage.sdk.android.key": licenseCode,
            "com.webengage.sdk.android.debug": isWebEngageDebug,
          },
        },
      },
    ]);
    // Android steps from the WebEngage RN docs that webengage-expo does not do:
    // WebengageBridge.getInstance() in MainApplication.onCreate + install referrer.
    plugins.push("./plugins/withWebEngageAndroidExtras.js");
  }

  const android = {
    ...(base.android || {}),
    googleServicesFile:
      process.env.GOOGLE_SERVICES_JSON ||
      base.android?.googleServicesFile ||
      "./google-services.json",
  };

  return {
    ...base,
    android,
    plugins,
  };
};