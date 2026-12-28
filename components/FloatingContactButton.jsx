import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, Pressable, Linking, Dimensions, Platform } from "react-native";
import { MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Extrapolation,
  useDerivedValue,
  withDelay,
  Easing,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Headset } from "./LucideIcons";
import { pushPromoClick, trackContactUsClicked } from "@/lib/analytics";
import { useStickyCtaHeight, useFloatingButtonVisible } from "@/utils/stickyCtaHeight";
import { openWhatsApp, getWhatsAppPageContext, DEFAULT_WHATSAPP_MESSAGE } from "@/utils/whatsapp";

const MENU_ITEMS = [
  {
    id: 1,
    title: "Call our Specialist",
    subtitle: "Speak with our jewelry experts",
    icon: "phone-call",
    iconType: "feather",
    iconBg: "#FAF0E6",
    iconColor: "#7A4E47",
    action: "call",
  },
  {
    id: 2,
    title: "Chat on WhatsApp",
    subtitle: "Instant styling & order help",
    icon: "whatsapp",
    iconType: "mci",
    iconBg: "#E6F7ED",
    iconColor: "#059669",
    action: "whatsapp",
  },
];

export default function FloatingContactButton() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const stickyCtaHeight = useStickyCtaHeight();
  const isScrollVisible = useFloatingButtonVisible();
  const [isOpen, setIsOpen] = useState(false);
  const animation = useSharedValue(0);
  const visibilityAnim = useSharedValue(isScrollVisible ? 1 : 0);

  useEffect(() => {
    visibilityAnim.value = withTiming(isScrollVisible ? 1 : 0, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
    if (!isScrollVisible && isOpen) {
      setIsOpen(false);
      animation.value = withTiming(0, { duration: 180 });
    }
  }, [isScrollVisible]);

  // Check if current route is valid for displaying the FAB
  const isTabScreen = pathname === "/";
  const isProductRoute = pathname.startsWith("/product");
  const isAllowedRoute =
    isTabScreen ||
    pathname.startsWith("/category") ||
    isProductRoute ||
    pathname.startsWith("/search");

  // Position comfortably above the bottom tab bar, or above the PDP sticky ATC bar
  const tabBarBottomOffset =
    (insets?.bottom || 0) > 0
      ? insets.bottom + (Platform.OS === "ios" ? 2 : 8)
      : 12;
  const defaultBottom = tabBarBottomOffset + 84;
  const bottomPosition =
    isProductRoute && stickyCtaHeight > 0 ? stickyCtaHeight + 14 : defaultBottom;

  const animatedBottom = useSharedValue(bottomPosition);

  useEffect(() => {
    animatedBottom.value = withTiming(bottomPosition, {
      duration: 200,
      easing: Easing.out(Easing.cubic),
    });
  }, [animatedBottom, bottomPosition]);

  // Close the menu automatically when navigating to a new route
  useEffect(() => {
    if (isOpen) {
      toggleMenu();
    }
  }, [pathname]);

  const toggleMenu = () => {
    const toValue = isOpen ? 0 : 1;
    animation.value = withTiming(toValue, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
    });
    setIsOpen(!isOpen);
  };

  const handlePressItem = async (item) => {
    pushPromoClick({
      creative_name: item.action === "whatsapp" ? "Floating Contact WhatsApp" : "Floating Contact Call",
      promo_id: `floating_${item.action}`,
      promo_name: item.title,
      location_id: pathname || "global",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    trackContactUsClicked(item.action === "whatsapp" ? "WhatsApp" : "Call");
    if (item.action === "whatsapp") {
      const ctx = getWhatsAppPageContext();
      let message = DEFAULT_WHATSAPP_MESSAGE;

      if (pathname === "/") {
        message = "Hi! Can you tell me more about Lucira Jewelry's collection and designs?";
      } else if (pathname.startsWith("/category")) {
        const slugTitle = pathname.split("/")[2]
          ? decodeURIComponent(pathname.split("/")[2]).replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
          : "";
        const collectionTitle = ctx?.type === "collection" && ctx?.title ? ctx.title : slugTitle;
        if (collectionTitle) {
          message = `Hi, I want to get more information about this collection: ${collectionTitle}`;
        }
      } else if (pathname.startsWith("/product")) {
        if (ctx?.type === "product" && ctx?.title) {
          message = `Hi, I'd like more details on the: ${ctx.title}${ctx.url ? ` ${ctx.url}` : ""}`;
        }
      }

      await openWhatsApp(message);
    } else if (item.action === "call") {
      Linking.openURL("tel:+919004436052").catch((err) => console.log("Call error:", err));
    }
    toggleMenu();
  };

  // Overlay backdrop style - smooth opacity without spring oscillation or flickering
  const backdropStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(animation.value, [0, 1], [0, 1], Extrapolation.CLAMP),
    };
  });

  // Cross-fading main icon styles (smoothly rotates and dissolves, no popping)
  const headsetIconStyle = useAnimatedStyle(() => {
    const opacity = interpolate(animation.value, [0, 0.4], [1, 0], Extrapolation.CLAMP);
    const rotate = interpolate(animation.value, [0, 1], [0, -90], Extrapolation.CLAMP);
    const scale = interpolate(animation.value, [0, 0.5], [1, 0.6], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ rotate: `${rotate}deg` }, { scale }],
    };
  });

  const closeIconStyle = useAnimatedStyle(() => {
    const opacity = interpolate(animation.value, [0.35, 1], [0, 1], Extrapolation.CLAMP);
    const rotate = interpolate(animation.value, [0, 1], [90, 0], Extrapolation.CLAMP);
    const scale = interpolate(animation.value, [0.35, 1], [0.6, 1], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ rotate: `${rotate}deg` }, { scale }],
    };
  });

  const containerAnimatedStyle = useAnimatedStyle(() => {
    return {
      bottom: animatedBottom.value,
      opacity: visibilityAnim.value,
      transform: [
        { scale: interpolate(visibilityAnim.value, [0, 1], [0.85, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  if (!isAllowedRoute) {
    return null;
  }

  return (
    <>
      {/* FULL SCREEN BACKDROP */}
      <Animated.View
        pointerEvents={isOpen && isScrollVisible ? "auto" : "none"}
        style={[
          StyleSheet.absoluteFill,
          styles.backdrop,
          backdropStyle,
          { zIndex: 44, elevation: 4 },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={toggleMenu} />
      </Animated.View>

      {/* FAB CONTAINER */}
      <Animated.View
        style={[styles.container, containerAnimatedStyle]}
        pointerEvents={isScrollVisible ? "box-none" : "none"}
      >
        {/* EXPANDABLE MENU ITEMS */}
        <View style={styles.menuContainer} pointerEvents={isOpen ? "box-none" : "none"}>
          {MENU_ITEMS.map((item, index) => (
            <MenuItem
              key={item.id}
              item={item}
              index={index}
              isOpen={isOpen}
              handlePressItem={handlePressItem}
              totalItems={MENU_ITEMS.length}
            />
          ))}
        </View>

        {/* MAIN BUTTON */}
        <Pressable
          onPress={toggleMenu}
          style={({ pressed }) => [
            styles.mainButtonWrapper,
            pressed && { transform: [{ scale: 0.95 }], opacity: 0.92 },
          ]}
        >
          <View
            style={[
              styles.mainButtonInner,
              { backgroundColor: isOpen ? "#9E5862" : "#b76f79" },
            ]}
          >
            <Animated.View style={[styles.mainIconAbsolute, headsetIconStyle]}>
              <Headset size={24} color="#FFFFFF" strokeWidth={2.2} />
            </Animated.View>
            <Animated.View style={[styles.mainIconAbsolute, closeIconStyle]}>
              <Feather name="x" size={24} color="#FFFFFF" />
            </Animated.View>
          </View>
        </Pressable>
      </Animated.View>
    </>
  );
}

const MenuItem = ({ item, index, isOpen, handlePressItem, totalItems }) => {
  const animatedValue = useDerivedValue(() => {
    const delay = isOpen ? (totalItems - 1 - index) * 35 : index * 25;

    if (isOpen) {
      return withDelay(
        delay,
        withTiming(1, {
          duration: 220,
          easing: Easing.out(Easing.cubic),
        })
      );
    } else {
      return withDelay(
        delay,
        withTiming(0, {
          duration: 180,
          easing: Easing.in(Easing.cubic),
        })
      );
    }
  }, [isOpen, totalItems, index]);

  const animatedStyle = useAnimatedStyle(() => {
    const translateY = interpolate(
      animatedValue.value,
      [0, 1],
      [14, 0],
      Extrapolation.CLAMP
    );
    const opacity = interpolate(
      animatedValue.value,
      [0, 1],
      [0, 1],
      Extrapolation.CLAMP
    );
    const scale = interpolate(
      animatedValue.value,
      [0, 1],
      [0.96, 1],
      Extrapolation.CLAMP
    );

    return {
      opacity,
      transform: [{ translateY }, { scale }],
    };
  });

  return (
    <Animated.View style={[styles.menuItemWrapper, animatedStyle]}>
      <Pressable
        style={({ pressed }) => [
          styles.menuCard,
          pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
        ]}
        onPress={() => handlePressItem(item)}
      >
        <View style={[styles.menuIconCircle, { backgroundColor: item.iconBg }]}>
          {item.iconType === "mci" ? (
            <MaterialCommunityIcons name={item.icon} size={20} color={item.iconColor} />
          ) : (
            <Feather name={item.icon} size={18} color={item.iconColor} />
          )}
        </View>

        <View style={styles.menuTextWrap}>
          <Text style={styles.menuTitle}>{item.title}</Text>
          <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
        </View>

        <Feather name="chevron-right" size={16} color="#D9BC90" style={styles.menuChevron} />
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: "rgba(39, 15, 5, 0.45)",
  },
  container: {
    position: "absolute",
    right: 14,
    alignItems: "flex-end",
    justifyContent: "flex-end",
    zIndex: 45,
    elevation: 6,
  },
  menuContainer: {
    alignItems: "flex-end",
    paddingBottom: 14,
  },
  menuItemWrapper: {
    marginBottom: 10,
  },
  menuCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(217, 188, 144, 0.45)",
    shadowColor: "#270F05",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    minWidth: 260,
  },
  menuIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  menuTextWrap: {
    flex: 1,
  },
  menuTitle: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "600",
    color: "#270F05",
    letterSpacing: -0.1,
  },
  menuSubtitle: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "400",
    color: "#7A625E",
    marginTop: 2,
  },
  menuChevron: {
    marginLeft: 8,
  },
  mainButtonWrapper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#b76f79",
    shadowColor: "#b76f79",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
    overflow: "hidden",
  },
  mainButtonInner: {
    width: "100%",
    height: "100%",
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  mainIconAbsolute: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
});
