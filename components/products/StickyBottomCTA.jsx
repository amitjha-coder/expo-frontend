import React, { useEffect, useId, useRef } from "react";
import { View, Text, Pressable, ActivityIndicator, Platform } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused } from "expo-router";
import { COLORS } from "@/constants/colors";
import { TYPOGRAPHY } from "@/constants/typography";
import { updateStickyCta, removeStickyCta } from "@/utils/stickyCtaHeight";
import { createPdpStyleSheet } from "@/utils/pdpStyles";

const StickyBottomCTA = ({
  showInfo,
  title,
  price,
  onAddToCart,
  onWhatsapp,
  productImage,
  isAddingToCart
}) => {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const instanceId = useId();
  const measuredHeightRef = useRef(0);

  useEffect(() => {
    updateStickyCta(instanceId, {
      height: measuredHeightRef.current,
      focused: isFocused,
    });
  }, [instanceId, isFocused]);

  useEffect(() => {
    return () => {
      removeStickyCta(instanceId);
    };
  }, [instanceId]);

  return (
    <View
      style={[styles.wrapper, { paddingBottom: Math.max(16, insets.bottom + 8) }]}
      onLayout={(e) => {
        const nextHeight = Math.ceil(e.nativeEvent.layout.height);
        if (nextHeight !== measuredHeightRef.current) {
          measuredHeightRef.current = nextHeight;
          updateStickyCta(instanceId, {
            height: nextHeight,
            focused: isFocused,
          });
        }
      }}
    >
      {/* PRODUCT INFO (appears on scroll) */}
      {showInfo && (
        <View style={styles.infoRow}>
          <View style={styles.imageContainer}>
            <Image
              source={productImage}
              contentFit="cover"
              style={{
                width: 40,
                height: 40,
                aspectRatio: 2,
              }} />
            <Text style={[styles.title, { flex: 1 }]} numberOfLines={1}>
              {title}
            </Text>
          </View>
          <View style={styles.priceContainer}>
            <Text style={styles.price}>₹{price}</Text>
          </View>
        </View>
      )}

      {/* CTA ROW */}
      <View style={styles.ctaRow}>
        <Pressable style={styles.whatsappBtn} onPress={onWhatsapp}>
          <Ionicons name="logo-whatsapp" size={24} color="#fff" />
        </Pressable>

        <Pressable
          style={styles.cartBtn}
          onPress={onAddToCart}
          disabled={isAddingToCart}
          accessibilityRole="button"
          accessibilityLabel="Add to cart"
          accessibilityState={{ disabled: Boolean(isAddingToCart), busy: Boolean(isAddingToCart) }}
        >
          {isAddingToCart ? (
            <View style={styles.cartLoaderWrap}>
              <ActivityIndicator size="small" color="#fff" />
            </View>
          ) : (
            <View style={styles.cartBtnContent}>
              <Ionicons name="bag-outline" size={Platform.OS === "ios" ? 22 : 18} color="#fff" />
              <Text
                numberOfLines={1}
                allowFontScaling={false}
                textBreakStrategy="simple"
                style={styles.cartText}
              >
                ADD TO CART
              </Text>
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );
};

export default React.memo(StickyBottomCTA);

const styles = createPdpStyleSheet({
  wrapper: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(39, 15, 5, 0.06)",
    paddingHorizontal: 14,
    paddingTop: 10,
    width: "100%",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 14,
    ...Platform.select({
      web: {
        boxShadow: "0 -4px 16px rgba(0, 0, 0, 0.08)",
      },
    }),
  },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
    width: "100%",
  },
  imageContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: 8,
  },
  title: {
    ...TYPOGRAPHY.body,
    ...(Platform.OS === "ios" ? { fontSize: 13.5, lineHeight: 18 } : {}),
    fontWeight: "500",
    color: COLORS.textPrimary,
    paddingRight: 8,
  },

  price: {
    ...TYPOGRAPHY.body,
    ...(Platform.OS === "ios" ? { fontSize: 13.5, lineHeight: 18 } : {}),
    fontWeight: "600",
    color: COLORS.primary,
  },

  ctaRow: {
    flexDirection: "row",
    gap: 10,
  },

  whatsappBtn: {
    width: Platform.OS === 'ios' ? 60 : 50,
    height: Platform.OS === 'ios' ? 60 : 50,
    borderRadius: 12,
    backgroundColor: COLORS.whatsapp,
    alignItems: "center",
    justifyContent: "center",
  },

  cartBtn: {
    flex: 1,
    minWidth: 0,
    height: Platform.OS === "ios" ? 60 : 50,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  cartBtnContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  cartLoaderWrap: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },

  cartText: {
    ...TYPOGRAPHY.button,
    color: COLORS.white,
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 17 : 15,
    lineHeight: Platform.OS === "ios" ? 22 : 20,
    fontWeight: "600",
    letterSpacing: 0.4,
    includeFontPadding: false,
    textAlignVertical: "center",
    flexShrink: 0,
  },
}, { skipFontKeys: ["title", "price", "cartText"] });
