// import { Stack } from "expo-router";

// export default function RootStack() {
//   return (
//     <Stack screenOptions={{ headerShown: false }}>
//       {/* Auth */}
//       <Stack.Screen name="login" />
//       <Stack.Screen name="otp" />
//       <Stack.Screen name="register" />

//       {/* App */}
//       <Stack.Screen name="(tabs)" />
//     </Stack>
//   );
// }


import { Platform } from "react-native";
import { Stack } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";

// Native-stack statusBarStyle only on Android. On iOS, app.json sets
// UIViewControllerBasedStatusBarAppearance to false (the global StatusBar API that
// expo-status-bar uses needs that), and react-native-screens then logs a red error for
// every screen that sets statusBarStyle and ignores the value.
const stackStatusBar = (style) => (Platform.OS === "android" ? { statusBarStyle: style } : {});

// Routes that manage their own status bar (dark headers or dynamic scroll headers)
const SELF_MANAGED_STATUS_BAR_ROUTES = new Set([
  "(auth)",
  "(tabs)",
  "reel/index",
  "account/index",
  "addresses/index",
  "rewards/index",
]);

export default function RootStack() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right", // ✅ default push animation
        orientation: "portrait", // ✅ Force portrait
        ...stackStatusBar("dark"),
      }}
      screenListeners={{
        focus: (e) => {
          if (Platform.OS === "web") return;
          const targetKey = String(e?.target || "");
          const routeName = targetKey.split("-")[0];
          if (!SELF_MANAGED_STATUS_BAR_ROUTES.has(routeName)) {
            setStatusBarStyle("dark", false);
          }
        },
      }}
    >
      {/* ================= AUTH ================= */}
      <Stack.Screen name="(auth)" options={stackStatusBar("light")} />

      {/* ================= TABS ================= */}
      <Stack.Screen name="(tabs)" options={stackStatusBar("light")} />

      {/* ================= PUSH SCREENS (outside tabs) ================= */}
      <Stack.Screen name="products/[slug]" />
      <Stack.Screen name="category/[slug]" />
      <Stack.Screen name="search/[query]" />
      <Stack.Screen name="reel/index" />
      <Stack.Screen name="checkout" />
      <Stack.Screen name="(modals)" />
      <Stack.Screen name="wishlist" />
      <Stack.Screen name="reviews" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="account/index" />
      <Stack.Screen name="addresses/index" />
      <Stack.Screen name="rewards/index" />
      <Stack.Screen name="scheme/enroll" />
      <Stack.Screen name="scheme/payment" />
      <Stack.Screen name="scheme/payment-success" />
      <Stack.Screen name="dgrp/index" />
      <Stack.Screen name="my-dgrp/index" />

      {/* ================= MODALS ================= */}
      {/* <Stack.Screen
        name="all-category"
        options={{
          //presentation: "modal",
          animation: "slide_from_right",
        }}
      />
      <Stack.Screen
        name="menu/[id]"
        options={{
          //presentation: "modal",
          animation: "slide_from_right",
        }}
      /> */}
    </Stack>
  );
}
