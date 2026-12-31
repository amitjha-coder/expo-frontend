import { Feather, Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useIsFocused } from "expo-router";
import { useEffect, useRef, useCallback, useMemo, useState, memo } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Linking,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useFocusStatusBar } from "@/hooks/useFocusStatusBar";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { SIZES } from "@/constants/colors";
import { useAppMenu } from "@/hooks/useAppMenu";
import { pushPageView, pushPromoClick, trackCategoryViewed } from "@/lib/analytics";
import Shimmer from "@/components/Shimmer";

/*
 * Categories tab: split rail.
 * Left rail = the categories from /api/app-menu (dashboard order). Right panel = the selected
 * category's sub-menu (menuData[category.id].sections), laid out per section type:
 * image tiles for styles / shapes / themes, metal swatches for materials, chips for prices.
 * A first "For You" rail item keeps the banners, quick links and services.
 */

const RAIL_WIDTH = 84;
const PANEL_PADDING = 14;
const TILE_GAP = 10;
const NAV_DEBOUNCE_MS = 800;
const FOR_YOU_ID = "__for_you__";

const SOURCE =
  Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web";

/* Helper to capitalize category title properly (e.g., "Bestsellers", "9KT Collection") */
function formatCategoryTitle(title) {
  if (!title) return "";
  const formatted = String(title)
    .trim()
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase());
  return formatted.replace(/\b9kt\b/i, "9KT");
}

/*
 * "View all" collection for a rail category. The menu API gives routes only to link-only
 * categories, so the parent collections are mapped here (each handle checked against
 * /api/collection). A route set in the dashboard always wins.
 */
const CATEGORY_VIEW_ALL = {
  engagementbridalMenu: "/category/engagement-bridal-rings",
  solitaireMenu: "/category/solitaires",
  ringsMenu: "/category/rings",
  earringsMenu: "/category/earrings",
  braceletsMenu: "/category/bracelets",
  necklacesMenu: "/category/necklaces",
  giftingMenu: "/category/gifts",
};

function getCategoryViewAll(category) {
  return category?.route || CATEGORY_VIEW_ALL[category?.id] || null;
}

/*
 * Whether a category has a sub-menu to show in the panel (at least one visible item).
 * Categories without one (New Arrivals, Fast Shipping, 9KT...) are plain links: they appear
 * only as "Shop now" tiles in For You, never as rail items with an empty panel.
 */
function hasSubcategories(menuData, category) {
  const sections = menuData?.[category?.id]?.sections || [];
  return sections.some((s) => (s.items || []).some((i) => i && !i.hideInAppMenu));
}

/* How a section is laid out, from its id / title and its items */
function getSectionKind(section, menuId) {
  const key = `${section?.id || ""} ${section?.title || ""}`.toLowerCase();
  if (key.includes("price")) return "chips";
  if (key.includes("material") || key.includes("metal")) return "swatches";
  const items = section?.items || [];
  const withImage = items.filter((i) => i.image && !i.hideImage).length;
  if (withImage === 0) return "chips";
  // Wide cards only for collection photos; round icon PNGs (e.g. "Shop by Theme") would be cropped
  if (menuId === "collectionsMenu" && !items.some((i) => /\.png(\?|$)/i.test(i.image || ""))) return "wide";
  if (key.includes("shape")) return "shapes";
  return "tiles";
}

/* Metal colour for the material swatches */
function getMetalColor(title = "") {
  const t = String(title).toLowerCase();
  if (t.includes("rose")) return "#E9B7A4";
  if (t.includes("white")) return "#EDEDED";
  if (t.includes("yellow") || t.includes("gold")) return "#E7C873";
  if (t.includes("platinum")) return "#C9CDD2";
  if (t.includes("silver")) return "#D7D9DC";
  if (t.includes("pearl")) return "#F3EEE6";
  return "#D9CFC9";
}

/* Same destination rules as the menu modal: price items carry a Price filter */
function getItemDestination(item) {
  let dest = item?.route;
  if (!dest) return null;
  if (item.minPrice || item.maxPrice) {
    const min = item.minPrice || 0;
    const max = item.maxPrice || "max";
    const initialFilter = JSON.stringify({ Price: [{ label: `${min}-${max}` }] });
    const separator = dest.includes("?") ? "&" : "?";
    dest = `${dest}${separator}initialFilter=${encodeURIComponent(initialFilter)}`;
  }
  return dest;
}

export default function CategoryModal() {
  // Tabs stay mounted, so only the focused tab may own the status bar style
  const isFocused = useIsFocused();
  useFocusStatusBar("dark");
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { menuData, loading } = useAppMenu();
  const panelRef = useRef(null);
  const lastNavTime = useRef(0);
  const [selectedId, setSelectedId] = useState(FOR_YOU_ID);

  const categories = useMemo(
    () => (menuData?.categories || []).filter((c) => c && !c.hideInMenu),
    [menuData]
  );

  useFocusEffect(
    useCallback(() => {
      panelRef.current?.scrollTo?.({ y: 0, animated: false });
    }, [])
  );

  useEffect(() => {
    pushPageView({
      page_name: "Categories",
      location_id: "categories_tab",
      source: SOURCE,
    });
  }, []);

  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.push("/(tabs)");
    }
  };

  const navigate = useCallback((dest) => {
    if (!dest) return;
    const now = Date.now();
    if (now - lastNavTime.current < NAV_DEBOUNCE_MS) return;
    lastNavTime.current = now;
    // Links with a scheme (https:, whatsapp:, tel:) open outside the app; the rest are app routes
    if (/^[a-z][a-z0-9+.-]*:/i.test(dest)) {
      Linking.openURL(dest).catch(() => {});
    } else {
      router.push(dest.startsWith("/") ? dest : `/${dest}`);
    }
  }, []);

  const selectCategory = (category) => {
    const id = category ? String(category.id) : FOR_YOU_ID;
    if (id === selectedId && categories.some((c) => String(c.id) === id)) return;
    if (category) {
      const catMenu = menuData?.[category.id];
      const subItems = Array.isArray(catMenu?.sections)
        ? catMenu.sections.flatMap((s) => s.items || []).filter(Boolean)
        : [];
      const subcategories = subItems.map((it) => it.title).filter(Boolean);
      pushPromoClick({
        creative_name: "Categories Tab Card",
        promo_id: String(category.id || ""),
        promo_name: category.title || "Category",
        location_id: "categories_tab",
        source: SOURCE,
      });
      trackCategoryViewed({
        id: String(category.shopifyId || category.collectionId || category.id || ""),
        title: formatCategoryTitle(category.title || ""),
        productCount: subItems.length,
        subCategoryId: "",
        subcategories,
        source: SOURCE,
      });
    }
    if (id !== selectedId) Haptics.selectionAsync().catch(() => {});
    setSelectedId(id);
    panelRef.current?.scrollTo?.({ y: 0, animated: false });
  };

  const bottomPadding = Math.max(insets.bottom, 16) + (Platform.OS === "ios" ? 116 : 100);
  const panelContentWidth = windowWidth - RAIL_WIDTH - PANEL_PADDING * 2;

  const header = (
    <View style={styles.header}>
      <Text style={styles.title}>Categories</Text>
      <Pressable hitSlop={12} onPress={handleClose} accessibilityLabel="Close Categories">
        <Ionicons name="close-outline" size={26} color="#111111" />
      </Pressable>
    </View>
  );

  if (loading || !menuData) {
    return (
      <View style={styles.safeRoot}>
        {isFocused && <StatusBar style="dark" backgroundColor="#FFFFFF" />}
        <View style={{ height: insets.top, backgroundColor: "#FFFFFF" }} />
        {header}
        <SplitRailSkeleton panelContentWidth={panelContentWidth} />
      </View>
    );
  }

  const railCategories = categories.filter((c) => hasSubcategories(menuData, c));
  // A category removed from the rail while selected falls back to For You
  const selectedCategory =
    selectedId === FOR_YOU_ID ? null : railCategories.find((c) => String(c.id) === selectedId) || null;
  const activeId = selectedCategory ? String(selectedCategory.id) : FOR_YOU_ID;
  const subMenu = selectedCategory ? menuData[selectedCategory.id] : null;
  const railEntries = [
    { key: FOR_YOU_ID, label: "For You", icon: "sparkles-outline", category: null },
    ...railCategories.map((c) => ({
      key: String(c.id),
      label: formatCategoryTitle(c.title),
      image: c.image,
      badge: c.badge,
      category: c,
    })),
  ];
  const selectedRailIndex = railEntries.findIndex((e) => e.key === activeId);

  return (
    <View style={styles.safeRoot}>
      {isFocused && <StatusBar style="dark" backgroundColor="#FFFFFF" />}
      <View style={{ height: insets.top, backgroundColor: "#FFFFFF" }} />
      {header}

      <View style={styles.body}>
        {/* LEFT RAIL */}
        <ScrollView
          style={styles.rail}
          contentContainerStyle={{ paddingBottom: bottomPadding }}
          showsVerticalScrollIndicator={false}
        >
          {/* White backing shows through the rounded corners next to the selected item,
              so the selection reads as one surface with the panel */}
          <View style={styles.railTrack}>
            {railEntries.map((entry, index) => (
              <RailItem
                key={entry.key}
                label={entry.label}
                image={entry.image}
                icon={entry.icon}
                badge={entry.badge}
                selected={index === selectedRailIndex}
                aboveSelected={index === selectedRailIndex - 1}
                belowSelected={index === selectedRailIndex + 1}
                onPress={() => selectCategory(entry.category)}
              />
            ))}
          </View>
        </ScrollView>

        {/* RIGHT PANEL */}
        <ScrollView
          ref={panelRef}
          style={styles.panel}
          contentContainerStyle={[styles.panelContent, { paddingBottom: bottomPadding }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Re-keyed per selection so each switch gets a short fade instead of a hard cut */}
          <Animated.View key={activeId} entering={FadeIn.duration(180)}>
            {selectedCategory ? (
              <CategoryPanel
                category={selectedCategory}
                subMenu={subMenu}
                width={panelContentWidth}
                onNavigate={navigate}
              />
            ) : (
              <ForYouPanel
                menuData={menuData}
                categories={categories}
                width={panelContentWidth}
                onNavigate={navigate}
                onSelectCategory={selectCategory}
              />
            )}
          </Animated.View>
        </ScrollView>
      </View>
    </View>
  );
}

/* ================= RAIL ================= */

const RailItem = memo(function RailItem({
  label,
  image,
  icon,
  badge,
  selected,
  aboveSelected,
  belowSelected,
  onPress,
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.railItem,
        aboveSelected && styles.railItemAbove,
        belowSelected && styles.railItemBelow,
        selected && styles.railItemSelected,
        pressed && !selected && styles.railItemPressed,
      ]}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      {selected && <View style={styles.railIndicator} />}
      <View style={[styles.railIconWrap, selected && styles.railIconWrapSelected]}>
        {image ? (
          <Image source={{ uri: image }} style={styles.railImage} contentFit="contain" transition={150} />
        ) : (
          <Ionicons name={icon || "grid-outline"} size={20} color={selected ? UI.brand : UI.icon} />
        )}
      </View>
      <Text
        style={[styles.railLabel, selected && styles.railLabelSelected]}
        numberOfLines={2}
        maxFontSizeMultiplier={1.15}
      >
        {label}
      </Text>
      {badge ? (
        <View style={styles.railBadge}>
          <Text style={styles.railBadgeText} numberOfLines={1}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
});

/* ================= CATEGORY PANEL ================= */

function CategoryPanel({ category, subMenu, width, onNavigate }) {
  const title = formatCategoryTitle(subMenu?.title || category.title);
  const viewAll = getCategoryViewAll(category);
  const sections = (subMenu?.sections || [])
    .map((s) => ({ ...s, items: (s.items || []).filter((i) => i && !i.hideInAppMenu) }))
    .filter((s) => s.items.length > 0);

  const openItem = (item, section) => {
    const dest = getItemDestination(item);
    if (!dest) return;
    pushPromoClick({
      creative_name: "Categories Tab Item",
      promo_id: String(item.id || item.route || ""),
      promo_name: item.title || "Menu Item",
      promo_position: section?.title || "",
      location_id: "categories_tab",
      source: SOURCE,
    });
    onNavigate(dest);
  };

  return (
    <View>
      {/* Category banner, only when it opens a collection (none for Collections, More Jewelry) */}
      {viewAll ? (
        <Pressable
          onPress={() => openItem({ id: category.id, title: category.title, route: viewAll })}
          style={({ pressed }) => [styles.hero, pressed && styles.heroPressed]}
          accessibilityRole="link"
          accessibilityLabel={`View all ${title}`}
        >
          <View style={styles.heroText}>
            <Text style={styles.heroTitle} numberOfLines={2} maxFontSizeMultiplier={1.2}>{title}</Text>
            <View style={styles.heroLinkRow}>
              <Text style={styles.heroLink} maxFontSizeMultiplier={1.2}>{sections.length > 0 ? "View all" : "Shop now"}</Text>
              <Ionicons name="arrow-forward" size={12} color={UI.brand} />
            </View>
          </View>
          {category.image ? (
            <Image source={{ uri: category.image }} style={styles.heroImage} contentFit="contain" transition={150} />
          ) : null}
        </Pressable>
      ) : null}

      {sections.map((section, index) => (
        <SubSection
          first={!viewAll && index === 0}
          key={String(section.id || section.title)}
          section={section}
          menuId={String(category.id)}
          width={width}
          onPressItem={(item) => openItem(item, section)}
        />
      ))}
    </View>
  );
}

function SectionHeader({ title }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle} numberOfLines={1} maxFontSizeMultiplier={1.2}>{title}</Text>
      <View style={styles.sectionRule} />
    </View>
  );
}

function SubSection({ section, menuId, width, first, onPressItem }) {
  const kind = getSectionKind(section, menuId);

  return (
    <View style={[styles.section, first && styles.sectionFirst]}>
      {section.title ? <SectionHeader title={section.title} /> : null}

      {kind === "chips" && (
        <View style={styles.chipWrap}>
          {section.items.map((item, i) => (
            <Pressable
              key={`${item.route || item.title}-${i}`}
              onPress={() => onPressItem(item)}
              style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
            >
              <Text style={styles.chipText} numberOfLines={1}>{item.title}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {kind === "swatches" && (
        <View style={styles.chipWrap}>
          {section.items.map((item, i) => (
            <Pressable
              key={`${item.route || item.title}-${i}`}
              onPress={() => onPressItem(item)}
              style={({ pressed }) => [styles.chip, styles.swatchChip, pressed && styles.chipPressed]}
            >
              <View style={[styles.swatchDot, { backgroundColor: getMetalColor(item.title) }]} />
              <Text style={styles.chipText} numberOfLines={1}>{item.title}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {(kind === "tiles" || kind === "shapes" || kind === "wide") && (
        <TileGrid
          items={section.items}
          columns={kind === "wide" ? 2 : kind === "shapes" ? 4 : 3}
          width={width}
          wide={kind === "wide"}
          onPressItem={onPressItem}
        />
      )}
    </View>
  );
}

/* compact: tightly cropped category shots, shown smaller on a soft fill (For You grids) */
function TileGrid({ items, columns, width, wide, compact, onPressItem }) {
  const tileWidth = Math.floor((width - TILE_GAP * (columns - 1)) / columns);
  return (
    <View style={styles.tileGrid}>
      {items.map((item, i) => {
        const hasImage = Boolean(item.image && !item.hideImage);
        return (
          <Pressable
            key={`${item.route || item.title}-${i}`}
            onPress={() => onPressItem(item)}
            style={({ pressed }) => [{ width: tileWidth }, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel={item.title}
          >
            <View style={[styles.tile, wide && styles.tileWide, compact && styles.tileCompact]}>
              {hasImage ? (
                <Image
                  source={{ uri: item.image }}
                  style={wide ? styles.tileImageWide : compact ? styles.tileImageCompact : styles.tileImage}
                  contentFit={wide ? "cover" : "contain"}
                  transition={150}
                />
              ) : (
                <Ionicons name="diamond-outline" size={18} color="#9CA3AF" />
              )}
            </View>
            <Text style={styles.tileLabel} numberOfLines={2} maxFontSizeMultiplier={1.15}>
              {item.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ================= FOR YOU PANEL ================= */

function ForYouPanel({ menuData, categories, width, onNavigate, onSelectCategory }) {
  const { banners, services } = menuData;
  const horizontal = Array.isArray(banners?.horizontal) ? banners.horizontal.filter((b) => b?.image) : [];
  // Categories that open a product list directly (no sub-menu): New Arrivals, Fast Shipping, 9KT
  const quickLinks = categories.filter((c) => c.route && !hasSubcategories(menuData, c));
  const browse = categories.filter((c) => hasSubcategories(menuData, c));
  const bannerWidth = Math.round(width * 0.92);

  return (
    <View>
      {horizontal.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={bannerWidth + TILE_GAP}
          decelerationRate="fast"
          contentContainerStyle={{ gap: TILE_GAP }}
          style={styles.bannerScroller}
        >
          {horizontal.map((item) => (
            <Pressable
              key={String(item.id)}
              style={({ pressed }) => [pressed && { opacity: 0.92 }]}
              onPress={() => {
                pushPromoClick({
                  creative_name: "Categories Tab Banner",
                  promo_id: String(item.id || ""),
                  promo_name: item.cta || "Banner",
                  location_id: "categories_tab",
                  source: SOURCE,
                });
                onNavigate(item.cta);
              }}
            >
              <Image
                source={{ uri: item.image }}
                style={[styles.bannerImage, { width: bannerWidth }]}
                contentFit="cover"
                transition={200}
              />
            </Pressable>
          ))}
        </ScrollView>
      )}

      {quickLinks.length > 0 && (
        <View style={styles.section}>
          <SectionHeader title="Shop now" />
          <TileGrid
            items={quickLinks.map((c) => ({ id: c.id, title: formatCategoryTitle(c.title), image: c.image, route: c.route }))}
            columns={3}
            compact
            width={width}
            onPressItem={(item) => {
              pushPromoClick({
                creative_name: "Categories Tab Card",
                promo_id: String(item.id || ""),
                promo_name: item.title || "Category",
                location_id: "categories_tab",
                source: SOURCE,
              });
              onNavigate(item.route);
            }}
          />
        </View>
      )}

      {browse.length > 0 && (
        <View style={styles.section}>
          <SectionHeader title="Browse categories" />
          {/* Image tiles; a tap opens that category in the rail (no navigation) */}
          <TileGrid
            items={browse.map((c) => ({ id: c.id, title: formatCategoryTitle(c.title), image: c.image, category: c }))}
            columns={3}
            compact
            width={width}
            onPressItem={(item) => onSelectCategory(item.category)}
          />
        </View>
      )}

      {banners?.single?.image ? (
        <Pressable
          style={({ pressed }) => [styles.singleBannerWrap, pressed && { opacity: 0.92 }]}
          onPress={() => onNavigate(banners.single.cta)}
        >
          <Image
            source={{ uri: banners.single.image }}
            style={styles.singleBanner}
            contentFit="cover"
            transition={200}
          />
        </Pressable>
      ) : null}

      {Array.isArray(services) && services.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title="Services" />
          <View style={styles.servicesList}>
            {services.map((s, idx) => (
              <Pressable
                key={String(s.id || idx)}
                style={({ pressed }) => [
                  styles.serviceRow,
                  idx < services.length - 1 && styles.serviceRowDivider,
                  pressed && { opacity: 0.8 },
                ]}
                onPress={() => {
                  pushPromoClick({
                    creative_name: "Categories Tab Service",
                    promo_id: String(s.id || ""),
                    promo_name: s.title || "Service",
                    location_id: "categories_tab",
                    source: SOURCE,
                  });
                  if (s.cta) onNavigate(s.cta);
                }}
              >
                <View style={styles.serviceIcon}>{getServiceIcon(s.icon)}</View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.serviceTitle} numberOfLines={1}>{s.title}</Text>
                  {s.description ? (
                    <Text style={styles.serviceDesc} numberOfLines={2}>{s.description}</Text>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={16} color={UI.chevron} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/* ================= SKELETON ================= */

function SplitRailSkeleton({ panelContentWidth }) {
  const tile = Math.floor((panelContentWidth - TILE_GAP * 2) / 3);
  return (
    <View style={styles.body}>
      <View style={[styles.rail, { paddingTop: 6 }]}>
        {Array.from({ length: 8 }).map((_, i) => (
          <View key={i} style={{ alignItems: "center", paddingVertical: 11, gap: 6 }}>
            <Shimmer width={48} height={48} radius={14} delay={i * 60} />
            <Shimmer width={48} height={9} radius={4} delay={i * 60} />
          </View>
        ))}
      </View>
      <View style={[styles.panel, styles.panelContent]}>
        <Shimmer width="100%" height={76} radius={14} />
        <View style={{ marginTop: 22 }}>
          <Shimmer width={110} height={11} radius={4} />
          <View style={[styles.tileGrid, { marginTop: 12 }]}>
            {Array.from({ length: 6 }).map((_, i) => (
              <View key={i} style={{ width: tile, gap: 6 }}>
                <Shimmer width="100%" radius={12} delay={i * 60} style={{ aspectRatio: 1 }} />
                <Shimmer width={tile * 0.7} height={9} radius={4} delay={i * 60} />
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

/* Service icons: one monochrome line set, so the list reads as part of the screen */
function getServiceIcon(type) {
  const color = CART_INK.primary;
  switch (type) {
    case "whatsapp":
      return <Ionicons name="logo-whatsapp" size={19} color={color} />;
    case "vault":
      return <Ionicons name="diamond-outline" size={19} color={color} />;
    case "video":
      return <Feather name="video" size={18} color={color} />;
    case "store":
      return <Ionicons name="storefront-outline" size={19} color={color} />;
    default:
      return <Ionicons name="sparkles-outline" size={19} color={color} />;
  }
}

/*
 * Palette: white page, cool greys (no cream), brand brown (#594340) as the one accent.
 * Headings use the brand serif (Abhaya Libre) like Home; everything else is Figtree.
 */
const UI = {
  brand: CART_INK.brand, // rail selection bar, "View all", badges
  banner: "#F4F5F7", // category banner
  railBg: "#F4F5F7",
  surface: "#F6F7F9", // image placeholders while photos load
  fill: "#FAFAFA", // chips, services list (no borders)
  pressed: "#EEF0F3",
  border: "#E4E6EA",
  ink: CART_INK.primary, // #270F05: headings and labels
  label: "#3F3F46", // rail labels
  muted: "#6B7280", // descriptions
  icon: "#4B5563",
  chevron: "#9CA3AF",
};

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? 10 : 8,
    paddingBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: UI.border,
  },
  title: {
    ...CART_TYPE.pageTitle,
  },
  body: {
    flex: 1,
    flexDirection: "row",
  },

  /* Rail */
  rail: {
    width: RAIL_WIDTH,
    flexGrow: 0,
    backgroundColor: UI.railBg,
  },
  railItem: {
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : null),
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 10,
    paddingHorizontal: 6,
    position: "relative",
    backgroundColor: UI.railBg,
  },
  railTrack: {
    backgroundColor: "#FFFFFF",
  },
  railItemAbove: {
    borderBottomRightRadius: 14,
  },
  railItemBelow: {
    borderTopRightRadius: 14,
  },
  railIndicator: {
    position: "absolute",
    left: 0,
    top: 14,
    bottom: 14,
    width: 3,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: UI.brand,
  },
  railItemSelected: {
    backgroundColor: "#FFFFFF",
  },
  railItemPressed: {
    backgroundColor: UI.pressed,
  },
  railIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  railIconWrapSelected: {
    backgroundColor: UI.railBg,
  },
  railImage: {
    width: 40,
    height: 40,
  },
  railLabel: {
    fontFamily: "Figtree",
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "500",
    color: UI.label,
    textAlign: "center",
    marginTop: 5,
  },
  railLabelSelected: {
    fontWeight: "600",
    color: CART_INK.primary,
  },
  railBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: UI.brand,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  railBadgeText: {
    fontFamily: "Figtree",
    fontSize: 8.5,
    fontWeight: "600",
    letterSpacing: 0.3,
    color: "#FFFFFF",
  },

  /* Panel */
  panel: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  panelContent: {
    paddingHorizontal: PANEL_PADDING,
    paddingTop: 16,
  },
  hero: {
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : null),
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UI.banner,
    borderRadius: 14,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 8,
    minHeight: 80,
  },
  heroPressed: {
    opacity: 0.9,
  },
  heroText: {
    flex: 1,
    paddingRight: 8,
  },
  heroTitle: {
    fontFamily: "Figtree",
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "600",
    color: UI.ink,
  },
  heroLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginTop: 5,
  },
  heroLink: {
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    letterSpacing: 0.2,
    color: UI.brand,
  },
  heroImage: {
    width: 64,
    height: 64,
  },
  section: {
    marginTop: 20,
  },
  sectionRule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: UI.border,
  },
  sectionFirst: {
    marginTop: 0,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: SIZES.headingFont,
    fontWeight: SIZES.sectionWeight,
    fontSize: 17,
    lineHeight: 22,
    color: UI.ink,
    flexShrink: 1,
  },

  /* Tiles */
  tileGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: TILE_GAP,
    rowGap: 16,
  },
  tile: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: "#FFFFFF", // no fill: product images carry their own white background
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  tileWide: {
    // Collection photos are square (810x810): a 1:1 frame shows the whole shot, no crop
    backgroundColor: UI.surface,
  },
  tileImage: {
    width: "76%",
    height: "76%",
  },
  tileCompact: {
    backgroundColor: "#FFFFFF", // no tile fill: images sit on white
  },
  tileImageCompact: {
    width: "66%",
    height: "66%",
  },
  tileImageWide: {
    width: "100%",
    height: "100%",
  },
  tileLabel: {
    fontFamily: "Figtree",
    fontSize: 11.5,
    lineHeight: 14,
    fontWeight: "500",
    color: UI.ink,
    textAlign: "center",
    marginTop: 5,
  },

  /* Chips and swatches */
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: UI.fill,
  },
  chipPressed: {
    backgroundColor: UI.pressed,
  },
  chipText: {
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: UI.ink,
  },
  swatchChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingLeft: 9,
  },
  swatchDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.18)",
  },

  /* For You */
  bannerScroller: {
    marginRight: -PANEL_PADDING,
  },
  bannerImage: {
    aspectRatio: 2 / 1,
    borderRadius: 12,
    backgroundColor: UI.surface,
  },
  singleBannerWrap: {
    marginTop: 20,
  },
  singleBanner: {
    width: "100%",
    aspectRatio: 16 / 7,
    borderRadius: 12,
    backgroundColor: UI.surface,
  },
  servicesList: {
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: UI.fill,
  },
  serviceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
  },
  serviceRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: UI.border,
  },
  serviceIcon: {
    width: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  serviceTitle: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: "600",
    color: CART_INK.primary,
  },
  serviceDesc: {
    fontFamily: "Figtree",
    fontSize: 11,
    lineHeight: 15,
    color: UI.muted,
    marginTop: 2,
  },
});
