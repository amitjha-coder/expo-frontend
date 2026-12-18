import { useCallback } from "react";
import { Platform, StatusBar as RNStatusBar } from "react-native";
import { useFocusEffect } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";

/**
 * Keeps the iOS/Android status bar foreground icons (`light` white text on dark
 * backgrounds, `dark` black text on light backgrounds) in sync whenever a
 * screen gains focus or updates its dynamic header appearance.
 */
export function useFocusStatusBar(style = "dark", animated = false) {
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === "web") return undefined;

      const barStyle = style === "light" ? "light-content" : "dark-content";

      const apply = () => {
        setStatusBarStyle(style, animated);
        if (Platform.OS === "ios") {
          // app.json sets UIViewControllerBasedStatusBarAppearance to false, so the global
          // StatusBar API is what changes the time/battery colour on iOS. Native-stack
          // `statusBarStyle` options would only log a red error there and be ignored.
          RNStatusBar.setBarStyle(barStyle, animated);
        }
      };

      apply();
      // Re-apply after initial iOS transition frame so swipe-back / tab focus never retains a stale bar style
      const rafId = requestAnimationFrame(apply);
      return () => cancelAnimationFrame(rafId);
    }, [style, animated])
  );
}
