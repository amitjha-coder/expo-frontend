import React, { useRef, useState, useMemo, useCallback } from "react";
import { Platform, View, Text, StyleSheet, Pressable, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { fetchHomeReviews, API_BASE_URL } from "@/lib/api";
import { pushPromoClick } from "@/lib/analytics";
import { MaterialCommunityIcons, Feather, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS, SIZES } from "@/constants/colors";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";
import {
  BottomSheetModal,
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { router } from "expo-router";
import Carousel, { Pagination } from "react-native-reanimated-carousel";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Extrapolation,
  Easing,
} from "react-native-reanimated";
import Shimmer from "./Shimmer";

function ReviewPaginationDot({ isActive, onPress }) {
  const animatedDotStyle = useAnimatedStyle(() => {
    return {
      width: withTiming(isActive ? 20 : 4, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      }),
      backgroundColor: "rgb(90, 65, 63)",
      opacity: withTiming(isActive ? 1 : 0.25, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      }),
    };
  }, [isActive]);

  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
      style={styles.dotPressable}
    >
      <Animated.View style={[styles.dot, animatedDotStyle]} />
    </Pressable>
  );
}

function CustomerReviewSlide({
  item,
  index,
  animationValue,
  cardWidth,
  cardHeight,
  getImageUrl,
  onPressCard,
  onPressProduct,
}) {
  const animatedCardStyle = useAnimatedStyle(() => {
    const v = animationValue ? animationValue.value : 0;
    const height = interpolate(
      v,
      [-1, 0, 1],
      [cardHeight * 0.88, cardHeight, cardHeight * 0.88],
      Extrapolation.CLAMP
    );
    return { height };
  });

  const innerParallaxStyle = useAnimatedStyle(() => {
    const v = animationValue ? animationValue.value : 0;
    const translateX = interpolate(
      v,
      [-1, 0, 1],
      [cardWidth * 0.2, 0, -cardWidth * 0.2],
      Extrapolation.CLAMP
    );
    const scale = interpolate(
      v,
      [-1, 0, 1],
      [1.06, 1, 1.06],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateX }, { scale }],
    };
  });

  const dimOverlayStyle = useAnimatedStyle(() => {
    const v = animationValue ? animationValue.value : 0;
    const opacity = interpolate(
      v,
      [-1, 0, 1],
      [0.25, 0, 0.25],
      Extrapolation.CLAMP
    );
    return { opacity };
  });

  const photoUri = getImageUrl(item) || "https://luciraonline.myshopify.com/cdn/shop/files/Lucira_Logo_Final.png";
  const productThumb = getImageUrl(item.productImage);

  return (
    <View style={[styles.slideSlot, { height: cardHeight }]}>
      <Animated.View
        style={[
          styles.card,
          { width: cardWidth, height: cardHeight },
          animatedCardStyle,
        ]}
      >
        <Pressable style={styles.cardPressable} onPress={onPressCard}>
          {/* Parallax Image Wrap */}
          <Animated.View
            style={[
              styles.parallaxMediaWrap,
              { width: cardWidth, height: cardHeight },
              innerParallaxStyle,
            ]}
          >
            <Image
              source={{ uri: photoUri }}
              style={[styles.cardImage, { width: cardWidth, height: cardHeight }]}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={250}
            />
          </Animated.View>

          {/* Dim Overlay for non-center cards */}
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.dimOverlay, dimOverlayStyle]}
          />

          {/* Top Badges: Rating & Verified */}
          <View style={styles.cardTopRow}>
            <View style={styles.frostedBadge}>
              <MaterialCommunityIcons name="star" size={12} color="#F59E0B" />
              <Text style={styles.badgeText}>{Number(item.rating || 5).toFixed(1)}</Text>
            </View>

            {item.verified && (
              <View style={styles.frostedBadge}>
                <Feather name="check-circle" size={11} color="#22C55E" />
                <Text style={styles.badgeText}>Verified</Text>
              </View>
            )}
          </View>

          {/* Bottom Dark Scrim */}
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.3)", "rgba(0,0,0,0.92)"]}
            locations={[0, 0.42, 1]}
            style={styles.bottomScrim}
          >
            {/* Customer Quote */}
            <Text style={styles.customerQuote} numberOfLines={2}>
              “{item.review}”
            </Text>

            {/* Customer Name */}
            <Text style={styles.customerName} numberOfLines={1}>
              {item.personName || "Valued Customer"}
            </Text>

            {/* Embedded Shoppable Product Pill */}
            {Boolean(item.productTitle) && (
              <Pressable
                style={({ pressed }) => [
                  styles.productPill,
                  pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
                ]}
                onPress={(e) => {
                  e.stopPropagation?.();
                  onPressProduct();
                }}
              >
                {productThumb ? (
                  <Image source={{ uri: productThumb }} style={styles.productThumb} contentFit="cover" />
                ) : (
                  <View style={styles.productThumbFallback}>
                    <Feather name="shopping-bag" size={14} color="#5A413F" />
                  </View>
                )}
                <View style={styles.productPillInfo}>
                  <Text style={styles.productPillTitle} numberOfLines={1}>
                    {item.productTitle}
                  </Text>
                  <Text style={styles.productPillCta}>View Product →</Text>
                </View>
              </Pressable>
            )}
          </LinearGradient>
        </Pressable>
      </Animated.View>
    </View>
  );
}

// Stable pan config so reanimated-carousel doesn't rebuild its pan gesture on re-renders
const configureReviewPan = (gesture) => {
  gesture.activeOffsetX([-12, 12]).failOffsetY([-12, 12]);
};

export default function CustomerReviews() {
  const { data: reviews = [], isLoading, isFetching } = useQuery({
    queryKey: ["home-reviews", API_BASE_URL],
    queryFn: fetchHomeReviews,
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
  });

  const visibleReviews = useMemo(
    () => (Array.isArray(reviews) ? reviews.slice(0, 6) : []),
    [reviews]
  );

  const bottomSheetModalRef = useRef(null);
  const carouselRef = useRef(null);
  const lastProductPressTime = useRef(0);
  const [selectedReview, setSelectedReview] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const progress = useSharedValue(0);
  const { width: windowWidth } = useWindowDimensions();

  // 3D Center Peek Carousel Dimensions
  const cardWidth = Math.round(Math.min(windowWidth, 600) * 0.74);
  const cardGap = 14;
  const itemStride = cardWidth + cardGap;
  const cardHeight = Math.round(cardWidth * 1.34);

  const snapPoints = useMemo(() => ["88%"], []);

  const handleOpenModal = (review) => {
    pushPromoClick({
      creative_name: "Customer Review Card",
      promo_id: String(review.id || review.personName || "review"),
      promo_name: review.personName || "Customer Review",
      location_id: "homepage",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    setSelectedReview(review);
    bottomSheetModalRef.current?.present();
  };

  const handleCloseModal = () => {
    bottomSheetModalRef.current?.dismiss();
  };

  const renderBackdrop = useCallback(
    (props) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
        style={[props.style, DRAWER_BACKDROP_STYLE]}
      />
    ),
    []
  );

  const getImageUrl = (urlOrItem) => {
    if (!urlOrItem) return null;

    let url = urlOrItem;
    if (typeof urlOrItem === "object") {
      if (urlOrItem.personImage) {
        url = urlOrItem.personImage;
      } else if (Array.isArray(urlOrItem.images) && urlOrItem.images.length > 0) {
        url = urlOrItem.images[0];
      } else if (Array.isArray(urlOrItem.uploads) && urlOrItem.uploads.length > 0) {
        const first = urlOrItem.uploads[0];
        url = typeof first === "string" ? first : first.link || first.url;
      } else {
        return null;
      }
    }

    if (!url || typeof url !== "string") return null;

    let finalUrl = url;
    if (finalUrl.startsWith("//")) {
      finalUrl = `https:${finalUrl}`;
    } else if (finalUrl.startsWith("/")) {
      finalUrl = `${API_BASE_URL}${finalUrl}`;
    }

    if (finalUrl.match(/^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):\d+/)) {
      try {
        const parsed = new URL(finalUrl);
        finalUrl = `${API_BASE_URL}${parsed.pathname}`;
      } catch (e) {}
    }
    return finalUrl.replace(/ /g, "%20");
  };

  const getReviewImages = (item) => {
    if (!item) return [];
    let urls = [];
    if (Array.isArray(item.images) && item.images.length > 0) {
      urls = item.images;
    } else if (Array.isArray(item.uploads) && item.uploads.length > 0) {
      urls = item.uploads.map((u) => (typeof u === "string" ? u : u.link || u.url)).filter(Boolean);
    } else if (item.personImage) {
      urls = [item.personImage];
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
            } catch (e) {}
          }
          return finalUrl.replace(/ /g, "%20");
        }
        return null;
      })
      .filter(Boolean);
  };

  const renderStars = (rating) => {
    const stars = [];
    for (let i = 0; i < 5; i++) {
      stars.push(
        <MaterialCommunityIcons
          key={i}
          name={i < rating ? "star" : "star-outline"}
          size={14}
          color="#F59E0B"
        />
      );
    }
    return stars;
  };

  if (isLoading || (!reviews && isFetching)) {
    return (
      <View style={styles.container}>
        <View style={styles.headerWrap}>
          <Text role="heading" aria-level={2} style={styles.sectionTitle}>
            Customer Stories
          </Text>
        </View>
        <View style={{ height: cardHeight, justifyContent: "center", alignItems: "center" }}>
          <Shimmer width={cardWidth} height={cardHeight} radius={20} />
        </View>
      </View>
    );
  }

  if (visibleReviews.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.headerWrap}>
        <Text role="heading" aria-level={2} style={styles.sectionTitle}>
          Customer Stories
        </Text>
      </View>

      {/* 3D Center-Peek Carousel */}
      <View style={[styles.carouselViewport, { width: windowWidth, height: cardHeight }]}>
        <Carousel
          ref={carouselRef}
          loop={visibleReviews.length > 1}
          width={itemStride}
          height={cardHeight}
          style={{
            width: windowWidth,
            height: cardHeight,
            justifyContent: "center",
            alignItems: "center",
          }}
          data={visibleReviews}
          pagingEnabled
          snapEnabled
          scrollAnimationDuration={650}
          onSnapToItem={(index) => setActiveIndex(index)}
          onProgressChange={(_, absoluteProgress) => {
            if (visibleReviews.length > 0 && Number.isFinite(absoluteProgress)) {
              const nextIndex =
                ((Math.round(absoluteProgress) % visibleReviews.length) +
                  visibleReviews.length) %
                visibleReviews.length;
              setActiveIndex((prev) => (prev === nextIndex ? prev : nextIndex));
            }
          }}
          onConfigurePanGesture={configureReviewPan}
          renderItem={({ item, index, animationValue }) => (
            <CustomerReviewSlide
              item={item}
              index={index}
              animationValue={animationValue}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
              getImageUrl={getImageUrl}
              onPressCard={() => {
                handleOpenModal(item);
              }}
              onPressProduct={() => {
                const now = Date.now();
                if (now - lastProductPressTime.current < 800) return;
                lastProductPressTime.current = now;
                if (item.productHandle) {
                  pushPromoClick({
                    creative_name: "Customer Review Product Pill",
                    promo_id: String(item.productHandle),
                    promo_name: item.productTitle || "Review Product",
                    location_id: "homepage",
                    source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                  });
                  router.push(`/products/${item.productHandle}`);
                } else {
                  handleOpenModal(item);
                }
              }}
            />
          )}
        />
      </View>

      {/* Expanding Pill Pagination Dots */}
      {visibleReviews.length > 1 && (
        <View style={styles.pagination}>
          {visibleReviews.map((_, index) => (
            <ReviewPaginationDot
              key={index}
              isActive={index === activeIndex}
              onPress={() => {
                const current = carouselRef.current?.getCurrentIndex?.() ?? activeIndex;
                const len = visibleReviews.length;
                let delta = index - current;
                if (len > 1) {
                  if (delta > len / 2) delta -= len;
                  if (delta < -len / 2) delta += len;
                }
                setActiveIndex(index);
                if (delta !== 0) {
                  carouselRef.current?.scrollTo({
                    count: delta,
                    animated: true,
                  });
                }
              }}
            />
          ))}
        </View>
      )}

      

      {/* Polish Modal Details */}
      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={0}
        snapPoints={snapPoints}
        backdropComponent={renderBackdrop}
        containerStyle={DRAWER_CONTAINER_STYLE}
        backgroundStyle={styles.modalBackground}
        enableDynamicSizing={false}
        enablePanDownToClose
        handleComponent={null}
      >
        <View style={DRAWER_WRAPPER_STYLE}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalHeaderTitle}>Customer Story</Text>
            <Pressable
              hitSlop={8}
              accessibilityLabel="Close Drawer"
              onPress={handleCloseModal}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={20} color="#270F05" />
            </Pressable>
          </View>

          <BottomSheetScrollView contentContainerStyle={styles.modalContent}>
          {selectedReview && (
            <>
              {(() => {
                const images = getReviewImages(selectedReview);
                if (images.length === 0) return null;
                if (images.length === 1) {
                  return (
                    <Image
                      source={[{ uri: String(images[0]) }]}
                      style={styles.modalImage}
                      contentFit="cover"
                      transition={200}
                    />
                  );
                }
                return (
                  <View style={{ marginBottom: 18 }}>
                    <Carousel
                      width={windowWidth - 40}
                      height={windowWidth - 40}
                      data={images}
                      onProgressChange={(_, p) => {
                        progress.value = p;
                      }}
                      renderItem={({ item }) => (
                        <View style={{ width: "100%", height: "100%", borderRadius: 18, overflow: "hidden" }}>
                          <Image
                            source={[{ uri: String(item) }]}
                            style={{ width: "100%", height: "100%" }}
                            contentFit="cover"
                          />
                        </View>
                      )}
                    />
                    <Pagination.Basic
                      progress={progress}
                      data={images}
                      containerStyle={{ position: "absolute", bottom: 10, alignSelf: "center", gap: 8 }}
                      dotStyle={{ backgroundColor: "rgba(255,255,255,0.5)", width: 8, height: 8, borderRadius: 4 }}
                      activeDotStyle={{ backgroundColor: "#fff" }}
                    />
                  </View>
                );
              })()}

              <View style={styles.modalMetaRow}>
                <View>
                  <Text style={styles.modalName}>{selectedReview.personName}</Text>
                  <View style={styles.ratingRow}>
                    {renderStars(selectedReview.rating || 5)}
                    <Text style={styles.ratingNumber}>
                      {Number(selectedReview.rating || 5).toFixed(1)}
                    </Text>
                  </View>
                </View>
                {selectedReview.verified && (
                  <View style={styles.verifiedTag}>
                    <Feather name="check-circle" size={12} color="#22C55E" />
                    <Text style={styles.verifiedText}>Verified Buyer</Text>
                  </View>
                )}
              </View>

              <Text style={styles.modalReviewText}>“{selectedReview.review}”</Text>

              {Boolean(selectedReview.productTitle) && (
                <Pressable
                  style={styles.modalProductCard}
                  onPress={() => {
                    const now = Date.now();
                    if (now - lastProductPressTime.current < 800) return;
                    lastProductPressTime.current = now;

                    pushPromoClick({
                      creative_name: "Customer Review Modal Product Card",
                      promo_id: String(selectedReview.productHandle || selectedReview.id || ""),
                      promo_name: selectedReview.productTitle || "Review Product",
                      location_id: "homepage",
                      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
                    });
                    handleCloseModal();
                    if (selectedReview.productHandle) {
                      router.push(`/products/${selectedReview.productHandle}`);
                    }
                  }}
                >
                  <Image
                    source={[{ uri: String(getImageUrl(selectedReview.productImage)) }]}
                    style={styles.modalProductImage}
                    contentFit="cover"
                  />
                  <View style={styles.modalProductInfo}>
                    <Text style={styles.modalProductTitle} numberOfLines={2}>
                      {selectedReview.productTitle}
                    </Text>
                    <Text style={styles.modalProductLink}>Shop this piece →</Text>
                  </View>
                </Pressable>
              )}
            </>
          )}
          </BottomSheetScrollView>
        </View>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 24,
    marginBottom: 0,
    backgroundColor: "#FFFFFF",
  },
  headerWrap: {
    paddingHorizontal: 16,
    alignItems: "center",
    marginBottom: 20,
  },
  sectionTitle: {
    fontFamily: SIZES.headingFont,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: SIZES.sectionWeight,
    color: "#270F05",
    textAlign: "center",
    textTransform: "capitalize",
    marginBottom: 0,
  },
  carouselViewport: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  slideSlot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    overflow: "hidden",
    backgroundColor: "#270F05",
    borderRadius: 22,
  },
  cardPressable: {
    flex: 1,
    width: "100%",
    height: "100%",
    position: "relative",
    borderRadius: 22,
    overflow: "hidden",
  },
  parallaxMediaWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  dimOverlay: {
    backgroundColor: "#000000",
  },
  cardTopRow: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    zIndex: 4,
  },
  frostedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0, 0, 0, 0.52)",
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 9999,
  },
  badgeText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  bottomScrim: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 54,
    justifyContent: "flex-end",
    zIndex: 3,
  },
  customerQuote: {
    fontFamily: "Figtree",
    fontSize: 13,
    lineHeight: 18,
    color: "#FFFFFF",
    fontStyle: "italic",
    marginBottom: 4,
  },
  customerName: {
    fontFamily: "Figtree",
    fontSize: 13.5,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 0.2,
    marginBottom: 8,
  },
  productPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 12,
    padding: 6,
    gap: 8,
  },
  productThumb: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
  },
  productThumbFallback: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: "#FAF6F4",
    alignItems: "center",
    justifyContent: "center",
  },
  productPillInfo: {
    flex: 1,
  },
  productPillTitle: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#270F05",
  },
  productPillCta: {
    fontFamily: "Figtree",
    fontSize: 10,
    fontWeight: "600",
    color: "#5A413F",
  },
  pagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 14,
    marginBottom: 16,
    height: 12,
  },
  dotPressable: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 0,
    paddingVertical: 4,
  },
  dot: {
    height: 4,
    borderRadius: 9999,
  },
  
  modalBackground: DRAWER_BACKGROUND_STYLE,
  modalHeader: DRAWER_HEADER_STYLE,
  modalHeaderTitle: DRAWER_TITLE_STYLE,
  closeBtn: DRAWER_CLOSE_STYLE,
  modalContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  modalImage: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 18,
    marginBottom: 16,
  },
  modalMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalName: {
    fontFamily: "Figtree",
    fontSize: 18,
    fontWeight: "700",
    color: "#270F05",
    marginBottom: 2,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  ratingNumber: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "600",
    color: "#71717A",
    marginLeft: 4,
  },
  verifiedTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F0FDF4",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  verifiedText: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
    color: "#16A34A",
  },
  modalReviewText: {
    fontFamily: "Figtree",
    fontSize: 15,
    lineHeight: 22,
    color: "#3F3F46",
    fontStyle: "italic",
    marginBottom: 24,
  },
  modalProductCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    backgroundColor: "#FAF6F4",
    borderRadius: 16,
    gap: 12,
  },
  modalProductImage: {
    width: 54,
    height: 54,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  modalProductInfo: {
    flex: 1,
  },
  modalProductTitle: {
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "600",
    color: "#270F05",
    marginBottom: 3,
  },
  modalProductLink: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "600",
    color: "#5A413F",
  },
});
