import { Ionicons } from "@expo/vector-icons";
import React, { useState, useEffect } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator
} from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { COLORS, SIZES } from "@/constants/colors";
import { fetchCoupons } from "@/lib/api";
import Shimmer from "@/components/Shimmer";
import { pushPromoClick, trackBannerClicked } from "@/lib/analytics";
import { Dimensions, Platform } from "react-native";
const { width } = Dimensions.get("window");

/* CARD SIZE CONFIG */
const CARD_WIDTH = 300;
const CARD_GAP = 16;
const SNAP_INTERVAL = CARD_WIDTH + CARD_GAP;

/* ===========================
   OFFER CARD COMPONENT
=========================== */
const OfferBanner = ({
  title,
  discount,
  note,
  onPress,
  brand = "LUCIRA",
  stripText = "OFFERS",
  bgColor = "#FF6A63",
}) => {
  return (
    <TouchableOpacity
      style={styles.offerWrapper}
      onPress={onPress}
      activeOpacity={0.9}
    >
      {/* LEFT STRIP */}
      <View style={styles.leftStripWrapper}>
        <Image
          source={require("@/assets/images/offer-strip-bg.png")}
          style={styles.stripBg}
          contentFit="fill"
        />

        <View style={styles.leftStrip}>
          <Text style={styles.brandText}>{brand}</Text>
          <Text style={styles.offerText}>{stripText}</Text>
        </View>
      </View>

      {/* MAIN CARD */}
      <View style={[styles.card, { backgroundColor: bgColor }]}>
        <View style={styles.content}>
          <Text style={styles.smallTitle} numberOfLines={1}>
            {title}
          </Text>

          <Text style={styles.bigTitle}>{discount}</Text>

          <Text style={styles.note} numberOfLines={2}>
            {note}
          </Text>
        </View>

        <View style={styles.arrowCircle}>
          <Ionicons name="chevron-forward" size={22} color={bgColor} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

/* ===========================
   MAIN OFFERS SECTION
=========================== */
export default function OffersSection() {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fallback colors for dynamic items
  const CARD_COLORS = ["#FF6A63", "#F48FB1", "#BA68C8", "#4DB6AC", "#FFB74D"];

  useEffect(() => {
    const loadOffers = async () => {
      try {
        const data = await fetchCoupons();
        if (Array.isArray(data)) {
          setOffers(data);
        }
      } catch (error) {
        console.error("Failed to fetch offers:", error);
      } finally {
        setLoading(false);
      }
    };
    loadOffers();
  }, []);

  if (loading) {
    return (
      <View style={[styles.container, { minHeight: 150 }]}>
        <Shimmer width={width - 32} height={150} radius={8} />
      </View>
    );
  }

  if (offers.length === 0) return null;

  return (
    <View style={styles.container}>
      {/* SECTION HEADER */}
      <View style={styles.categorySection}>
        <Text style={styles.sectionTitle}>Shop by Offer</Text>
        <Text style={styles.sectionSubTitle}>
          Special Offers for You
        </Text>
      </View>

      {/* HORIZONTAL SNAP LIST */}
      <FlatList
        data={offers}
        horizontal
        keyExtractor={(item, index) => item._id || item.code || String(index)}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        renderItem={({ item, index }) => (
          <OfferBanner
            title={item.code}
            discount={item.title}
            note={item.condition}
            bgColor={CARD_COLORS[index % CARD_COLORS.length]}
            onPress={() => {
              pushPromoClick({
                creative_name: "Shop by Offer Banner",
                promo_id: String(item.code || item._id || ""),
                promo_name: item.title || item.code || "Offer Banner",
                promo_position: `Position ${index + 1}`,
                location_id: "homepage",
                source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
              });
              trackBannerClicked({
                bannerName: item.title || item.code || "Offer Banner",
                bannerCta: item.cta || "Shop Now",
                bannerId: String(item.code || item._id || `offer_${index + 1}`),
              });
              router.push('/category/jewelry');
            }}
          />
        )}

        /* 🔥 SNAP CONFIG */
        pagingEnabled
        snapToInterval={SNAP_INTERVAL}
        snapToAlignment="start"
        decelerationRate="fast"
      />
    </View>
  );
}

/* ===========================
   STYLES
=========================== */
const styles = StyleSheet.create({
  container: {
    marginVertical: 32,
  },
  categorySection: {
    paddingHorizontal: 16,
    alignItems: "center",
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: SIZES.sectionTitle,
    fontWeight: SIZES.sectionWeight,
    color: COLORS.primary,
    textAlign: "center",
    textTransform: "uppercase",
  },
  sectionSubTitle: {
    fontSize: SIZES.sectionSubtitle,
    color: COLORS.gray700,
    textAlign: "center",
    marginTop: 8,
  },

  listContent: {
    paddingHorizontal: 16,
    gap: 16
  },

  /* OFFER CARD */
  offerWrapper: {
    flexDirection: "row",
    width: CARD_WIDTH,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "transparent",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },

  /* LEFT STRIP */
  leftStripWrapper: {
    width: 60,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },

  stripBg: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },

  leftStrip: {
    width: 140,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-90deg" }],
  },

  brandText: {
    fontSize: 14,
    letterSpacing: 4,
    color: "#222",
    fontWeight: "600",
  },

  offerText: {
    fontSize: 11,
    color: "#6E7191",
    fontWeight: "600",
    marginTop: 2,
  },

  /* CARD */
  card: {
    flex: 1,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
  },

  content: {
    flex: 1,
    paddingRight: 8,
  },

  smallTitle: {
    color: "#FFF",
    fontSize: 13,
    letterSpacing: 1,
    fontWeight: "600",
  },

  bigTitle: {
    color: "#FFF",
    fontSize: 22,
    fontWeight: "800",
    marginVertical: 6,
  },

  note: {
    color: "#FFECEC",
    fontSize: 11,
    lineHeight: 14,
  },

  arrowCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFF",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
});
