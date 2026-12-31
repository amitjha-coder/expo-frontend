import React, { useRef, useState, useEffect } from "react";
import { Tabs, router } from "expo-router";
import { useSelector } from "react-redux";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Platform,
  Animated,
  Easing,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Circle, Rect } from "react-native-svg";
import { LoginBottomSheet } from "@/components/LoginBottomSheet";
import LuciraBrandLogo from "@/components/LuciraBrandLogo";
import { trackBottomNavClicked } from "@/lib/analytics";

const ACTIVE_COLOR = "#5A413F";
const INACTIVE_COLOR = "#1E1918";
const INACTIVE_LABEL_COLOR = "#3A312F";
const DIAMOND_COLOR = "#5A413F";
const BORDER_COLOR = "rgba(90, 65, 63, 0.12)";

const ICON_SIZE = Platform.OS === "ios" ? 22 : 21;

function CategoriesTabIcon({ color, isFocused }) {
  const sw = isFocused ? 1.65 : 1.45;
  return (
    <Svg width={ICON_SIZE} height={ICON_SIZE} viewBox="0 0 24 24" fill="none">
      {/* Top-left square */}
      <Rect
        x={3.6}
        y={5.6}
        width={7.4}
        height={7.4}
        rx={1.5}
        stroke={color}
        strokeWidth={sw}
      />
      {/* Bottom-left square */}
      <Rect
        x={3.6}
        y={13}
        width={7.4}
        height={7.4}
        rx={1.5}
        stroke={color}
        strokeWidth={sw}
      />
      {/* Bottom-right square */}
      <Rect
        x={11}
        y={13}
        width={7.4}
        height={7.4}
        rx={1.5}
        stroke={color}
        strokeWidth={sw}
      />
      {/* Floating top-right square */}
      <Rect
        x={13.5}
        y={3.2}
        width={6.8}
        height={6.8}
        rx={1.4}
        stroke={color}
        strokeWidth={sw}
      />
    </Svg>
  );
}

function PlanTabIcon({ color, isFocused }) {
  return (
    <Text
      style={[
        styles.planBadgeText,
        {
          color,
          fontWeight: isFocused ? "600" : "500",
        },
      ]}
      numberOfLines={1}
      allowFontScaling={false}
      textBreakStrategy="simple"
    >
      9+1
    </Text>
  );
}

function StoresTabIcon({ color, isFocused }) {
  const sw = isFocused ? 1.65 : 1.45;
  return (
    <Svg width={ICON_SIZE} height={ICON_SIZE} viewBox="0 0 24 24" fill="none">
      {/* Boutique roof top */}
      <Path
        d="M4.6 9.3L6.3 4.6H17.7L19.4 9.3"
        stroke={color}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Three-arch scalloped awning */}
      <Path
        d="M4.6 9.3C4.6 10.8 5.65 11.8 7.05 11.8C8.45 11.8 9.5 10.8 9.5 9.3C9.5 10.8 10.6 11.8 12 11.8C13.4 11.8 14.5 10.8 14.5 9.3C14.5 10.8 15.55 11.8 16.95 11.8C18.35 11.8 19.4 10.8 19.4 9.3"
        stroke={color}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Storefront walls */}
      <Path
        d="M5.8 11.5V18.4C5.8 19.2837 6.51634 20 7.4 20H16.6C17.4837 20 18.2 19.2837 18.2 18.4V11.5"
        stroke={color}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Center boutique doorway */}
      <Path
        d="M10 20V15.2C10 14.6477 10.4477 14.2 11 14.2H13C13.5523 14.2 14 14.6477 14 15.2V20"
        stroke={color}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ProfileTabIcon({ color, isFocused }) {
  const sw = isFocused ? 1.65 : 1.45;
  return (
    <Svg width={ICON_SIZE} height={ICON_SIZE} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={8.8} stroke={color} strokeWidth={sw} />
      <Circle cx={12} cy={9.7} r={2.9} stroke={color} strokeWidth={sw} />
      <Path
        d="M6.8 18.5C7.85 16.2 9.75 15 12 15C14.25 15 16.15 16.2 17.2 18.5"
        stroke={color}
        strokeWidth={sw}
        strokeLinecap="round"
      />
    </Svg>
  );
}

const INDICATOR_WIDTH = 56;
const INDICATOR_HEIGHT = 32;
const useNativeDriver = Platform.OS !== "web";

function AnimatedDiamondIndicator({ activeIndex, tabBarWidth, paddingHorizontal = 10 }) {
  const tabWidth = tabBarWidth / TAB_ITEMS.length;
  const getTargetX = (idx) => {
    return paddingHorizontal + (idx + 0.5) * tabWidth - INDICATOR_WIDTH / 2;
  };

  const currentX = useRef(new Animated.Value(getTargetX(activeIndex))).current;
  const prevIndexRef = useRef(activeIndex);
  const isFirstMount = useRef(true);

  useEffect(() => {
    const targetX = getTargetX(activeIndex);

    if (isFirstMount.current) {
      isFirstMount.current = false;
      currentX.setValue(targetX);
      prevIndexRef.current = activeIndex;
      return;
    }

    prevIndexRef.current = activeIndex;
    currentX.stopAnimation();

    // Silky-smooth horizontal spring glide matching Figma Smart Animate
    Animated.spring(currentX, {
      toValue: targetX,
      damping: 22,
      stiffness: 180,
      mass: 0.85,
      useNativeDriver,
    }).start();
  }, [activeIndex, tabBarWidth, paddingHorizontal]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.animatedDiamondContainer,
        {
          transform: [{ translateX: currentX }],
        },
      ]}
    >
      <Svg width={INDICATOR_WIDTH} height={INDICATOR_HEIGHT} viewBox="0 0 68 38" fill="none">
        {/* White cusp peak synced in parallel with the upper concave arcs of the diamond, closed cleanly at the baseline */}
        <Path
          d="M 10 19 C 24 19 31.5 11.5 34 0 C 36.5 11.5 44 19 58 19 L 58 19.5 L 10 19.5 Z"
          fill="#FFFFFF"
        />
        {/* 4-pointed concave diamond whose horizontal tips align at y=19 (bar top edge) */}
        <Path
          d="M 34 4.5 C 35.8 12.2 40.8 17.2 48.5 19 C 40.8 20.8 35.8 25.8 34 33.5 C 32.2 25.8 27.2 20.8 19.5 19 C 27.2 17.2 32.2 12.2 34 4.5 Z"
          fill={DIAMOND_COLOR}
        />
      </Svg>
    </Animated.View>
  );
}

const TAB_ITEMS = [
  { name: "index", label: "Home" },
  { name: "category", label: "Categories" },
  { name: "schemes", label: "Plan" },
  { name: "store", label: "Stores" },
  { name: "profile", label: "Profile" },
];

function CustomBottomTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  navigation,
  insets,
  user,
  loginSheetRef,
  bottomInset,
}) {
  const safeAreaInsets = useSafeAreaInsets();
  const isIOS = Platform.OS === "ios";
  const activeRoute = state.routes[state.index];
  const activeRouteName = activeRoute?.name;
  // Every tab uses the same floating, rounded bar as Home (it used to dock flush to the
  // bottom edge on Categories, Stores and Profile).
  const edgeMargin = 16;
  const verticalPadding = 13;
  const horizontalPadding = isIOS ? 12 : 10;
  const effectiveBottomInset = Math.max(bottomInset || 0, insets?.bottom || 0, safeAreaInsets?.bottom || 0);
  const bottomOffset =
    effectiveBottomInset > 0
      ? effectiveBottomInset + (isIOS ? 2 : 8)
      : 12;
  const bottomPadding = verticalPadding;

  const [tabBarWidth, setTabBarWidth] = useState(() => {
    return Dimensions.get("window").width - (edgeMargin * 2 + horizontalPadding * 2);
  });

  const currentDescriptor = descriptors?.[activeRoute?.key];
  const tabBarStyle = currentDescriptor?.options?.tabBarStyle;

  // Hide bottom tab bar on scheme screen as requested by user
  if (activeRouteName === "schemes" || tabBarStyle?.display === "none") {
    return null;
  }

  const activeIndex = TAB_ITEMS.findIndex((item) => item.name === activeRouteName);
  const safeActiveIndex = activeIndex >= 0 ? activeIndex : 0;

  return (
    <View
      style={[
        styles.tabBarWrapper,
        {
          left: edgeMargin,
          right: edgeMargin,
          bottom: bottomOffset,
          borderRadius: 22,
          paddingTop: verticalPadding,
          paddingBottom: bottomPadding,
          paddingHorizontal: horizontalPadding,
        },
      ]}
    >
      <AnimatedDiamondIndicator
        activeIndex={safeActiveIndex}
        tabBarWidth={tabBarWidth}
        paddingHorizontal={horizontalPadding}
      />

      <View
        style={styles.tabRow}
        onLayout={(e) => {
          const width = e.nativeEvent.layout.width;
          if (width > 0 && Math.abs(width - tabBarWidth) > 1) {
            setTabBarWidth(width);
          }
        }}
      >
        {TAB_ITEMS.map((item) => {
          const isFocused = activeRouteName === item.name;
          const iconColor = isFocused ? ACTIVE_COLOR : INACTIVE_COLOR;
          const labelColor = isFocused ? ACTIVE_COLOR : INACTIVE_LABEL_COLOR;

          const handlePress = () => {
            const optionLabel =
              item.name === "index"
                ? "Home"
                : item.name === "category"
                  ? "Categories"
                  : item.name === "profile"
                    ? "Account"
                    : item.label || item.name;
            trackBottomNavClicked(optionLabel);

            if (item.name === "profile" && !user) {
              loginSheetRef.current?.open();
              return;
            }

            const route = state.routes.find((r) => r.name === item.name);
            if (route) {
              const event = emitter?.emit
                ? emitter.emit({
                    type: "tabPress",
                    target: route.key,
                    canPreventDefault: true,
                  })
                : navigation?.emit?.({
                    type: "tabPress",
                    target: route.key,
                    canPreventDefault: true,
                  });

              if (!isFocused && !event?.defaultPrevented) {
                if (typeof navigateToTab === "function") {
                  navigateToTab(route.key);
                } else if (navigation?.navigate) {
                  navigation.navigate(item.name);
                } else if (descriptors?.[route.key]?.navigation?.navigate) {
                  descriptors[route.key].navigation.navigate(item.name);
                } else {
                  router.navigate(item.name === "index" ? "/" : `/${item.name}`);
                }
              }
            } else {
              router.navigate(item.name === "index" ? "/" : `/${item.name}`);
            }
          };

          return (
            <Pressable
              key={item.name}
              onPress={handlePress}
              style={({ pressed }) => [
                styles.tabItem,
                pressed && styles.tabItemPressed,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
            >
              <View style={styles.iconSlot}>
                {item.name === "index" && (
                  <LuciraBrandLogo
                    width={Platform.OS === "ios" ? 14 : 13}
                    height={Platform.OS === "ios" ? 24.5 : 23.5}
                    color={iconColor}
                    frameStrokeWidth={isFocused ? 20 : 16}
                  />
                )}
                {item.name === "category" && (
                  <CategoriesTabIcon color={iconColor} isFocused={isFocused} />
                )}
                {item.name === "schemes" && (
                  <PlanTabIcon color={iconColor} isFocused={isFocused} />
                )}
                {item.name === "store" && (
                  <StoresTabIcon color={iconColor} isFocused={isFocused} />
                )}
                {item.name === "profile" && (
                  <ProfileTabIcon color={iconColor} isFocused={isFocused} />
                )}
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: labelColor,
                    fontWeight: isFocused ? "500" : "400",
                  },
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const loginSheetRef = useRef(null);
  const insets = useSafeAreaInsets();
  const user = useSelector((s) => s.auth?.user);

  return (
    <>
      <Tabs
        backBehavior="history"
        screenOptions={{
          headerShown: false,
        }}
        tabBar={(props) => (
          <CustomBottomTabBar
            {...props}
            user={user}
            loginSheetRef={loginSheetRef}
            bottomInset={insets.bottom}
          />
        )}
      >
        <Tabs.Screen name="index" options={{ title: "Home" }} />
        <Tabs.Screen name="category" options={{ title: "Categories" }} />
        <Tabs.Screen
          name="schemes"
          options={{
            title: "Plan",
            tabBarStyle: { display: "none" },
          }}
        />
        <Tabs.Screen name="store" options={{ title: "Stores" }} />
        <Tabs.Screen name="profile" options={{ title: "Profile" }} />
      </Tabs>

      <LoginBottomSheet ref={loginSheetRef} onSuccess={() => router.push("/profile")} />
    </>
  );
}

const styles = StyleSheet.create({
  tabBarWrapper: {
    position: "absolute",
    bottom: 12,
    left: 16,
    right: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    paddingTop: 14,
    paddingHorizontal: 10,
    ...Platform.select({
      ios: {
        shadowColor: "#270F05",
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.08,
        shadowRadius: 14,
      },
      android: {
        elevation: 14,
      },
      web: {
        boxShadow: "0 -4px 16px rgba(39, 15, 5, 0.08)",
      },
    }),
  },
  animatedDiamondContainer: {
    position: "absolute",
    top: -16,
    left: 0,
    width: INDICATOR_WIDTH,
    height: INDICATOR_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  tabRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 2,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2,
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
  },
  tabItemPressed: {
    opacity: 0.72,
  },
  iconSlot: {
    height: Platform.OS === "ios" ? 25 : 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  planBadgeText: {
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 17.5 : 16.5,
    lineHeight: Platform.OS === "ios" ? 21 : 20,
    letterSpacing: -0.2,
    minWidth: 42,
    textAlign: "center",
    includeFontPadding: false,
  },
  tabLabel: {
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 12 : 11.5,
    lineHeight: Platform.OS === "ios" ? 14 : 13,
    letterSpacing: 0.1,
    width: "100%",
    paddingHorizontal: 2,
    textAlign: "center",
    includeFontPadding: false,
  },
});
