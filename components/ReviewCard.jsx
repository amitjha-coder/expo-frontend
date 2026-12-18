import React from "react";
import { Platform, View, Text, StyleSheet, Pressable, Dimensions } from "react-native";
import { Image } from "expo-image";
import { Ionicons, Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { API_BASE_URL } from "@/lib/api";
import { pushPromoClick } from "@/lib/analytics";
import Carousel from "react-native-reanimated-carousel";
import Animated, { useAnimatedStyle, interpolate } from "react-native-reanimated";

const { width } = Dimensions.get("window");
const CARD_INNER_WIDTH = Math.min(width, 480) - 68;

const CustomItem = ({ item, animationValue }) => {
  const maskStyle = useAnimatedStyle(() => {
    let opacity = 0;
    if (animationValue && animationValue.value !== undefined) {
      opacity = interpolate(animationValue.value, [-1, 0, 1], [0.8, 0, 0.8]);
    }
    return { opacity };
  });

  return (
    <View style={{ flex: 1, borderRadius: 14, overflow: "hidden", justifyContent: "center", alignItems: "center" }}>
      <View style={{ width: "100%", height: "100%", position: "absolute" }}>
        <Image source={{ uri: String(item) }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      </View>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(255,255,255,0.7)" }, maskStyle]}
        pointerEvents="none"
      />
    </View>
  );
};

export default function ReviewCard({ item, onPress }) {
  const name = (item?.personName || item?.name || "Verified Buyer").trim();
  const rating = parseFloat(item?.rating) || 5.0;
  const text = item?.reviewText || item?.review || item?.description || "";
  const isVerified = item?.verified !== false;

  const getInitial = (str) => (str ? str.charAt(0).toUpperCase() : "A");

  const formatDate = (dateString) => {
    if (!dateString) return "";
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch (_e) {
      return "";
    }
  };

  const getReviewImages = (review) => {
    if (!review) return [];
    let urls = [];
    if (Array.isArray(review.images) && review.images.length > 0) {
      urls = review.images;
    } else if (Array.isArray(review.uploads) && review.uploads.length > 0) {
      urls = review.uploads
        .map((u) => (typeof u === "string" ? u : u.link || u.url))
        .filter(Boolean);
    } else if (review.personImage) {
      urls = [review.personImage];
    }

    return urls
      .map((u) => {
        let finalUrl = u;
        if (typeof finalUrl !== "string") {
          if (finalUrl && (finalUrl.url || finalUrl.src || finalUrl.link)) {
            finalUrl = finalUrl.url || finalUrl.src || finalUrl.link;
          } else {
            finalUrl = String(finalUrl);
          }
        }
        if (typeof finalUrl === "string") {
          if (finalUrl.startsWith("//")) finalUrl = `https:${finalUrl}`;
          else if (finalUrl.startsWith("/")) finalUrl = `${API_BASE_URL}${finalUrl}`;
          if (finalUrl.match(/^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):\d+/)) {
            try {
              const parsed = new URL(finalUrl);
              finalUrl = `${API_BASE_URL}${parsed.pathname}`;
            } catch (_e) {}
          }
          return finalUrl.replace(/ /g, "%20");
        }
        return null;
      })
      .filter(Boolean);
  };

  const images = getReviewImages(item);
  const formattedDate = formatDate(item?.date || item?.postedAt);

  return (
    <Pressable style={styles.card} onPress={() => onPress && onPress(item)}>
      {/* Header row */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitial(name)}</Text>
        </View>
        <View style={styles.headerInfo}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.metaSubRow}>
            {isVerified && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={11} color="#15803D" />
                <Text style={styles.verifiedText}>Verified</Text>
              </View>
            )}
            {formattedDate ? <Text style={styles.dateText}>{formattedDate}</Text> : null}
          </View>
        </View>
      </View>

      {/* Stars row */}
      <View style={styles.ratingRow}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Ionicons
            key={i}
            name={i <= Math.round(rating) ? "star" : "star-outline"}
            size={13}
            color={i <= Math.round(rating) ? "#D49A2A" : "#D6CEC9"}
          />
        ))}
        <Text style={styles.ratingNumber}>{rating.toFixed(1)}</Text>
      </View>

      {/* Review Body */}
      {text ? <Text style={styles.reviewText}>{text}</Text> : null}

      {/* Images Section */}
      {images.length > 0 && (
        <View style={styles.mediaWrap}>
          {images.length === 1 ? (
            <Image
              source={{ uri: String(images[0]) }}
              style={styles.singleImage}
              contentFit="cover"
            />
          ) : (
            <Carousel
              vertical
              width={CARD_INNER_WIDTH}
              height={CARD_INNER_WIDTH * 0.72}
              data={images}
              loop={false}
              customAnimation={(value) => {
                "worklet";
                const size = CARD_INNER_WIDTH * 0.72;
                const translateY = interpolate(value, [-1, 0, 1], [-size * 0.8, 0, size * 0.8]);
                const scale = interpolate(value, [-1, 0, 1], [0.85, 1, 0.85]);
                const rotateZ = `${interpolate(value, [-1, 0, 1], [-12, 0, 12])}deg`;
                const zIndex = interpolate(value, [-1, 0, 1], [0, 10, 0]);
                return {
                  transform: [{ translateY }, { scale }, { rotateZ }],
                  zIndex,
                };
              }}
              renderItem={({ item: imgItem, animationValue }) => (
                <CustomItem item={imgItem} animationValue={animationValue} />
              )}
            />
          )}
        </View>
      )}

      {/* Product Reference */}
      {item?.productHandle ? (
        <Pressable
          style={({ pressed }) => [styles.productRefRow, pressed && { opacity: 0.85 }]}
          onPress={(e) => {
            e.stopPropagation();
            pushPromoClick({
              creative_name: "Review Card Product Reference",
              promo_id: String(item.productHandle || item.id || ""),
              promo_name: item.productTitle || item.referenceProductName || "Review Product",
              location_id: "reviews",
              source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
            });
            router.push(`/products/${item.productHandle}`);
          }}
        >
          <View style={styles.productTagIcon}>
            <Ionicons name="bag-outline" size={13} color="#8C5A4C" />
          </View>
          <Text style={styles.productRefText} numberOfLines={1}>
            {item.productTitle || item.referenceProductName || "View Jewelry"}
          </Text>
          <Feather name="chevron-right" size={15} color="#8C7D77" />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const noShadowStyle = {
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
  ...(Platform.OS === "web" ? { boxShadow: "none" } : {}),
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    marginBottom: 12,
    ...noShadowStyle,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F5EDE8",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  avatarText: {
    color: "#8C5A4C",
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "600",
  },
  headerInfo: {
    flex: 1,
    gap: 3,
  },
  name: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "600",
    color: "#270F05",
  },
  metaSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6F4EA",
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    gap: 3,
  },
  verifiedText: {
    fontFamily: "Figtree",
    fontSize: 9.5,
    fontWeight: "600",
    color: "#15803D",
  },
  dateText: {
    fontFamily: "Figtree",
    fontSize: 10.5,
    fontWeight: "400",
    color: "#8C7D77",
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    marginBottom: 8,
  },
  ratingNumber: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#5C4B47",
    marginLeft: 6,
  },
  reviewText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    lineHeight: 18.5,
    color: "#5C4B47",
    fontWeight: "400",
  },
  mediaWrap: {
    marginTop: 12,
  },
  singleImage: {
    width: "100%",
    height: CARD_INNER_WIDTH * 0.72,
    borderRadius: 14,
    backgroundColor: "#F9F7F5",
  },
  productRefRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FAF7F5",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    marginTop: 12,
    gap: 8,
  },
  productTagIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  productRefText: {
    flex: 1,
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "500",
    color: "#270F05",
  },
});
