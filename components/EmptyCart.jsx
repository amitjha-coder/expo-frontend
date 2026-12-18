import LottieView from "lottie-react-native";
import { Platform, View, StyleSheet, Text, TouchableOpacity } from "react-native";
import { useRef, useEffect } from "react";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { pushPromoClick } from "@/lib/analytics";

export default function EmptyCart() {
  const animation = useRef(null);
  const router = useRouter();

  useEffect(() => {
    animation.current?.play();
  }, []);

  const handleStartShopping = () => {
    pushPromoClick({
      creative_name: "Empty Cart Start Shopping",
      promo_id: "empty_cart_start_shopping",
      promo_name: "Start Shopping CTA",
      location_id: "cart",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.replace("/category");
  };

  const handleViewWishlist = () => {
    pushPromoClick({
      creative_name: "Empty Cart View Wishlist",
      promo_id: "empty_cart_view_wishlist",
      promo_name: "View Wishlist CTA",
      location_id: "cart",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    router.push("/wishlist");
  };

  return (
    <View style={styles.container}>
      <View style={styles.contentWrap}>
        {/* Bespoke Lucira Faceted Diamond Lottie */}
        <View style={styles.animationWrap}>
          <LottieView
            ref={animation}
            source={require("../assets/lottie/empty-luxury.json")}
            autoPlay
            loop
            style={styles.animation}
          />
        </View>

        {/* Editorial Copy */}
        <View style={styles.textWrapper}>
          <Text style={styles.title}>Your Shopping Bag is Empty</Text>
          <Text style={styles.subtitle}>
            Discover IGI-certified lab-grown diamond jewelry crafted for everyday brilliance.
          </Text>
        </View>

        {/* Primary & Secondary CTAs */}
        <View style={styles.ctaGroup}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleStartShopping}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Text style={styles.primaryBtnText}>Explore Jewelry</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={handleViewWishlist}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <Ionicons name="heart-outline" size={16} color="#594340" />
            <Text style={styles.secondaryBtnText}>View Wishlist</Text>
          </TouchableOpacity>
        </View>

        {/* Brand Assurance Footer */}
        <View style={styles.trustRow}>
          <Text style={styles.trustText}>IGI Certified</Text>
          <Text style={styles.trustDot}>·</Text>
          <Text style={styles.trustText}>BIS Hallmarked</Text>
          <Text style={styles.trustDot}>·</Text>
          <Text style={styles.trustText}>15-Day Returns</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FAF6F3",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  contentWrap: {
    width: "100%",
    maxWidth: 340,
    alignItems: "center",
  },
  animationWrap: {
    width: 210,
    height: 210,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  animation: {
    width: 210,
    height: 210,
  },
  textWrapper: {
    alignItems: "center",
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  title: {
    fontFamily: "Figtree",
    fontWeight: "600",
    fontSize: Platform.OS === "ios" ? 22 : 20,
    lineHeight: Platform.OS === "ios" ? 28 : 26,
    color: "#270F05",
    textAlign: "center",
    letterSpacing: -0.2,
  },
  subtitle: {
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 14 : 13,
    lineHeight: Platform.OS === "ios" ? 20 : 19,
    color: "#6E5E59",
    marginTop: 8,
    textAlign: "center",
  },
  ctaGroup: {
    width: "100%",
    maxWidth: 270,
    gap: 10,
  },
  primaryBtn: {
    width: "100%",
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: "#594340",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  primaryBtnText: {
    ...CART_TYPE.buttonCaps,
    letterSpacing: 0.7,
  },
  secondaryBtn: {
    width: "100%",
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5DDD9",
    backgroundColor: "#FAF7F5",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 20,
  },
  secondaryBtnText: {
    fontFamily: "Figtree",
    fontSize: Platform.OS === "ios" ? 13 : 12.5,
    fontWeight: "600",
    color: CART_INK.brand,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    includeFontPadding: false,
  },
  trustRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 28,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: "#F2ECE8",
    width: "100%",
  },
  trustText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "500",
    color: "#8A7E78",
  },
  trustDot: {
    fontSize: 12,
    color: "#C4B8B4",
  },
});
