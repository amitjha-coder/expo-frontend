import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Platform,
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Pressable,
  Dimensions,
  Animated,
} from "react-native";
import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchAllReviews, API_BASE_URL } from "../lib/api";
import { Feather, Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import ReviewCard from "../components/ReviewCard";
import ReviewCardSkeleton from "../components/ReviewCardSkeleton";
import Shimmer from "../components/Shimmer";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  BottomSheetModal,
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import ReviewBottomSheet from "../components/ReviewBottomSheet";
import { pushPageView } from "../lib/analytics";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";

const { width } = Dimensions.get("window");

const formatFilterLabel = (val) => {
  switch (val) {
    case "ALL RATINGS":
      return "All Ratings";
    case "5 STARS":
      return "5 Stars";
    case "4 STARS":
      return "4 Stars";
    case "3 STARS":
      return "3 Stars";
    case "2 STARS":
      return "2 Stars";
    case "1 STAR":
      return "1 Star";
    case "FEATURED":
      return "Featured";
    case "NEWEST FIRST":
      return "Newest First";
    case "HIGHEST RATED":
      return "Highest Rated";
    case "LOWEST RATED":
      return "Lowest Rated";
    default:
      return val;
  }
};

export default function AllReviewsScreen() {
  const [ratingFilter, setRatingFilter] = useState("ALL RATINGS");
  const [sortOrder, setSortOrder] = useState("FEATURED");
  const [selectedReview, setSelectedReview] = useState(null);
  const bottomSheetModalRef = useRef(null);

  const sortSheetRef = useRef(null);
  const ratingSheetRef = useRef(null);

  const galleryScrollX = useRef(new Animated.Value(0)).current;
  const [galleryContentWidth, setGalleryContentWidth] = useState(0);
  const [galleryLayoutWidth, setGalleryLayoutWidth] = useState(width);

  useEffect(() => {
    pushPageView({
      page_name: "Customer Reviews",
      location_id: "reviews_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useInfiniteQuery({
    queryKey: ["all-reviews", ratingFilter, sortOrder, API_BASE_URL],
    queryFn: ({ pageParam = 1 }) =>
      fetchAllReviews({
        page: pageParam,
        limit: 10,
        rating: ratingFilter,
        sort: sortOrder,
      }),
    staleTime: __DEV__ ? 0 : 1000 * 60 * 15,
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => {
      if (!lastPage) return undefined;
      const items = Array.isArray(lastPage)
        ? lastPage
        : lastPage.reviews || lastPage.items || lastPage.list || [];
      if (items && items.length === 10) {
        return pages && pages.length ? pages.length + 1 : 2;
      }
      return undefined;
    },
  });

  const reviews =
    data?.pages.flatMap((page) =>
      Array.isArray(page) ? page : page?.reviews || page?.items || page?.list || []
    ) || [];
  const stats = data?.pages[0]?.stats || null;
  const totalReviews = Number(data?.pages[0]?.total ?? stats?.totalReviews ?? reviews.length ?? 0);

  const renderBackdrop = React.useCallback(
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

  // Normalize distribution percentages (API may return raw star counts OR percentages)
  const normalizedStats = useMemo(() => {
    if (!stats) return null;
    const rawDist = stats.distribution || {};
    const stars = [5, 4, 3, 2, 1];
    const sum = stars.reduce((acc, s) => acc + (Number(rawDist[s]) || 0), 0);
    const total = Number(stats.totalReviews || totalReviews || sum || 0);
    const isRawCounts = sum > 105 || (total > 0 && sum > 0 && Math.abs(sum - total) <= Math.max(2, total * 0.05) && sum !== 100);

    const distPercent = {};
    stars.forEach((s) => {
      const val = Number(rawDist[s]) || 0;
      if (isRawCounts && total > 0) {
        distPercent[s] = Math.round((val / total) * 100);
      } else {
        distPercent[s] = Math.min(100, Math.max(0, Math.round(val)));
      }
    });

    const parsedRecommend = Number(stats.recommendPercentage);
    const recommendPercentage =
      Number.isFinite(parsedRecommend) && parsedRecommend > 0
        ? Math.min(100, Math.round(parsedRecommend))
        : Math.min(100, (distPercent[5] || 0) + (distPercent[4] || 0));

    return {
      averageRating: Number(stats.averageRating || 0).toFixed(1),
      totalReviews: total,
      distPercent,
      recommendPercentage,
      gallery: stats.gallery || [],
    };
  }, [stats, totalReviews]);

  const formatImageUrl = (url) => {
    if (!url || typeof url !== "string") return null;
    let finalUrl = url;
    if (finalUrl.startsWith("//")) finalUrl = `https:${finalUrl}`;
    else if (finalUrl.startsWith("/")) finalUrl = `${API_BASE_URL}${finalUrl}`;
    if (finalUrl.match(/^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):\d+/)) {
      try {
        const parsed = new URL(finalUrl);
        finalUrl = `${API_BASE_URL}${parsed.pathname}`;
      } catch (_e) {}
    }
    return finalUrl.replace(/ /g, "%20");
  };

  const handleOpenReviewModal = (review) => {
    setSelectedReview(review);
    bottomSheetModalRef.current?.present();
  };

  const handleCloseReviewModal = () => {
    bottomSheetModalRef.current?.dismiss();
  };

  const renderHeader = () => {
    if (!normalizedStats) {
      if (isLoading) return null;
      return (
        <View style={{ padding: 24, alignItems: "center" }}>
          <ActivityIndicator color="#8C5A4C" />
        </View>
      );
    }

    const avgNum = parseFloat(normalizedStats.averageRating) || 0;

    return (
      <View style={styles.headerContainer}>
        {/* SUMMARY CARD (MATCHES PDP) */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryTopRow}>
            <View style={styles.scoreCol}>
              <Text style={styles.avgRatingText}>{normalizedStats.averageRating}</Text>
              <View style={styles.starsRowOverview}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <Ionicons
                    key={i}
                    name={i <= Math.round(avgNum) ? "star" : "star-outline"}
                    size={14}
                    color={i <= Math.round(avgNum) ? "#D49A2A" : "#D6CEC9"}
                  />
                ))}
              </View>
              <Text style={styles.totalReviewsText}>
                {normalizedStats.totalReviews} Reviews
              </Text>
            </View>

            <View style={styles.barsCol}>
              {[5, 4, 3, 2, 1].map((star) => {
                const pct = normalizedStats.distPercent[star] || 0;
                return (
                  <View key={star} style={styles.ratingBarRow}>
                    <Text style={styles.ratingBarLabel}>{star}★</Text>
                    <View style={styles.progressBarBg}>
                      <View style={[styles.progressBarFill, { width: `${pct}%` }]} />
                    </View>
                    <Text style={styles.ratingBarPercentage}>{pct}%</Text>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={styles.recommendBanner}>
            <Ionicons name="shield-checkmark" size={16} color="#15803D" />
            <Text style={styles.recommendBannerText}>
              <Text style={{ fontWeight: "600", color: "#15803D" }}>
                {normalizedStats.recommendPercentage}%
              </Text>
              {" of buyers recommend Lucira"}
            </Text>
          </View>
        </View>

        {/* CUSTOMER PHOTO GALLERY */}
        {normalizedStats.gallery.length > 0 && (
          <View style={styles.gallerySection}>
            <Text style={styles.galleryHeading}>Customer Photos</Text>
            <Animated.ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.galleryScroll}
              onContentSizeChange={(w) => setGalleryContentWidth(w)}
              onLayout={(e) => setGalleryLayoutWidth(e.nativeEvent.layout.width)}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { x: galleryScrollX } } }],
                { useNativeDriver: false }
              )}
              scrollEventThrottle={16}
            >
              {normalizedStats.gallery.map((galleryItem, idx) => {
                const imgUrl = typeof galleryItem === "string" ? galleryItem : galleryItem.url;
                const formattedUrl = formatImageUrl(imgUrl);
                const reviewObj = typeof galleryItem === "string" ? null : galleryItem.review;
                if (!formattedUrl) return null;
                return (
                  <Pressable
                    key={idx}
                    onPress={() => reviewObj && handleOpenReviewModal(reviewObj)}
                    style={styles.galleryTile}
                  >
                    <Shimmer width={92} height={92} />
                    <Image
                      source={{ uri: formattedUrl }}
                      style={[StyleSheet.absoluteFill, styles.galleryImage]}
                      contentFit="cover"
                    />
                  </Pressable>
                );
              })}
            </Animated.ScrollView>

            {galleryContentWidth > galleryLayoutWidth && (
              <View style={styles.galleryTrackContainer}>
                <View style={styles.galleryTrackBg}>
                  <Animated.View
                    style={[
                      styles.galleryTrackIndicator,
                      {
                        width: Math.max((galleryLayoutWidth / galleryContentWidth) * 100, 20),
                        transform: [
                          {
                            translateX: galleryScrollX.interpolate({
                              inputRange: [0, Math.max(galleryContentWidth - galleryLayoutWidth, 1)],
                              outputRange: [
                                0,
                                100 - Math.max((galleryLayoutWidth / galleryContentWidth) * 100, 20),
                              ],
                              extrapolate: "clamp",
                            }),
                          },
                        ],
                      },
                    ]}
                  />
                </View>
              </View>
            )}
          </View>
        )}

        {/* COUNT & FILTER PILLS */}
        <View style={styles.listSectionHeader}>
          <Text style={styles.verifiedReviewsTitle}>
            {totalReviews} Verified Reviews
          </Text>
          <View style={styles.filtersRow}>
            <Pressable
              style={styles.dropdownBtn}
              onPress={() => ratingSheetRef.current?.present()}
            >
              <Ionicons name="star-outline" size={14} color="#8C5A4C" />
              <Text style={styles.dropdownText}>{formatFilterLabel(ratingFilter)}</Text>
              <Feather name="chevron-down" size={14} color="#594340" />
            </Pressable>

            <Pressable
              style={styles.dropdownBtn}
              onPress={() => sortSheetRef.current?.present()}
            >
              <Ionicons name="swap-vertical-outline" size={14} color="#8C5A4C" />
              <Text style={styles.dropdownText}>{formatFilterLabel(sortOrder)}</Text>
              <Feather name="chevron-down" size={14} color="#594340" />
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.topHeaderRow}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color="#270F05" />
        </Pressable>
        <Text style={styles.mainTitle}>Customer Reviews</Text>
        <View style={{ width: 30 }} />
      </View>

      <FlatList
        data={isLoading && reviews.length === 0 ? Array.from({ length: 4 }) : reviews}
        keyExtractor={(item, index) => (item?.id ? item.id.toString() : `skeleton-${index}`)}
        renderItem={({ item, index }) => {
          if (isLoading && !item?.id) {
            return <ReviewCardSkeleton index={index} />;
          }
          return <ReviewCard item={item} onPress={handleOpenReviewModal} />;
        }}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onEndReached={() => {
          if (hasNextPage) fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={
          isFetchingNextPage ? <ActivityIndicator color="#8C5A4C" style={{ margin: 20 }} /> : null
        }
      />

      {/* Rating Bottom Sheet */}
      <BottomSheetModal
        ref={ratingSheetRef}
        snapPoints={["62%"]}
        enableDynamicSizing={false}
        handleComponent={null}
        backdropComponent={renderBackdrop}
        containerStyle={DRAWER_CONTAINER_STYLE}
        backgroundStyle={styles.sheetBackground}
      >
        <View style={DRAWER_WRAPPER_STYLE}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Filter by Rating</Text>
            <Pressable
              hitSlop={8}
              style={styles.sheetClose}
              accessibilityLabel="Close Drawer"
              onPress={() => ratingSheetRef.current?.dismiss()}
            >
              <Ionicons name="close" size={20} color="#270F05" />
            </Pressable>
          </View>
          <BottomSheetScrollView
            contentContainerStyle={styles.sheetContent}
            showsVerticalScrollIndicator={false}
          >
            {["ALL RATINGS", "5 STARS", "4 STARS", "3 STARS", "2 STARS", "1 STAR"].map((r) => (
              <Pressable
                key={r}
                style={[styles.sheetOption, ratingFilter === r && styles.sheetOptionActive]}
                onPress={() => {
                  setRatingFilter(r);
                  ratingSheetRef.current?.dismiss();
                }}
              >
                <Text
                  style={[
                    styles.sheetOptionText,
                    ratingFilter === r && styles.sheetOptionTextActive,
                  ]}
                >
                  {formatFilterLabel(r)}
                </Text>
                {ratingFilter === r && <Feather name="check" size={16} color="#FFFFFF" />}
              </Pressable>
            ))}
          </BottomSheetScrollView>
        </View>
      </BottomSheetModal>

      {/* Sort Bottom Sheet */}
      <BottomSheetModal
        ref={sortSheetRef}
        snapPoints={["52%"]}
        enableDynamicSizing={false}
        handleComponent={null}
        backdropComponent={renderBackdrop}
        containerStyle={DRAWER_CONTAINER_STYLE}
        backgroundStyle={styles.sheetBackground}
      >
        <View style={DRAWER_WRAPPER_STYLE}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Sort Reviews</Text>
            <Pressable
              hitSlop={8}
              style={styles.sheetClose}
              accessibilityLabel="Close Drawer"
              onPress={() => sortSheetRef.current?.dismiss()}
            >
              <Ionicons name="close" size={20} color="#270F05" />
            </Pressable>
          </View>
          <BottomSheetScrollView
            contentContainerStyle={styles.sheetContent}
            showsVerticalScrollIndicator={false}
          >
            {["FEATURED", "NEWEST FIRST", "HIGHEST RATED", "LOWEST RATED"].map((s) => (
              <Pressable
                key={s}
                style={[styles.sheetOption, sortOrder === s && styles.sheetOptionActive]}
                onPress={() => {
                  setSortOrder(s);
                  sortSheetRef.current?.dismiss();
                }}
              >
                <Text
                  style={[
                    styles.sheetOptionText,
                    sortOrder === s && styles.sheetOptionTextActive,
                  ]}
                >
                  {formatFilterLabel(s)}
                </Text>
                {sortOrder === s && <Feather name="check" size={16} color="#FFFFFF" />}
              </Pressable>
            ))}
          </BottomSheetScrollView>
        </View>
      </BottomSheetModal>

      <ReviewBottomSheet
        bottomSheetModalRef={bottomSheetModalRef}
        selectedReview={selectedReview}
        handleCloseModal={handleCloseReviewModal}
      />
    </SafeAreaView>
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
  safeArea: {
    flex: 1,
    backgroundColor: "#FAF7F5",
  },
  topHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#EFE8E4",
    backgroundColor: "#FFFFFF",
  },
  backBtn: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  mainTitle: {
    fontFamily: Platform.OS === "web" ? "Abhaya Libre" : "AbhayaLibre-Bold",
    fontSize: 22,
    lineHeight: 26,
    color: "#270F05",
    ...(Platform.OS === "web" ? { fontWeight: "700" } : {}),
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  headerContainer: {
    paddingTop: 16,
  },
  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    marginBottom: 18,
    ...noShadowStyle,
  },
  summaryTopRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  scoreCol: {
    alignItems: "center",
    justifyContent: "center",
    paddingRight: 16,
    borderRightWidth: 1,
    borderRightColor: "#F2ECE7",
    minWidth: 108,
  },
  avgRatingText: {
    fontFamily: "Figtree",
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "600",
    color: "#270F05",
    marginBottom: 4,
  },
  starsRowOverview: {
    flexDirection: "row",
    gap: 2,
    marginBottom: 4,
  },
  totalReviewsText: {
    fontFamily: "Figtree",
    fontSize: 12,
    fontWeight: "500",
    color: "#7A6E68",
  },
  barsCol: {
    flex: 1,
    paddingLeft: 16,
    gap: 6,
  },
  ratingBarRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  ratingBarLabel: {
    width: 24,
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "500",
    color: "#5C4B47",
  },
  progressBarBg: {
    flex: 1,
    height: 6,
    backgroundColor: "#F2ECE7",
    borderRadius: 3,
    marginHorizontal: 8,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#8C5A4C",
    borderRadius: 3,
  },
  ratingBarPercentage: {
    width: 34,
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "500",
    color: "#7A6E68",
    textAlign: "right",
  },
  recommendBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#F6FBF7",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 16,
  },
  recommendBannerText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    color: "#2E5A3B",
    fontWeight: "500",
  },
  gallerySection: {
    marginBottom: 18,
  },
  galleryHeading: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "600",
    color: "#270F05",
    marginBottom: 10,
  },
  galleryScroll: {
    gap: 10,
  },
  galleryTile: {
    width: 92,
    height: 92,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#EFE8E4",
  },
  galleryImage: {
    width: 92,
    height: 92,
  },
  galleryTrackContainer: {
    alignItems: "center",
    marginTop: 12,
  },
  galleryTrackBg: {
    width: 80,
    height: 3.5,
    backgroundColor: "#EFE7E1",
    borderRadius: 2,
    overflow: "hidden",
  },
  galleryTrackIndicator: {
    height: "100%",
    backgroundColor: "#8C5A4C",
    borderRadius: 2,
  },
  listSectionHeader: {
    marginBottom: 14,
  },
  verifiedReviewsTitle: {
    fontFamily: "Figtree",
    fontSize: 15,
    fontWeight: "600",
    color: "#270F05",
    marginBottom: 12,
  },
  filtersRow: {
    flexDirection: "row",
    gap: 10,
  },
  dropdownBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#EAE0DA",
    gap: 6,
  },
  dropdownText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#270F05",
  },
  sheetBackground: DRAWER_BACKGROUND_STYLE,
  sheetHeader: DRAWER_HEADER_STYLE,
  sheetTitle: DRAWER_TITLE_STYLE,
  sheetClose: DRAWER_CLOSE_STYLE,
  sheetContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 28,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: "#F9F7F5",
    marginBottom: 10,
  },
  sheetOptionActive: {
    backgroundColor: "#8C5A4C",
  },
  sheetOptionText: {
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "500",
    color: "#270F05",
  },
  sheetOptionTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
});
