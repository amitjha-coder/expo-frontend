import { View, StyleSheet } from "react-native";
// expo-router bundles its own react-navigation, so the theme must come from it too
import { Stack, ThemeProvider, DefaultTheme } from "expo-router";

import AuthVideoBackground from "@/components/auth/AuthVideoBackground";

// The stack paints each screen's wrapper with the theme background, so this
// nested stack gets a transparent one to let the shared video show through.
const TRANSPARENT_THEME = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: "transparent" },
};

// One video behind login, OTP and register: the screens are transparent and
// cross-fade over it, so the video keeps playing as the user moves between them.
export default function AuthLayout() {
  return (
    <View style={styles.root}>
      <AuthVideoBackground />
      <ThemeProvider value={TRANSPARENT_THEME}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "fade",
            contentStyle: { backgroundColor: "transparent" },
          }}
        />
      </ThemeProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#1C1412",
  },
});
