import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { logout } from "@/store/slices/authSlice";
import { clearCart } from "@/store/slices/cartSlice";
import { clearWishlist } from "@/store/slices/wishlistSlice";
import { store, persistor } from "@/store";
import { pushLogout } from "@/lib/analytics";
import { API_BASE_URL } from "@/lib/api";

const AUTH_STORAGE_KEYS = [
  "persist:root",
  "userId",
  "sessionId",
  "cartId",
  "cart_session_id",
  "token",
  "accessToken",
  "user",
  "checkout_shipping_address",
  "checkout_payment_result",
  "scheme_enrollment",
  "scheme_payment_success_data",
  "@user_saved_addresses",
  "@user_location_details",
  "insuranceRemoved",
  "readNotificationIds",
  "deletedNotificationIds",
  "REACT_QUERY_OFFLINE_CACHE",
  "lucira_occasions_mobile",
];

export const performFullLogout = async (dispatch, router) => {
  try {
    // The logged-in user and token live in Redux (state.auth, persisted by
    // redux-persist under "persist:root"). Nothing writes the plain "user" /
    // "accessToken" AsyncStorage keys, so they are only a fallback.
    const auth = store?.getState?.()?.auth || {};
    let storedUser = auth.user || {};
    let storedToken = String(auth.accessToken || "").trim();
    if (!auth.user || !storedToken) {
      try {
        const [rawUser, rawToken] = await Promise.all([
          AsyncStorage.getItem("user"),
          AsyncStorage.getItem("accessToken"),
        ]);
        if (!auth.user && rawUser) storedUser = JSON.parse(rawUser) || {};
        if (!storedToken && rawToken) storedToken = String(rawToken).trim();
      } catch (_e) {}
    }

    if (storedToken) {
      fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${storedToken}`,
        },
        body: JSON.stringify({ accessToken: storedToken }),
      }).catch(() => {});
    }

    await pushLogout({
      id: storedUser?.id,
      // auth.mobile is the number typed at OTP login, for users whose record has no phone.
      phone: storedUser?.phone || storedUser?.mobile || storedUser?.mobileNumber || auth.mobile,
      email: storedUser?.email,
      firstName: storedUser?.firstName || storedUser?.first_name,
      lastName: storedUser?.lastName || storedUser?.last_name,
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  } catch (e) {
    console.log("Analytics logout error:", e);
  }

  if (dispatch) {
    dispatch(logout());
    dispatch(clearCart());
    dispatch(clearWishlist());
  }

  try {
    // 1. Remove specific auth & session keys + dynamic per-customer profile cache keys from AsyncStorage
    let extraKeys = [];
    try {
      const allAsyncKeys = await AsyncStorage.getAllKeys();
      extraKeys = (allAsyncKeys || []).filter((k) =>
        String(k).startsWith("lucira_profile_data") || String(k).startsWith("lucira_occasions")
      );
    } catch (_e) {}
    await AsyncStorage.multiRemove([...new Set([...AUTH_STORAGE_KEYS, ...extraKeys])]);

    // 2. Clear browser localStorage and sessionStorage on Web
    if (Platform.OS === "web" && typeof window !== "undefined") {
      try {
        if (window.localStorage) {
          AUTH_STORAGE_KEYS.forEach((key) => {
            window.localStorage.removeItem(key);
          });

          // Also remove any dynamic keys containing auth/user/token/persist
          const allKeys = Object.keys(window.localStorage);
          allKeys.forEach((key) => {
            const lower = key.toLowerCase();
            if (
              lower.includes("token") ||
              lower.includes("user") ||
              lower.includes("cart") ||
              lower.includes("auth") ||
              lower.includes("session") ||
              lower.includes("scheme") ||
              lower.includes("persist")
            ) {
              window.localStorage.removeItem(key);
            }
          });
        }

        if (window.sessionStorage) {
          window.sessionStorage.clear();
        }
      } catch (e) {
        console.log("Web storage cleanup error:", e);
      }
    }

    // 3. Purge redux-persist storage & flush
    if (persistor) {
      if (typeof persistor.purge === "function") {
        await persistor.purge();
      }
      if (typeof persistor.flush === "function") {
        await persistor.flush();
      }
    }
  } catch (error) {
    console.log("Logout cleanup error:", error);
  } finally {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.location.replace("/login");
    } else if (router && typeof router.replace === "function") {
      router.replace("/login");
    }
  }
};
