import { useAppMenu } from "@/hooks/useAppMenu";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { memo, useRef, useState } from "react";
import { Platform, Dimensions,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View, } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { pushPageView, pushPromoClick } from "@/lib/analytics";
import Shimmer from "@/components/Shimmer";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const H_PADDING = 16;
const GAP = 16;

/* ================= IMAGE HELPERS ================= */

function getImageSource(source) {
  if (!source) return null;
  return { uri: source };
}

/* ================= ROOT ================= */

// Same animated, warm-toned placeholder as the rest of the app.
function SkeletonBox({ width, height, radius = 12 }) {
  return <Shimmer width={width} height={height} radius={radius} />;
}

// Mirrors the real screen: header (padding 16, 22px back chevron, 6 gap, 16px title),
// then sections (uppercase 12px title + 12 below) of square image cards (radius 12,
// title 12 below). The collections menu uses 2 columns with the title on the image.
function SubCategorySkeleton({ isCollectionsMenu = false }) {
  const columns = isCollectionsMenu ? 2 : 3;
  const cardWidth = getCardWidth(columns);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <SkeletonBox width={22} height={22} radius={11} />
        <SkeletonBox width={120} height={16} radius={6} />
      </View>

      {[0, 1].map((s) => (
        <View key={s} style={styles.section}>
          <View style={{ height: 15, justifyContent: "center", marginBottom: 12 }}>
            <SkeletonBox width={110} height={11} radius={5} />
          </View>
          <View style={[styles.grid, isCollectionsMenu && styles.collectionsGrid]}>
            {[...Array(isCollectionsMenu ? 4 : 6)].map((_, i) =>
              isCollectionsMenu ? (
                <View key={i} style={{ width: "47.5%" }}>
                  <Shimmer width="100%" radius={18} delay={i * 80} style={{ aspectRatio: 1 }} />
                </View>
              ) : (
                <View key={i} style={{ width: cardWidth, alignItems: "center", gap: 12 }}>
                  <Shimmer width="100%" radius={12} delay={i * 80} style={{ aspectRatio: 1 }} />
                  <Shimmer width={cardWidth * 0.7} height={12} radius={5} delay={i * 80} />
                </View>
              )
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

export default function SubCategoryModal() {
  const { id } = useLocalSearchParams();
  const { menuData, loading } = useAppMenu();
  const categoryData = menuData ? menuData[id] : null;

  const [visibleSections, setVisibleSections] = useState(new Set());

  // 📊 Analytics: Page View
  useState(() => {
    pushPageView({
      page_name: `Menu - ${id || "Modal"}`,
      location_id: "menu_modal",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  });

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    setVisibleSections((prev) => {
      const next = new Set(prev);
      viewableItems.forEach((v) => next.add(v.item.id));
      return next;
    });
  }).current;

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
        <SubCategorySkeleton isCollectionsMenu={id === "collectionsMenu"} />
      </SafeAreaView>
    );
  }

  if (!categoryData) {
    return (
      <SafeAreaView style={styles.center}>
        <Text>Category not found</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={styles.container}>
        {/* HEADER */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={22} />
          </Pressable>
          <Text style={styles.title}>{categoryData.title}</Text>
        </View>

        <FlatList
          data={categoryData.sections}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={{ itemVisiblePercentThreshold: 20 }}
          renderItem={({ item }) => (
            <Section
              section={item}
              isVisible={visibleSections.has(item.id)}
              isCollectionsMenu={id === "collectionsMenu"}
            />
          )}
        />
      </View>
    </SafeAreaView>
  );
}

/* ================= MEDIA ================= */

function RenderImage({ source, variant = "grid" }) {
  if (!source) return null;

  return (
    <Image
      source={getImageSource(source)}
      style={
        variant === "horizontal"
          ? styles.horizontalImage
          : variant === "card"
            ? styles.cardMainImage
            : styles.cardImage
      }
      contentFit={variant === "grid" ? "contain" : "cover"}
    />
  );
}


/* ================= SECTION ================= */

const Section = memo(({ section, isVisible, isCollectionsMenu }) => {
  if (!isVisible) return <View style={{ height: 180 }} />;

  const visibleItems = section.items.filter(item => !item.hideInAppMenu);
  if (visibleItems.length === 0) return null;

  const layout = getLayoutType(section.id);
  const allItemsHaveImages = visibleItems.every((item) => item.image && !item.hideImage);
  const columns = isCollectionsMenu ? 2 : allItemsHaveImages ? 3 : getColumns(layout);
  const cardWidth = getCardWidth(columns);

  const handleNavigation = (item) => {
    if (!item.route) return;
    pushPromoClick({
      creative_name: "menu modal item",
      promo_id: String(item.id || item.route || ""),
      promo_name: item.title || item.name || "Menu Item",
      location_id: "menu_modal",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    let dest = item.route;
    if (item.minPrice || item.maxPrice) {
      const min = item.minPrice || 0;
      const max = item.maxPrice || "max";
      const initialFilter = JSON.stringify({ Price: [{ label: `${min}-${max}` }] });
      const separator = dest.includes('?') ? '&' : '?';
      dest = `${dest}${separator}initialFilter=${encodeURIComponent(initialFilter)}`;
    }
    router.push(dest);
  };

  return (
    <View style={[
      styles.section,
      layout === "HORIZONTAL" && styles.horizontalSection,
    ]}>
      {Boolean(section.title) && (
        <Text style={[styles.sectionTitle, layout === "HORIZONTAL" && styles.horizontalSectionTitle]}>{section.title}</Text>
      )}

      {/* ===== HORIZONTAL SECTION ===== */}
      {layout === "HORIZONTAL" && (
        <FlatList
          data={visibleItems}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(_, i) => i.toString()}
          contentContainerStyle={styles.horizontalList}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleNavigation(item)}
            >
              <View style={styles.horizontalCard}>
                {!item.hideImage && <RenderImage source={item.image} variant="horizontal" />}
              </View>
              {!!item.title && <Text style={styles.horizontalText}>{item.title}</Text>}
              {!!item.subtitle && <Text style={[styles.horizontalText, { fontSize: 13, paddingTop: 0, color: "#666" }]}>{item.subtitle}</Text>}
            </Pressable>
          )}
        />
      )}

      {/* ===== GRID SECTION ===== */}
      {layout !== "HORIZONTAL" && (
        <View style={[styles.grid, isCollectionsMenu && styles.collectionsGrid]}>
          {visibleItems.map((item, index) => {
            const hasImage = Boolean(item.image && !item.hideImage);
            const itemStyle = [
              styles.card,
              { width: cardWidth },
              !isCollectionsMenu && { width: cardWidth }, // normal categories
              hasImage && styles.imageCard,
              isCollectionsMenu && styles.collectionCard,
            ];

            return (
              <Pressable
                key={index}
                style={itemStyle}
                onPress={() => handleNavigation(item)}
              >
                {hasImage ? (
                  <>
                    <View style={styles.imageCardInner}>
                      <RenderImage source={item.image} variant="card" />

                      {isCollectionsMenu && (
                        <View style={styles.imageOverlay}>
                          <Text style={styles.imageOverlayText}>
                            {item.title}
                          </Text>
                          {!!item.subtitle && <Text style={[styles.imageOverlayText, { fontSize: 12, fontWeight: 'normal', marginTop: 2 }]}>{item.subtitle}</Text>}
                        </View>
                      )}
                    </View>

                    {!isCollectionsMenu && (
                      <>
                        <Text style={styles.cardText}>{item.title}</Text>
                        {!!item.subtitle && <Text style={[styles.cardText, { fontSize: 12, color: "#666", marginTop: -6 }]}>{item.subtitle}</Text>}
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <Text style={styles.cardText}>{item.title}</Text>
                    {!!item.subtitle && <Text style={[styles.cardText, { fontSize: 12, color: "#666", marginTop: -6 }]}>{item.subtitle}</Text>}
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
});


/* ================= HELPERS ================= */

function getLayoutType(id) {
  if (["new-arrivals", "trending", "gifts", "price"].includes(id)) return "GRID_2";
  if (id === "horizontalBanner") return "HORIZONTAL";
  if (["shop-by-style", "shopbyshape"].includes(id)) return "GRID_4";
  if (id === "shopbymaterial") return "GRID_3";
  return "GRID_2";
}

function getColumns(layout, isCollectionsMenu = false) {
  if (isCollectionsMenu) return 2;

  // Phones (≤ 414px)
  if (SCREEN_WIDTH < 414) {
    if (layout === "GRID_4") return 3;
    if (layout === "GRID_3") return 3;
    return 2;
  }

  // Small tablets / large phones
  if (SCREEN_WIDTH < 768) {
    if (layout === "GRID_4") return 4;
    if (layout === "GRID_3") return 3;
    return 2;
  }

  // Tablets
  if (layout === "GRID_4") return 4;
  if (layout === "GRID_3") return 3;
  return 2;
}


function getCardWidth(columns) {
  const totalGap = GAP * (columns - 1);
  const usableWidth = SCREEN_WIDTH - H_PADDING * 2 - totalGap;
  return Math.floor(usableWidth / columns);
}


/* ================= STYLES ================= */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 6,
  },

  title: { fontSize: 16, fontWeight: "600" },

  section: {
    paddingHorizontal: H_PADDING,
    marginBottom: 28,
  },

  horizontalSection: {
    paddingHorizontal: 0,
  },

  sectionTitle: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 12,
    letterSpacing: 1,
    textTransform: 'uppercase'
  },
  horizontalSectionTitle: {
    paddingHorizontal: 16,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GAP,
  },

  card: {
    backgroundColor: "#f7f7f7",
    borderRadius: 12,
    paddingVertical: Platform.OS === 'ios' ? 18 : 14,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },

  cardText: {
    fontSize: 14,
    textAlign: "center",
  },

  cardImage: {
    width: 26,
    height: 26,
    marginBottom: 6,
  },

  imageCard: {
    padding: 0,
    backgroundColor: "#fff",
    overflow: "hidden",
  },
  collectionsGrid: {
    justifyContent: "space-between",
    rowGap: 10,
  },

  collectionCard: {
    width: "47.5%",
    backgroundColor: "#fff",
    borderRadius: 18,
    overflow: "hidden",
    paddingVertical: 0,
    paddingHorizontal: 0,
  },

  imageCardInner: {
    width: "100%",
    aspectRatio: 1,
    overflow: "hidden",
    backgroundColor: "#fff",
  },

  cardMainImage: {
    width: "100%",
    height: "100%",
  },

  imageOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 10,
    backgroundColor: "rgba(0,0,0,0.32)",
  },

  imageOverlayText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  /* ===== HORIZONTAL ===== */
  horizontalList: {
    gap: 14,
    paddingHorizontal: 16,
  },

  horizontalCard: {
    width: SCREEN_WIDTH * .8,
    height: SCREEN_WIDTH / 2.24,
    borderRadius: 16,
    overflow: "hidden",
  },

  horizontalImage: {
    width: "100%",
    height: "100%",
  },

  horizontalText: {
    padding: 12,
    fontSize: 16,
    fontWeight: "500",
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
