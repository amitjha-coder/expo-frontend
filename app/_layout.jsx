import 'react-native-gesture-handler';
import * as SplashScreen from "expo-splash-screen";
import Toast from 'react-native-toast-message';
import { useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, Text, TextInput, TouchableOpacity, Platform, LogBox, View, Linking, Dimensions, useColorScheme } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { checkIosAppStoreUpdate, checkOtaUpdate, checkPlayInAppUpdate } from "@/utils/appUpdates";
import * as Font from "expo-font";
import { FIGTREE_FONT_FILES } from "@/lib/figtreeFonts";
import { useFonts } from "expo-font";
import Animated, { useSharedValue, useAnimatedStyle } from "react-native-reanimated";
import AnimatedSplashScreen from "../components/AnimatedSplashScreen";

LogBox.ignoreLogs([
  '"shadow*" style props are deprecated',
  '"textShadow*" style props are deprecated',
  '[Reanimated] Reading from `value`',
  "Can't perform a React state update on a component that hasn't mounted yet",
  "TP verify module not linked yet",
]);

// Web polyfill for Alert.alert
if (Platform.OS === 'web') {
  try {
    const { Alert } = require('react-native');
    Alert.alert = (title, message, buttons) => {
      const text = [title, message].filter(Boolean).join('\n\n');
      if (!buttons || buttons.length <= 1) {
        if (typeof window !== 'undefined') window.alert(text);
        if (buttons && buttons[0] && typeof buttons[0].onPress === 'function') {
          buttons[0].onPress();
        }
        return;
      }
      const cancelBtn = buttons.find(b => b.style === 'cancel');
      const confirmBtn = buttons.find(b => b !== cancelBtn) || buttons[buttons.length - 1];
      const confirmed = typeof window !== 'undefined' ? window.confirm(text) : true;
      if (confirmed) {
        if (confirmBtn && typeof confirmBtn.onPress === 'function') confirmBtn.onPress();
      } else {
        if (cancelBtn && typeof cancelBtn.onPress === 'function') cancelBtn.onPress();
      }
    };
  } catch (e) {
    console.log("Alert polyfill error:", e);
  }
}

try {
  // Web fallback: Inject CSS to override default React Native Web classes, 

  // without breaking explicit 'fontFamily' styles (which RNWeb prefixes with 'r-fontFamily').
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const globalStyleId = 'lucira-global-typography';
    let style = document.getElementById(globalStyleId);
    if (!style) {
      style = document.createElement('style');
      style.id = globalStyleId;
      document.head.appendChild(style);
    }
    style.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=Abhaya+Libre:wght@400;500;600;700;800&display=swap');
      @import url('https://fonts.googleapis.com/css2?family=Figtree:ital,wght@0,300..900;1,300..900&display=swap');

      div[dir="auto"]:not([class*="r-fontFamily"]),
      span[dir="auto"]:not([class*="r-fontFamily"]),
      input:not([class*="r-fontFamily"]),
      textarea:not([class*="r-fontFamily"]) {
        font-family: 'Figtree', sans-serif;
      }

      h2,
      [role="heading"][aria-level="2"] {
        font-family: 'Abhaya Libre', serif !important;
        font-weight: 700;
      }
    `;
  }
} catch (e) {
  console.log("Could not set global font", e);
}

import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Immediately flush any oversized React Query cache to prevent Android SQLite 2MB CursorWindow crashes
AsyncStorage.removeItem("REACT_QUERY_OFFLINE_CACHE").catch(() => {});
import { persistor, store } from "@/store";
import RootStack from "./RootStack";
import { useDispatch, useSelector } from "react-redux";
import { fetchCartApi, fetchWishlistApi, getCartSessionId } from "@/lib/api";
import { setCartData } from "@/store/slices/cartSlice";
import { setWishlistData } from "@/store/slices/wishlistSlice";
import { useRootNavigationState, useRouter, useSegments, usePathname } from "expo-router";
import { logScreenView, setCurrentRoute, webEngageScreenData, webEngageScreenName } from "@/lib/analytics";
import { initGlobalNavigationProtection, resetGlobalNavigationLock } from "@/lib/safeNavigation";

// Initialize global debouncing for all router navigations
initGlobalNavigationProtection();
import FloatingContactButton from "@/components/FloatingContactButton";

import * as Device from 'expo-device';
import Constants from 'expo-constants';
import * as ScreenOrientation from 'expo-screen-orientation';
import { registerPushTokenApi, API_BASE_URL } from "@/lib/api";
import { webengageLogin, trackWebEngageScreen } from "@/lib/webengage";
import { setupWebEngagePush, registerWebEngageClickHandlers } from "@/lib/webengagePush";
import { normalizeAppUrl } from "@/utils/urlHelper";

let requestTrackingPermissionsAsync = null;
if (Platform.OS !== 'web') {
  try {
    requestTrackingPermissionsAsync = require('expo-tracking-transparency').requestTrackingPermissionsAsync;
  } catch (e) {
    console.log("Expo tracking transparency skipped:", e.message);
  }
}

const isExpoGo = Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient';

try {
  if (Platform.OS !== 'web') {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }
} catch (e) {
  console.log("Error locking screen orientation:", e);
}

let Notifications;
try {
  const { requireOptionalNativeModule } = require('expo-modules-core');
  const hasExpoApplication = Boolean(requireOptionalNativeModule?.('ExpoApplication'));
  if (!isExpoGo && Platform.OS !== 'web' && hasExpoApplication) {
    Notifications = require('expo-notifications');
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  }
} catch (e) {
  console.log("Expo notifications skipped:", e.message);
}

SplashScreen.preventAutoHideAsync().catch(() => {});

import { Redirect } from "expo-router";
export { ErrorBoundary } from "expo-router";

import { globalLoginSheetRef } from "@/utils/globalRefs";
import { LoginBottomSheet } from "@/components/LoginBottomSheet";

function AuthGate({ children }) {
  const segments = useSegments();
  const { isLoggedIn, accessToken, user } = useSelector((state) => state.auth);

  // If segments is empty, navigation hasn't mounted yet, so we render children to let it mount
  if (!segments || segments.length === 0) {
    return children;
  }

  const isAuthRoute = segments[0] === "(auth)";
  const hasSession = Boolean((isLoggedIn && accessToken) || user?.id);

  if (hasSession && isAuthRoute) {
    return <Redirect href="/(tabs)" />;
  }

  if (!hasSession) {
    const routePath = segments.join("/");
    if (routePath.includes("checkout/shipping") || (segments[0] === "checkout" && segments[1] === "shipping")) {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.location.replace("/checkout/cart");
      }
      return <Redirect href="/checkout/cart" />;
    }
    if (routePath.includes("checkout/payment") || (segments[0] === "checkout" && segments[1] === "payment")) {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.location.replace("/");
      }
      return <Redirect href="/" />;
    }
  }

  return children;
}

function AnalyticsRouteTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) {
      const screenName = webEngageScreenName(pathname);
      logScreenView(screenName, pathname);
      setCurrentRoute(pathname);
      // WebEngage screen (RN docs): lets in-app / in-line content target screens.
      // Replaces the website-style pageView event, which the app no longer sends.
      trackWebEngageScreen(screenName, webEngageScreenData(pathname));
    }
  }, [pathname]);

  return null;
}

/* ================= INITIAL FETCH CART ITEM WHEN APP WILL START ================= */
function CartRestore() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);

  useEffect(() => {
    if (user?.id || user?.phone) {
      webengageLogin(user);
    }
  }, [user?.id, user?.phone]);

  useEffect(() => {
    const restoreCart = async () => {
      try {
        const sessionId = await getCartSessionId();
        if (!user?.id && !sessionId) return;
        const cart = await fetchCartApi({ userId: user?.id, sessionId });
        dispatch(setCartData(cart));
      } catch (err) {
        console.log("Cart restore failed");
      }
    };

    restoreCart();
  }, [user?.id]);

  useEffect(() => {
    const restoreWishlist = async () => {
      try {
        const userId = user?.id || await AsyncStorage.getItem("userId");
        const sessionId = await AsyncStorage.getItem("sessionId");
        if (!userId && !sessionId) return;

        const wishlist = await fetchWishlistApi({ userId, sessionId });
        dispatch(setWishlistData(wishlist));
      } catch (err) {
        console.log("Wishlist restore failed");
      }
    };

    restoreWishlist();
  }, [user]);

  return null;
}

// Strip behind the Android navigation buttons on every screen, under the floating tab bar.
// It follows the phone's theme, like the buttons themselves (app.json userInterfaceStyle is
// "automatic"): light mode has dark buttons on smoke, dark mode has light buttons on black.
const NAV_STRIP_SMOKE = "#F5F5F5";
const NAV_STRIP_DARK = "#000000";

function GlobalBottomNav() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  if (Platform.OS === "ios" || insets.bottom === 0) return null;
  return (
    <View 
      style={{ 
        position: 'absolute', 
        bottom: 0, 
        left: 0, 
        right: 0, 
        height: insets.bottom, 
        backgroundColor: colorScheme === "dark" ? NAV_STRIP_DARK : NAV_STRIP_SMOKE,
        zIndex: 9999
      }} 
      pointerEvents="none"
    />
  );
}

function NotificationResponseListener() {
  const router = useRouter();

  useEffect(() => {
    const navigateToUrl = (rawUrl) => {
      if (!rawUrl) return;
      const targetUrl = normalizeAppUrl(rawUrl);
      if (!targetUrl) return;

      console.log("Navigating to notification URL:", targetUrl);
      setTimeout(() => {
        try {
          if (targetUrl.startsWith("http")) {
            Linking.openURL(targetUrl);
          } else {
            router.push(targetUrl);
          }
        } catch (e) {
          console.error("Failed to navigate to notification URL:", e);
        }
      }, 400);
    };

    // Listen for WebEngage Push, In-App CTA, and Universal Link clicks on Android & iOS
    registerWebEngageClickHandlers(navigateToUrl);

    if (!Notifications) return;

    const handleNotificationResponse = (response) => {
      const data = response?.notification?.request?.content?.data;
      if (!data) return;

      if (data.type === "app_update") {
        const isForceUpdate = data.forceUpdate === true || data.forceUpdate === "true";
        if (Platform.OS === "android") {
          checkPlayInAppUpdate({
            immediate: isForceUpdate,
            fallbackToStore: true,
          });
          return;
        }
        if (Platform.OS === "ios") {
          checkIosAppStoreUpdate({
            immediate: isForceUpdate,
            fallbackToStore: true,
            storeUrl: data.url,
          });
          return;
        }
        if (data.url) {
          navigateToUrl(data.url);
        }
        return;
      }

      if (data.url) {
        navigateToUrl(data.url);
      }
    };

    // 1. If the app was opened from a dead/killed state by clicking a notification
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        handleNotificationResponse(response);
      })
      .catch((err) => {
        console.warn("[Notifications] Error reading launch notification:", err?.message);
      });

    // 2. If the app was running in the background or foreground when clicked
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      handleNotificationResponse(response);
    });

    return () => subscription.remove();
  }, [router]);

  return null;
}

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

function AppUpdateChecker() {
  const lastCheckRef = useRef(0);

  useEffect(() => {
    if (Platform.OS === "web") return;

    const runChecks = () => {
      const now = Date.now();
      if (now - lastCheckRef.current < UPDATE_CHECK_INTERVAL_MS) return;
      lastCheckRef.current = now;

      if (Platform.OS === "android") {
        checkPlayInAppUpdate({ immediate: false });
      } else if (Platform.OS === "ios") {
        checkIosAppStoreUpdate({ immediate: false });
      }
      checkOtaUpdate({ promptUser: true });
    };

    const timer = setTimeout(runChecks, 2500);
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        runChecks();
      }
    });

    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return null;
}

function RootLayout() {
  const [splashAnimationComplete, setSplashAnimationComplete] = useState(false);

  // The app waits below the screen and slides up over the splash as it exits.
  // Measured root size: on Android the window height excludes system bars, which would leave the app peeking out.
  const [rootSize, setRootSize] = useState(() => Dimensions.get("window"));
  const splashExit = useSharedValue(0);
  const svRootHeight = useSharedValue(Dimensions.get("window").height);
  const appSlideStyle = useAnimatedStyle(() => {
    const progress = splashExit.get();
    if (progress >= 1) {
      return { transform: [{ translateY: 0 }] };
    }
    return {
      transform: [{ translateY: (1 - progress) * svRootHeight.get() }],
    };
  });

  const handleRootLayout = (event) => {
    const { width, height } = event.nativeEvent.layout;
    if (height > 0) {
      svRootHeight.set(height);
    }
    setRootSize((size) => (size.width === width && size.height === height ? size : { width, height }));
  };

  const [coreFontsLoaded, setCoreFontsLoaded] = useState(Platform.OS === 'web');

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let isMounted = true;

    async function loadNativeFonts() {
      const cdnFonts = {
        'AbhayaLibre-Bold': 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-Bold.ttf?v=1779366037',
        'AbhayaLibre-SemiBold': 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-SemiBold.ttf?v=1779366038',
        'AbhayaLibre-Medium': 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-Medium.ttf?v=1779366037',
        'AbhayaLibre-Regular': 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-Regular.ttf?v=1779366037',
        'AbhayaLibre-ExtraBold': 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-ExtraBold.ttf?v=1779366037',
        'Abhaya Libre': 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-Bold.ttf?v=1779366037',
        'Abhaya Libre Bold': 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-Bold.ttf?v=1779366037',
        'Abhaya Libre SemiBold': 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-SemiBold.ttf?v=1779366038',
        'Abhaya Libre Medium': 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-Medium.ttf?v=1779366037',
        'Abhaya Libre ExtraBold': 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-ExtraBold.ttf?v=1779366037',
      };

      // Static Figtree weights are bundled with the app (no network, no flash of system font).
      try {
        await Font.loadAsync(FIGTREE_FONT_FILES);
      } catch (figtreeErr) {
        console.warn('Error loading Figtree fonts:', figtreeErr);
      }

      try {
        await Font.loadAsync({
          'AbhayaLibre-Bold': require('../assets/fonts/AbhayaLibre-Bold.ttf'),
          'AbhayaLibre-SemiBold': require('../assets/fonts/AbhayaLibre-SemiBold.ttf'),
          'AbhayaLibre-Medium': require('../assets/fonts/AbhayaLibre-Medium.ttf'),
          'AbhayaLibre-Regular': require('../assets/fonts/AbhayaLibre-Regular.ttf'),
          'AbhayaLibre-ExtraBold': require('../assets/fonts/AbhayaLibre-ExtraBold.ttf'),
          'Abhaya Libre': require('../assets/fonts/AbhayaLibre-Bold.ttf'),
          'Abhaya Libre Bold': require('../assets/fonts/AbhayaLibre-Bold.ttf'),
          'Abhaya Libre SemiBold': require('../assets/fonts/AbhayaLibre-SemiBold.ttf'),
          'Abhaya Libre Medium': require('../assets/fonts/AbhayaLibre-Medium.ttf'),
          'Abhaya Libre ExtraBold': require('../assets/fonts/AbhayaLibre-ExtraBold.ttf'),
        });
      } catch (localErr) {
        try {
          await Font.loadAsync(cdnFonts);
        } catch (cdnErr) {
          console.warn('Error loading core fonts:', cdnErr);
        }
      }

      if (isMounted) {
        setCoreFontsLoaded(true);
      }

      // Load decorative engraving fonts in background so they never block core typography
      Font.loadAsync({
        'Lobster': 'https://raw.githubusercontent.com/google/fonts/main/ofl/lobster/Lobster-Regular.ttf',
        'Yellowtail': 'https://raw.githubusercontent.com/google/fonts/main/apache/yellowtail/Yellowtail-Regular.ttf',
        'Satisfy': 'https://raw.githubusercontent.com/google/fonts/main/apache/satisfy/Satisfy-Regular.ttf',
        'ABeeZee': 'https://raw.githubusercontent.com/google/fonts/main/ofl/abeezee/ABeeZee-Regular.ttf',
      }).catch(() => {});
    }

    loadNativeFonts();
    // Safety net: never keep the app hidden if font loading hangs.
    const fontTimeout = setTimeout(() => {
      if (isMounted) setCoreFontsLoaded(true);
    }, 4000);
    return () => {
      isMounted = false;
      clearTimeout(fontTimeout);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const styleId = 'expo-custom-fonts';
      let style = document.getElementById(styleId);
      if (!style) {
        style = document.createElement('style');
        style.id = styleId;
        document.head.appendChild(style);
      }
      style.textContent = `
        @import url('https://fonts.googleapis.com/css2?family=Abhaya+Libre:wght@400;500;600;700;800&display=swap');
        @font-face { font-family: 'Abhaya Libre'; font-weight: 400; src: url('https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-Regular.ttf?v=1779366037'); }
        @font-face { font-family: 'Abhaya Libre'; font-weight: 500; src: url('https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-Medium.ttf?v=1779366037'); }
        @font-face { font-family: 'Abhaya Libre'; font-weight: 600; src: url('https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-SemiBold.ttf?v=1779366038'); }
        @font-face { font-family: 'Abhaya Libre'; font-weight: 700; src: url('https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-Bold.ttf?v=1779366037'); }
        @font-face { font-family: 'Abhaya Libre'; font-weight: 800; src: url('https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-ExtraBold.ttf?v=1779366037'); }
        @font-face { font-family: 'Abhaya Libre Medium'; src: url('https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-Medium.ttf?v=1779366037'); }
        @font-face { font-family: 'Abhaya Libre SemiBold'; src: url('https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-SemiBold.ttf?v=1779366038'); }
        @font-face { font-family: 'Abhaya Libre Bold'; src: url('https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-Bold.ttf?v=1779366037'); }
        @font-face { font-family: 'Abhaya Libre ExtraBold'; src: url('https://cdn.shopify.com/s/files/1/0739/8516/3482/files/AbhayaLibre-ExtraBold.ttf?v=1779366037'); }
        @font-face { font-family: 'Figtree'; src: url('https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Figtree-VariableFont_wght.ttf?v=1779362620'); }
        @font-face { font-family: 'Figtree Italic'; src: url('https://cdn.shopify.com/s/files/1/0739/8516/3482/files/Figtree-Italic-VariableFont_wght.ttf?v=1779362621'); }
        @font-face { font-family: 'Lobster'; src: url('https://raw.githubusercontent.com/google/fonts/main/ofl/lobster/Lobster-Regular.ttf'); }
        @font-face { font-family: 'Yellowtail'; src: url('https://raw.githubusercontent.com/google/fonts/main/apache/yellowtail/Yellowtail-Regular.ttf'); }
        @font-face { font-family: 'Satisfy'; src: url('https://raw.githubusercontent.com/google/fonts/main/apache/satisfy/Satisfy-Regular.ttf'); }
        @font-face { font-family: 'ABeeZee'; src: url('https://raw.githubusercontent.com/google/fonts/main/ofl/abeezee/ABeeZee-Regular.ttf'); }
      `;
    }
  }, []);




  // ✅ Create QueryClient once
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
            gcTime: 1000 * 60 * 15,
            retry: 1,
            refetchOnMount: __DEV__ ? "always" : false,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  useEffect(() => {
    // Flush cache only when switching between different API host URLs
    AsyncStorage.getItem("LAST_ACTIVE_API_URL").then((lastUrl) => {
      if (lastUrl && lastUrl !== API_BASE_URL) {
        AsyncStorage.setItem("LAST_ACTIVE_API_URL", API_BASE_URL);
        AsyncStorage.removeItem("REACT_QUERY_OFFLINE_CACHE");
        queryClient.clear();
        console.log(`[Cache Sync] Cleared React Query cache. Switched API to: ${API_BASE_URL}`);
      } else if (!lastUrl) {
        AsyncStorage.setItem("LAST_ACTIVE_API_URL", API_BASE_URL);
      }
    }).catch(console.error);

    // Register Push Token
    async function setupPushNotifications() {
      try {
        let token;
        if (Platform.OS === 'android' && Notifications) {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'default',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#FF231F7C',
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
            bypassDnd: false,
            showBadge: true,
          });
        }

        if (Notifications) {
          const { status: existingStatus } = await Notifications.getPermissionsAsync();
          let finalStatus = existingStatus;
          if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
          }
          // WebEngage push: Android FCM token + message hand-off, push opt-in flag.
          setupWebEngagePush(Notifications, finalStatus === 'granted');
          if (finalStatus !== 'granted') {
            console.log('Failed to get push token for push notification!');
            return;
          }
          
          const projectId = 
            Constants?.expoConfig?.extra?.eas?.projectId ?? 
            Constants?.easConfig?.projectId ?? 
            "25279a04-27ef-4b61-8099-f9437b2430e4";

          token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;

          // Save token locally and to backend
          await AsyncStorage.setItem("expoPushToken", token);
          const userObj = store.getState()?.auth?.user;
          await registerPushTokenApi(token, userObj?.id || null);
          // The push token identifies this device: never print it in release logs.
          if (__DEV__) console.log("Push token registered successfully:", token);
        } else {
          console.log('Push Notifications disabled in Expo Go or Simulator');
        }
      } catch (err) {
        console.log("Error setting up push notifications:", err);
      }
    }

    // Register Push Token & App Tracking Transparency sequentially once the app window/scene is active
    let startupTimer = setTimeout(async () => {
      await setupPushNotifications();

      // Request App Tracking Transparency permission after notification dialog settles
      try {
        if (requestTrackingPermissionsAsync) {
          if (Platform.OS === "ios" && AppState.currentState !== "active") {
            await new Promise((resolve) => {
              const sub = AppState.addEventListener("change", (next) => {
                if (next === "active") {
                  sub.remove();
                  resolve();
                }
              });
              setTimeout(() => {
                sub.remove();
                resolve();
              }, 3000);
            });
          }
          const { status } = await requestTrackingPermissionsAsync();
          console.log('Tracking permission status:', status);
        }
      } catch (err) {
        console.log('Error requesting tracking permissions:', err);
      }
    }, 1200);

    return () => {
      clearTimeout(startupTimer);
    };
  }, [queryClient]);

  return (
    <GestureHandlerRootView style={styles.root} onLayout={handleRootLayout}>
      <Provider store={store}>
        <PersistGate persistor={persistor}>
          <QueryClientProvider client={queryClient}>
            <SafeAreaProvider initialMetrics={initialWindowMetrics}>
              {/* Slide wrapper sits inside SafeAreaProvider: the provider measures its own on-screen frame for insets */}
              <Animated.View style={[styles.root, appSlideStyle]}>
                {/* Render the app only once fonts are registered (the splash covers this
                    moment). Android's new architecture caches text measurements, so any text
                    laid out before Figtree loads keeps the fallback font's width and gets
                    clipped ("9% off" -> "9%") even after a remount. */}
                {coreFontsLoaded && (
                  <BottomSheetModalProvider>
                    <AuthGate>
                      <AnalyticsRouteTracker />
                      <NotificationResponseListener />
                      <AppUpdateChecker />
                      <CartRestore />
                      <RootStack />
                      <FloatingContactButton />
                      <GlobalBottomNav />
                      <LoginBottomSheet ref={globalLoginSheetRef} />
                    </AuthGate>
                  </BottomSheetModalProvider>
                )}
              </Animated.View>
            </SafeAreaProvider>
          </QueryClientProvider>
        </PersistGate>
      </Provider>

      {/* Splash Screen is handled by AnimatedSplashScreen */}
      {!splashAnimationComplete && (
        <AnimatedSplashScreen
          width={rootSize.width}
          height={rootSize.height}
          exitProgress={splashExit}
          onAnimationComplete={() => setSplashAnimationComplete(true)}
        />
      )}
      
      <Toast
        config={toastConfig}
        position="top"
        topOffset={Platform.OS === "web" ? 18 : 54}
        visibilityTime={3800}
      />
    </GestureHandlerRootView>
  );
}

// Light toast in the app's card style; each type gets a tinted icon badge.
const TOAST_VARIANTS = {
  success: {
    icon: "checkmark-circle",
    iconColor: "#15803D",
    badgeBg: "#E6F4EA",
  },
  error: {
    icon: "alert-circle",
    iconColor: "#B42318",
    badgeBg: "#FDECEC",
  },
  info: {
    icon: "information-circle",
    iconColor: "#8C5A4C",
    badgeBg: "#F5EEEB",
  },
};

function LuciraToast({ variant = "info", text1, text2, onPress }) {
  const palette = TOAST_VARIANTS[variant] || TOAST_VARIANTS.info;
  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={() => {
        if (onPress) onPress();
        else Toast.hide();
      }}
      style={styles.toastCard}
    >
      <View style={[styles.toastIconBadge, { backgroundColor: palette.badgeBg }]}>
        <Ionicons name={palette.icon} size={18} color={palette.iconColor} />
      </View>
      <View style={styles.toastTextWrap}>
        {!!text1 && (
          <Text style={styles.toastTitle} numberOfLines={2}>
            {text1}
          </Text>
        )}
        {!!text2 && (
          <Text style={styles.toastMessage} numberOfLines={3}>
            {text2}
          </Text>
        )}
      </View>
      <TouchableOpacity
        onPress={() => Toast.hide()}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={styles.toastCloseBtn}
      >
        <Ionicons name="close" size={16} color="#9A8F8A" />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const toastConfig = {
  success: (props) => <LuciraToast variant="success" {...props} />,
  error: (props) => <LuciraToast variant="error" {...props} />,
  info: (props) => <LuciraToast variant="info" {...props} />,
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  toastCard: {
    width: "92%",
    maxWidth: 420,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EEEEEE",
    borderRadius: 14,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 10,
    gap: 12,
    shadowColor: "#270F05",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  toastIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: "center",
    alignItems: "center",
  },
  toastTextWrap: {
    flex: 1,
  },
  toastTitle: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "600",
    color: "#270F05",
    lineHeight: 18,
  },
  toastMessage: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "400",
    color: "#6E5E59",
    lineHeight: 17,
    marginTop: 2,
  },
  toastCloseBtn: {
    padding: 2,
  },
});
export default RootLayout;
