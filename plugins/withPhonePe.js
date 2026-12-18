const {
  AndroidConfig,
  withAndroidManifest,
  withAndroidStyles,
  withInfoPlist,
} = require("@expo/config-plugins");

const PHONEPE_CHECKOUT_THEME = "LuciraPhonePeCheckoutTheme";
const PHONEPE_ACTIVITIES = [
  "com.phonepe.intent.sdk.ui.b2bPg.B2bPgActivity",
  "com.phonepepaymentsdk.PhonePeSDKIntermediateActivity",
];

const PHONEPE_IOS_SCHEMES = [
  "ppemerchantsdkv1",
  "ppemerchantsdkv2",
  "ppemerchantsdkv3",
  "phonepe",
  "tez",
  "gpay",
  "paytmmp",
  "upi",
];

const ANDROID_UPI_PACKAGES = [
  "com.phonepe.app",
  "com.phonepe.app.preprod",
  "com.phonepe.simulator",
  "com.google.android.apps.nbu.paisa.user",
  "net.one97.paytm",
  "in.org.npci.upiapp",
  "in.amazon.mShop.android.shopping",
  "com.dreamplug.androidapp",
  "com.whatsapp",
];

const ANDROID_UPI_SCHEMES = ["upi", "phonepe", "tez", "gpay", "paytmmp"];

function withPhonePeManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    if (!Array.isArray(manifest.queries)) {
      manifest.queries = [{}];
    } else if (manifest.queries.length === 0) {
      manifest.queries.push({});
    }

    const queries = manifest.queries[0];
    if (!Array.isArray(queries.package)) {
      queries.package = [];
    }

    const existingPackages = new Set(
      queries.package.map((p) => p?.$?.["android:name"]).filter(Boolean)
    );
    for (const pkg of ANDROID_UPI_PACKAGES) {
      if (!existingPackages.has(pkg)) {
        queries.package.push({ $: { "android:name": pkg } });
      }
    }

    if (!Array.isArray(queries.intent)) {
      queries.intent = [];
    }
    for (const scheme of ANDROID_UPI_SCHEMES) {
      const hasScheme = queries.intent.some((i) =>
        (i?.data || []).some((d) => d?.$?.["android:scheme"] === scheme)
      );
      if (!hasScheme) {
        queries.intent.push({
          action: [{ $: { "android:name": "android.intent.action.VIEW" } }],
          data: [{ $: { "android:scheme": scheme } }],
        });
      }
    }

    // Override PhonePe IntentSDK's dimmed translucent dark theme so the top
    // status bar / safe area matches the white checkout header with dark icons.
    AndroidConfig.Manifest.ensureToolsAvailable(cfg.modResults);
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    if (!Array.isArray(application.activity)) {
      application.activity = [];
    }

    for (const activityName of PHONEPE_ACTIVITIES) {
      let activity = application.activity.find(
        (entry) => entry?.$?.["android:name"] === activityName
      );
      if (!activity) {
        activity = { $: { "android:name": activityName } };
        application.activity.push(activity);
      }
      const existingReplace = String(activity.$["tools:replace"] || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (!existingReplace.includes("android:theme")) {
        existingReplace.push("android:theme");
      }
      activity.$["android:theme"] = `@style/${PHONEPE_CHECKOUT_THEME}`;
      activity.$["tools:replace"] = existingReplace.join(",");
    }

    return cfg;
  });
}

function withPhonePeAndroidStyles(config) {
  return withAndroidStyles(config, (cfg) => {
    cfg.modResults.resources = cfg.modResults.resources || {};
    cfg.modResults.resources.$ = {
      ...(cfg.modResults.resources.$ || {}),
      "xmlns:tools": "http://schemas.android.com/tools",
    };

    const parent = {
      name: PHONEPE_CHECKOUT_THEME,
      parent: "Theme.AppCompat.Light.NoActionBar",
    };

    const styleItems = [
      { name: "android:windowIsTranslucent", value: "false" },
      { name: "android:windowIsFloating", value: "false" },
      { name: "android:backgroundDimEnabled", value: "false" },
      { name: "android:windowBackground", value: "@android:color/white" },
      { name: "android:colorBackground", value: "@android:color/white" },
      { name: "android:windowNoTitle", value: "true" },
      { name: "android:windowContentOverlay", value: "@null" },
      { name: "android:windowDrawsSystemBarBackgrounds", value: "true" },
      { name: "android:windowTranslucentStatus", value: "false" },
      { name: "android:windowTranslucentNavigation", value: "false" },
      { name: "android:statusBarColor", value: "@android:color/white" },
      { name: "android:navigationBarColor", value: "@android:color/white" },
      { name: "android:windowLightStatusBar", value: "true", targetApi: "23" },
      { name: "android:windowLightNavigationBar", value: "true", targetApi: "27" },
    ];

    for (const item of styleItems) {
      cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, {
        add: true,
        parent,
        name: item.name,
        value: item.value,
        targetApi: item.targetApi,
      });
    }

    return cfg;
  });
}

function withPhonePeIosPlist(config) {
  return withInfoPlist(config, (cfg) => {
    const plist = cfg.modResults;
    const existing = Array.isArray(plist.LSApplicationQueriesSchemes)
      ? plist.LSApplicationQueriesSchemes
      : [];
    plist.LSApplicationQueriesSchemes = [...new Set([...existing, ...PHONEPE_IOS_SCHEMES])];

    const appScheme = String(cfg.scheme || "lucira").trim() || "lucira";
    const urlTypes = Array.isArray(plist.CFBundleURLTypes)
      ? plist.CFBundleURLTypes
      : [];
    const hasScheme = urlTypes.some((entry) =>
      Array.isArray(entry?.CFBundleURLSchemes) &&
      entry.CFBundleURLSchemes.includes(appScheme)
    );
    if (!hasScheme) {
      urlTypes.push({ CFBundleURLSchemes: [appScheme] });
    }
    plist.CFBundleURLTypes = urlTypes;

    return cfg;
  });
}

module.exports = function withPhonePe(config) {
  config = withPhonePeManifest(config);
  config = withPhonePeAndroidStyles(config);
  config = withPhonePeIosPlist(config);
  return config;
};
