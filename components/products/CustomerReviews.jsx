import React, { useMemo, useState, useRef, useCallback } from 'react';
import { Platform, View, Text, Pressable } from "react-native";
import { Ionicons, Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { BottomSheetModal, BottomSheetBackdrop, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { COLORS } from '@/constants/colors';
import { TYPOGRAPHY } from "@/constants/typography";
import {
  DRAWER_CONTAINER_STYLE,
  DRAWER_BACKDROP_STYLE,
  DRAWER_BACKGROUND_STYLE,
  DRAWER_WRAPPER_STYLE,
  DRAWER_HEADER_STYLE,
  DRAWER_TITLE_STYLE,
  DRAWER_CLOSE_STYLE,
} from "@/constants/drawerStyles";
import { router } from 'expo-router';
import { fetchAllReviews, API_BASE_URL } from '@/lib/api';
import { pushPromoClick } from '@/lib/analytics';
import { useQuery } from '@tanstack/react-query';
import { createPdpStyleSheet, pdpIosValue } from "@/utils/pdpStyles";

const ReviewCard = ({ review }) => {
  const name = (review.personName || review.name || "Customer").trim();
  const rating = parseFloat(review.rating) || 5.0;
  const text = review.review || review.description || review.body || review.text || "";
  const isVerified = review.verified !== undefined ? review.verified : (review.is_verified !== false);

  const uploads = Array.isArray(review.uploads)
    ? review.uploads
    : review.uploads?.uploads || [];
  const images = uploads
    .filter((u) => u?.link && (u.type === "image" || !u.type))
    .map((u) => u.link);

  if (review.images && Array.isArray(review.images)) {
    review.images.forEach((img) => {
      if (typeof img === "string") {
        images.push(img);
      } else if (img && (img.link || img.url || img.src)) {
        images.push(img.link || img.url || img.src);
      }
    });
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    try {
      const date = new Date(dateStr);
      const options = { year: "numeric", month: "short", day: "numeric" };
      return date.toLocaleDateString("en-US", options);
    } catch (e) {
      return dateStr;
    }
  };

  const formattedDate = formatDate(review.posted_at || review.created_at || review.date);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.userInfo}>
          <View style={styles.nameRow}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
              <Text style={styles.userName} numberOfLines={1}>{name}</Text>
              {isVerified && (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={11} color="#15803D" />
                  <Text style={styles.verifiedText}>Verified</Text>
                </View>
              )}
            </View>
          </View>
          <View style={styles.ratingMetaRow}>
            <View style={styles.ratingRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Ionicons
                  key={star}
                  name="star"
                  size={13}
                  color={star <= Math.round(rating) ? "#EAB308" : "#E5E7EB"}
                />
              ))}
            </View>
            {formattedDate ? <Text style={styles.dateText}>{formattedDate}</Text> : null}
          </View>
        </View>
      </View>

      {review.title ? <Text style={styles.reviewTitle}>{review.title}</Text> : null}
      <Text style={styles.reviewText}>{text}</Text>

      {images.length > 0 && (
        <View style={styles.imageGrid}>
          {images.slice(0, 3).map((img, idx) => {
            let finalUri = String(img).startsWith("//") ? `https:${img}` : String(img);
            if (finalUri.includes("cdn.nector.io")) {
              finalUri = `${API_BASE_URL}/api/reviews/image-proxy?url=${encodeURIComponent(finalUri)}`;
            }
            return (
              <Image
                key={idx}
                source={{ uri: finalUri }}
                style={styles.reviewImage}
                contentFit="cover"
              />
            );
          })}
        </View>
      )}
    </View>
  );
};

const CustomerReviews = ({ reviews, reviewStats }) => {
  const [ratingFilter, setRatingFilter] = useState("ALL RATINGS");
  const [sortOrder, setSortOrder] = useState("FEATURED");
  const ratingSheetRef = useRef(null);
  const sortSheetRef = useRef(null);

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

  const hasReviews = reviews && reviews.length > 0;
  
  const { data: fallbackData } = useQuery({
    queryKey: ["all-reviews-preview", ratingFilter, sortOrder],
    queryFn: () => fetchAllReviews({ page: 1, limit: 10, rating: ratingFilter, sort: sortOrder }),
    enabled: !hasReviews,
  });

  const fallbackReviews = fallbackData?.reviews || [];
  const fallbackStats = fallbackData?.stats || null;

  const activeReviews = hasReviews ? reviews : fallbackReviews;

  const processedReviews = useMemo(() => {
    let result = [...activeReviews];

    if (ratingFilter !== "ALL RATINGS") {
      const targetRating = parseInt(ratingFilter[0], 10);
      result = result.filter(r => Math.round(parseFloat(r.rating) || 5) === targetRating);
    }

    if (sortOrder === "NEWEST FIRST") {
      result.sort((a, b) => new Date(b.posted_at || b.created_at || b.date || 0) - new Date(a.posted_at || a.created_at || a.date || 0));
    } else if (sortOrder === "HIGHEST RATED") {
      result.sort((a, b) => (parseFloat(b.rating) || 5) - (parseFloat(a.rating) || 5));
    } else if (sortOrder === "LOWEST RATED") {
      result.sort((a, b) => (parseFloat(a.rating) || 5) - (parseFloat(b.rating) || 5));
    }
    
    return result;
  }, [activeReviews, ratingFilter, sortOrder]);

  const displayReviews = processedReviews.slice(0, 4);
  
  const stats = useMemo(() => {
    let count = 0;
    let average = 0;
    let breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    
    if (hasReviews && reviewStats && reviewStats.count) {
      count = reviewStats.count;
      average = reviewStats.average || 5.0;
      if (reviewStats.breakdown) {
         breakdown = { ...breakdown, ...reviewStats.breakdown };
      } else if (Array.isArray(reviewStats.stats)) {
         reviewStats.stats.forEach((item) => {
           if (breakdown[item.rating] !== undefined) {
             breakdown[item.rating] = item.count || 0;
           }
         });
      } else {
         breakdown[5] = count; 
      }
    } else if (!hasReviews && fallbackStats) {
      count = fallbackStats.totalReviews || fallbackStats.count || 0;
      average = parseFloat(fallbackStats.averageRating) || 5.0;
      if (fallbackStats.distribution) {
        breakdown = { ...breakdown, ...fallbackStats.distribution };
      }
    } else {
      const activeStatsReviews = activeReviews;
      count = activeStatsReviews.length;
      let sum = 0;
      activeReviews.forEach(r => {
        const rating = Math.round(parseFloat(r.rating) || 5);
        sum += rating;
        if(breakdown[rating] !== undefined) breakdown[rating]++;
      });
      average = count > 0 ? (sum / count) : 0;
    }
    
    return { count, average, breakdown };
  }, [reviews, reviewStats, hasReviews, fallbackStats, activeReviews]);

  const recommendCount = (stats.breakdown[5] || 0) + (stats.breakdown[4] || 0);
  const recommendPercent = stats.count > 0 ? Math.round((recommendCount / stats.count) * 100) : 100;

  const formatFilterLabel = (val) => {
    const map = {
      "ALL RATINGS": "All Ratings",
      "5 STARS": "5 Stars",
      "4 STARS": "4 Stars",
      "3 STARS": "3 Stars",
      "2 STARS": "2 Stars",
      "1 STAR": "1 Star",
      "FEATURED": "Featured",
      "NEWEST FIRST": "Newest First",
      "HIGHEST RATED": "Highest Rated",
      "LOWEST RATED": "Lowest Rated",
    };
    return map[val] || val;
  };

  return (
    <View style={styles.container}>
      {/* SECTION HEADER */}
      <View style={styles.sectionHeader}>
        <Text style={styles.heading}>Customer Reviews</Text>
        <Text style={styles.subHeading}>
          {stats.count} Verified {stats.count === 1 ? "Review" : "Reviews"}
        </Text>
      </View>

      {/* EXECUTIVE RATING SUMMARY CARD */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryTopRow}>
          <View style={styles.scoreCol}>
            <Text style={styles.averageScore}>{stats.average.toFixed(1)}</Text>
            <View style={styles.averageStars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Ionicons
                  key={star}
                  name="star"
                  size={14}
                  color={star <= Math.round(stats.average) ? "#EAB308" : "#E5E7EB"}
                />
              ))}
            </View>
            <Text style={styles.totalReviewsText}>
              Based on {stats.count} {stats.count === 1 ? "review" : "reviews"}
            </Text>
          </View>

          <View style={styles.barsCol}>
            {[5, 4, 3, 2, 1].map((num) => {
              const count = stats.breakdown[num] || 0;
              const percent = stats.count > 0 ? Math.round((count / stats.count) * 100) : 0;
              return (
                <View key={num} style={styles.progressRow}>
                  <Text style={styles.progressLabel}>{num}★</Text>
                  <View style={styles.progressBarBg}>
                    <View style={[styles.progressBarFill, { width: `${percent}%` }]} />
                  </View>
                  <Text style={styles.progressPercent}>{percent}%</Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.recommendBanner}>
          <Ionicons name="shield-checkmark" size={16} color="#15803D" />
          <Text style={styles.recommendBannerText}>
            <Text style={{ fontWeight: "600", color: "#15803D" }}>{recommendPercent}%</Text>
            {" of buyers recommend this jewelry"}
          </Text>
        </View>
      </View>

      {/* FILTER & SORT PILLS */}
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

      {/* REVIEWS LIST */}
      <View style={styles.reviewsList}>
        {displayReviews.map((review, idx) => (
          <ReviewCard key={review.id || idx} review={review} />
        ))}
      </View>

      {/* VIEW ALL CTA */}
      <View style={styles.actionsContainer}>
        <Pressable
          style={({ pressed }) => [styles.viewAllBtn, pressed && { opacity: 0.9 }]}
          onPress={() => router.push("/reviews")}
        >
          <Text style={styles.viewAllText}>Read All Reviews</Text>
          <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Rating Bottom Sheet */}
      <BottomSheetModal
        ref={ratingSheetRef}
        snapPoints={["62%"]}
        enableDynamicSizing={false}
        enablePanDownToClose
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
              onPress={() => ratingSheetRef.current?.dismiss()}
              accessibilityLabel="Close Drawer"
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
                <Text style={[styles.sheetOptionText, ratingFilter === r && styles.sheetOptionTextActive]}>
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
        enablePanDownToClose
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
              onPress={() => sortSheetRef.current?.dismiss()}
              accessibilityLabel="Close Drawer"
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
                <Text style={[styles.sheetOptionText, sortOrder === s && styles.sheetOptionTextActive]}>
                  {formatFilterLabel(s)}
                </Text>
                {sortOrder === s && <Feather name="check" size={16} color="#FFFFFF" />}
              </Pressable>
            ))}
          </BottomSheetScrollView>
        </View>
      </BottomSheetModal>
    </View>
  );
};

export default CustomerReviews;

const noShadowStyle = {
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
  ...(Platform.OS === "web" ? { boxShadow: "none" } : {}),
};

const styles = createPdpStyleSheet({
  container: {
    backgroundColor: "#FAF7F5",
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 16,
  },
  heading: {
    ...TYPOGRAPHY.h2,
    fontFamily: Platform.OS === "web" ? "Abhaya Libre" : "AbhayaLibre-Bold",
    fontSize: 20,
    lineHeight: 26,
    color: "#270F05",
    ...(Platform.OS === "web" ? { fontWeight: "700" } : {}),
  },
  subHeading: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "500",
    color: "#7A6E68",
  },
  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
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
  averageScore: {
    fontFamily: "Figtree",
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "600",
    color: "#270F05",
    marginBottom: 4,
  },
  averageStars: {
    flexDirection: "row",
    gap: 3,
    marginBottom: 6,
  },
  totalReviewsText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "500",
    color: "#7A6E68",
    textAlign: "center",
  },
  barsCol: {
    flex: 1,
    paddingLeft: 16,
    gap: 5,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  progressLabel: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    fontWeight: "500",
    color: "#5C4B47",
    width: pdpIosValue(24, 4),
  },
  progressBarBg: {
    flex: 1,
    height: 5,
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
  progressPercent: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "500",
    color: "#7A6E68",
    width: pdpIosValue(30, 6),
    textAlign: "right",
  },
  recommendBanner: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F2ECE7",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  recommendBannerText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "400",
    color: "#5C4B47",
  },
  filtersRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  dropdownBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    ...noShadowStyle,
  },
  dropdownText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "500",
    color: "#270F05",
  },
  reviewsList: {
    gap: 12,
    marginBottom: 18,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    ...noShadowStyle,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F5EDE8",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  avatarText: {
    color: "#8C5A4C",
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "600",
  },
  userInfo: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  userName: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#270F05",
    flexShrink: 1,
  },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E6F4EA",
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    gap: 4,
  },
  verifiedText: {
    fontFamily: "Figtree",
    fontSize: 9.5,
    fontWeight: "600",
    color: "#15803D",
  },
  ratingMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  dateText: {
    fontFamily: "Figtree",
    fontSize: 10.5,
    fontWeight: "400",
    color: "#7A6E68",
  },
  reviewTitle: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#270F05",
    marginBottom: 4,
  },
  reviewText: {
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 18,
    color: "#5C4B47",
    fontWeight: "400",
  },
  imageGrid: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  reviewImage: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: "#F9F7F5",
  },
  actionsContainer: {
    alignItems: "center",
  },
  viewAllBtn: {
    backgroundColor: "#8C5A4C",
    width: "100%",
    height: 48,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  viewAllText: {
    color: "#FFFFFF",
    fontFamily: "Figtree",
    fontSize: 14,
    fontWeight: "600",
  },
  sheetBackground: DRAWER_BACKGROUND_STYLE,
  sheetHeader: DRAWER_HEADER_STYLE,
  sheetTitle: DRAWER_TITLE_STYLE,
  sheetClose: DRAWER_CLOSE_STYLE,
  sheetContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    paddingTop: 4,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
    marginBottom: 10,
  },
  sheetOptionActive: {
    backgroundColor: "#8C5A4C",
    borderColor: "#8C5A4C",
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
