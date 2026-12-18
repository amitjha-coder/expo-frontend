import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { router } from "expo-router";

const fs = (n) => (Platform.OS === "ios" ? n + 2 : n);

export default function CheckoutHeader({
  title = "My Cart",
  badgeText,
  badgePosition = "left",
  badgeStyle,
  badgeTextStyle,
  rightElement,
  onBackPress,
}) {
  const isBadgeRight = badgePosition === "right";

  return (
    <View style={styles.headerBar}>
      <View style={styles.left}>
        <TouchableOpacity
          onPress={onBackPress || (() => router.back())}
          style={styles.backBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          activeOpacity={0.7}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color="#270F05" />
        </TouchableOpacity>

        <Text style={styles.titleText}>{title}</Text>

        {!isBadgeRight && !!badgeText && (
          <View style={[styles.badge, badgeStyle]}>
            <Text style={[styles.badgeText, badgeTextStyle]}>{badgeText}</Text>
          </View>
        )}
      </View>

      <View style={styles.right}>
        {isBadgeRight && !!badgeText ? (
          <View style={[styles.badgeRight, badgeStyle]}>
            <Text style={[styles.badgeRightText, badgeTextStyle]}>{badgeText}</Text>
          </View>
        ) : (
          rightElement
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? 10 : 8,
    paddingBottom: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EFE5DE",
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  backBtn: {
    paddingRight: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  titleText: {
    ...CART_TYPE.pageTitle,
  },
  badge: {
    backgroundColor: "#F5F2F0",
    paddingHorizontal: 9,
    paddingVertical: 2.5,
    borderRadius: 999,
    justifyContent: "center",
    alignItems: "center",
  },
  badgeText: {
    ...CART_TYPE.badge,
    color: CART_INK.brand,
  },
  badgeRight: {
    backgroundColor: "#F5F2F0",
    paddingHorizontal: 12,
    paddingVertical: 4.5,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  badgeRightText: {
    ...CART_TYPE.badge,
    fontSize: fs(12),
    lineHeight: fs(16),
    color: CART_INK.brand,
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
});
