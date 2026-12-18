import React, { useCallback, useRef, useState, useMemo, useEffect } from "react";
import { View, Pressable, Text, ScrollView, Platform, Share, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import Carousel from "react-native-reanimated-carousel";
import Animated, { interpolate, useSharedValue, useAnimatedStyle, withSpring, runOnJS } from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { Ionicons } from "@expo/vector-icons";
import { ViewSimilarIcon } from "./HeaderIcons";
import VideoSlide from "./VideoSlide";
import GlassSurface from "./GlassSurface";
import ImageViewing from "./ImageViewingWrapper";
import { pushPromoClick } from "@/lib/analytics";
import { createPdpStyleSheet, pdpIosValue } from "@/utils/pdpStyles";

/* ================= DESIGN TOKENS (PDP media gallery) ================= */
// Square stage (height = screen width) + "contain" fit: product shots are 1:1,
// so they fill the stage edge to edge and are never cropped.
export const GALLERY_ASPECT = 1;
export const THUMB_SIZE = 60;
const THUMB_GAP = 10;
const THUMB_EDGE = 16;
const OVERLAY_INSET = 12;

// Text colours follow the PDP price block so gallery + price read as one design.
const INK = "#181413"; // price ink
const INK_SOFT = "#4A3B39"; // COLORS.secondary
const INK_MUTED = "#71717A"; // tax / strike-through grey
const SHIP_GREEN = "#2F7550";
const HAIRLINE = "rgba(24, 20, 19, 0.08)";
const STAGE_BG = "#F6F4F2";
const STAR_GOLD = "#F2B01E";
// Pills keep their shape when the system text size is raised.
const TEXT_SCALE_CAP = 1.2;
// Overlay chips (badges, capsule, rating, counter) are frosted glass — see GlassSurface. No shadows.

/* ================= HELPERS ================= */
function formatCdnUrl(url) {
  if (!url || typeof url !== "string") return url;
  return url.replace("https://www.lucirajewelry.com", "https://luciraonline.myshopify.com").replace("http://www.lucirajewelry.com", "https://luciraonline.myshopify.com");
}

const getOptimizedUrl = (url, width = 400) => {
  if (!url) return null;
  const encoded = encodeURI(url);
  if (encoded.includes("cdn.shopify.com")) {
    return encoded.includes("?") ? `${encoded}&width=${width}` : `${encoded}?width=${width}`;
  }
  return encoded;
};

const isVideoMedia = (m) => {
  const t = m?.mediaContentType || m?.type;
  return t === "VIDEO" || t === "EXTERNAL_VIDEO";
};

const getImageUrl = (m) => m?.url || m?.image?.url || null;
const getVideoPosterUrl = (m) => m?.preview || m?.previewImage?.url || null;
const getVideoSourceUrl = (m) => m?.sources?.find((s) => s.format === "mp4")?.url || m?.url;
const getMediaKey = (m, index) => (getVideoSourceUrl(m) || getImageUrl(m) || `media-${index}`).split("?")[0];

// 124 -> "124", 1240 -> "1.2k"
const formatCount = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(n));

const formatDuration = (seconds) => {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/* ================= BADGES ("Ships in 24 hrs", "New arrival") ================= */
const FAST_SHIP_RE = /fast\s*-?\s*ship|faster\s*deliver|ships?\s*in\s*24/i;
const SHIP_BADGE = { key: "ships-24", text: "Ships in 24 hrs", tone: "ship" };

// "New Arrival" -> "New arrival" (keeps acronyms such as "LGD" intact)
const toSentenceCase = (label) =>
  label
    .split(/\s+/)
    .map((word, i) => {
      if (i === 0) return word.charAt(0).toUpperCase() + word.slice(1);
      return /^[A-Z][a-z]+$/.test(word) ? word.toLowerCase() : word;
    })
    .join(" ");

// `allowShipBadge` is false for made-to-order variants: "Ships in 24 hrs" only applies to stock.
export const buildGalleryBadges = (labels = [], tags = [], { allowShipBadge = true } = {}) => {
  const tagList = Array.isArray(tags) ? tags : typeof tags === "string" ? tags.split(",") : [];
  const badges = [];
  const seen = new Set();
  const add = (badge) => {
    if (seen.has(badge.key)) return;
    seen.add(badge.key);
    badges.push(badge);
  };

  if (allowShipBadge && tagList.some((t) => FAST_SHIP_RE.test(String(t)))) add(SHIP_BADGE);

  (Array.isArray(labels) ? labels : []).forEach((raw) => {
    const label = String(raw || "").trim();
    if (!label) return;
    if (FAST_SHIP_RE.test(label)) {
      if (allowShipBadge) add(SHIP_BADGE);
    } else add({ key: label.toLowerCase(), text: toSentenceCase(label), tone: "default" });
  });

  // The shipping promise always leads, then whatever merchandising label comes next.
  badges.sort((a, b) => (a.tone === "ship" ? -1 : 0) - (b.tone === "ship" ? -1 : 0));
  return badges.slice(0, 2);
};

/* ================= SLIDES ================= */
const AnimatedImage = Animated.createAnimatedComponent(Image);

// Carousel pan config. Module-level (stable identity) on purpose: reanimated-carousel rebuilds its
// pan gesture whenever this callback changes, and a rebuild mid-drag cancels the swipe.
// Offsets match the home HeroSlider: start the swipe after 10px sideways, yield to page scroll after 15px vertical.
const configureGalleryPan = (gesture) => {
  gesture.activeOffsetX([-10, 10]).failOffsetY([-15, 15]);
};

const GalleryImageItem = ({ uri, width, height, onPress }) => {
  const [loaded, setLoaded] = useState(false);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);

  const pinchGesture = Gesture.Pinch()
    .onStart(() => {
      savedScale.value = scale.value;
    })
    .onUpdate((e) => {
      scale.value = Math.max(1, savedScale.value * e.scale);
    })
    .onEnd(() => {
      scale.value = withSpring(1);
      savedScale.value = 1;
    });

  // maxDistance: any real drag fails the tap, and only a successful tap opens the
  // fullscreen viewer, so a short swipe can no longer open it by accident.
  const tapGesture = Gesture.Tap()
    .maxDistance(10)
    .onEnd((_e, success) => {
      if (success && onPress) runOnJS(onPress)();
    });

  const composed = Gesture.Simultaneous(pinchGesture, tapGesture);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    zIndex: scale.value > 1 ? 999 : 1,
  }));

  return (
    <GestureDetector gesture={composed}>
      <Animated.View style={[styles.slide, { width, height }]}>
        {!loaded && (
          <View style={styles.loaderContainer}>
            <Image source={require("@/assets/loader.gif")} style={{ width: 40, height: 40 }} contentFit="contain" />
          </View>
        )}
        <AnimatedImage
          source={{ uri }}
          style={[styles.fill, animatedStyle]}
          contentFit="contain"
          cachePolicy="memory-disk"
          transition={300}
          onLoad={() => setLoaded(true)}
        />
      </Animated.View>
    </GestureDetector>
  );
};

/* ================= THUMBNAIL ================= */
const GalleryThumb = ({ item, index, total, isActive, duration, onPress }) => {
  const isVideo = isVideoMedia(item);
  const thumbUrl = getOptimizedUrl(isVideo ? getVideoPosterUrl(item) : getImageUrl(item), 200);

  const alt = String(item.altText || item.alt || "").toLowerCase();
  let fallbackLabel = "Photo";
  if (item.label) fallbackLabel = item.label;
  else if (alt.includes("model") || alt.includes("mq") || alt.includes("mh")) fallbackLabel = "Model";
  else if (alt.includes("size") || alt.includes("dia")) fallbackLabel = "Size";
  else if (alt.includes("product") || alt.includes("ci") || alt.includes("mv")) fallbackLabel = "Product";

  return (
    <Pressable
      onPress={() => onPress(index)}
      accessibilityRole="button"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={`${isVideo ? "Video" : "Image"} ${index + 1} of ${total}`}
      style={[styles.thumb, isActive && styles.thumbActive]}
    >
      {thumbUrl ? (
        <Image source={{ uri: thumbUrl }} style={styles.fill} contentFit="cover" cachePolicy="memory-disk" transition={150} />
      ) : !isVideo ? (
        <Text style={styles.thumbFallbackText} numberOfLines={1} maxFontSizeMultiplier={TEXT_SCALE_CAP}>
          {fallbackLabel}
        </Text>
      ) : null}

      {isVideo && (
        <>
          <View style={styles.playCircle}>
            <Ionicons name="play" size={12} color={INK_SOFT} style={styles.playGlyph} />
          </View>
          {duration > 0 && (
            <Text style={styles.durationText} maxFontSizeMultiplier={TEXT_SCALE_CAP}>
              {formatDuration(duration)}
            </Text>
          )}
        </>
      )}
    </Pressable>
  );
};

/* ================= GALLERY ================= */
const ProductImageSlider = ({
  media = [],
  activeColor = "",
  activeVariant = null,
  title = "",
  product = null,
  labels = [],
  showShipBadge = true, // false for made-to-order variants
  rating = null, // { average, count } — shown bottom-left when count > 0
  onRatingPress = null,
  onShowSimilar = null,
}) => {
  const { width } = useWindowDimensions();
  const stageHeight = Math.round(width * GALLERY_ASPECT);

  const carouselRef = useRef(null);
  const thumbsRef = useRef(null);
  const [isViewerVisible, setIsViewerVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [durations, setDurations] = useState({});

  // Active slide resets to the first one whenever colour / variant changes.
  const resetKey = `${activeColor}|${activeVariant?.id ?? ""}`;
  const [position, setPosition] = useState({ key: resetKey, index: 0 });
  const rawActiveIndex = position.key === resetKey ? position.index : 0;
  const setActiveIndex = useCallback((index) => setPosition({ key: resetKey, index }), [resetKey]);

  const badges = useMemo(
    () => buildGalleryBadges(labels, product?.tags, { allowShipBadge: showShipBadge }),
    [labels, product?.tags, showShipBadge]
  );
  const ratingCount = Number(rating?.count) || 0;
  const ratingAverage = Number(rating?.average) || 0;

  const handleShare = async () => {
    try {
      if (!product?.handle) return;
      pushPromoClick({
        creative_name: "Product Share",
        promo_id: String(product?.handle || ""),
        promo_name: product?.title || title || "",
        location_id: "pdp",
        source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
      });
      const url = `https://www.lucirajewelry.com/products/${product.handle}`;
      await Share.share({
        message: `Check out ${product.title || title} on Lucira!\n\n${url}`,
        url: url,
      });
    } catch (error) {
      console.log("Share error", error.message);
    }
  };

  // onShowSimilar (PDP's handleShowSimilar) already fires the "View Similar Button" analytics event.
  const handleShowSimilar = () => onShowSimilar?.(product);

  const handleDuration = useCallback((key, seconds) => {
    setDurations((prev) => (prev[key] === seconds ? prev : { ...prev, [key]: seconds }));
  }, []);

  // Move the carousel + thumb strip back to the start when colour / variant changes.
  useEffect(() => {
    carouselRef.current?.scrollTo({ index: 0, animated: false });
    thumbsRef.current?.scrollTo({ x: 0, animated: false });
  }, [resetKey]);

  const sortedMedia = useMemo(() => {
    if (!media || media.length === 0) return [];

    const COLOR_TOKENS = ["white", "yellow", "rose", "plt", "platinum"];
    const ALWAYS_SHOW_CODES = ["mv", "mq-ai", "mq", "mh-ai", "mh", "ci-ai", "ci", "360v", "360°"];

    // Deduplicate by URL to support merging media and images arrays
    const uniqueMedia = [];
    const seenUrls = new Set();
    media.forEach(m => {
      let rawUrl = m.url || m.image?.url || m.previewImage?.url;
      let finalObj = m;
      if (typeof m === 'string') {
        rawUrl = m;
        finalObj = { url: m };
      }
      if (rawUrl) {
        const cleanUrl = rawUrl.split('?')[0].split('&')[0];
        if (seenUrls.has(cleanUrl)) return;
        seenUrls.add(cleanUrl);
      } else if (m.sources && m.sources.length > 0) {
        const sUrl = m.sources[0].url.split('?')[0].split('&')[0];
        if (seenUrls.has(sUrl)) return;
        seenUrls.add(sUrl);
      }
      uniqueMedia.push(finalObj);
    });

    const formattedMedia = uniqueMedia.map(m => {
      const newM = { ...m };
      if (newM.image?.url) newM.url = formatCdnUrl(newM.image.url);
      else if (newM.url) newM.url = formatCdnUrl(newM.url);

      if (newM.previewImage?.url) {
        newM.previewImage = { ...newM.previewImage, url: formatCdnUrl(newM.previewImage.url) };
      }
      if (typeof newM.preview === 'string' && newM.preview) {
        newM.preview = formatCdnUrl(newM.preview);
      }
      if (newM.sources) {
        newM.sources = newM.sources.map(s => ({ ...s, url: formatCdnUrl(s.url) }));
      }
      return newM;
    });

    const getColorFromAlt = (text) => {
      const lower = (text || "").toLowerCase();
      const match = lower.match(/(yellow|white|rose|plt|platinum)[\s-]?(yellow|white|rose|plt|platinum)?/);
      if (match && match[1]) {
        const firstColor = match[1];
        if (firstColor === "platinum") return "plt";
        return firstColor;
      }
      return "";
    };

    const targetColor = getColorFromAlt(activeColor) || (String(activeColor || "").toLowerCase().includes("plt") ? "plt" : String(activeColor || "").toLowerCase());

    const buckets = {
      color: [],
      codes: { mv: [], "mq-ai": [], mq: [], "mh-ai": [], mh: [], "ci-ai": [], ci: [], v360: [] },
      cert: [],
      extras: []
    };

    formattedMedia.forEach(item => {
      const alt = (item.altText || item.alt || "").toLowerCase();
      const itemColor = getColorFromAlt(alt);
      const isAnyColor = COLOR_TOKENS.some(c => alt.includes(c));

      if (alt.includes("cert")) {
        buckets.cert.push(item);
        return;
      }

      const isCodeMatch = ALWAYS_SHOW_CODES.some(code => alt.includes(code));

      if (itemColor === targetColor || (!isAnyColor && isCodeMatch)) {
        if (alt.includes("mv")) buckets.codes.mv.push(item);
        else if (alt.includes("mq-ai")) buckets.codes["mq-ai"].push(item);
        else if (alt.includes("mq")) buckets.codes.mq.push(item);
        else if (alt.includes("mh-ai")) buckets.codes["mh-ai"].push(item);
        else if (alt.includes("mh")) buckets.codes.mh.push(item);
        else if (alt.includes("ci-ai")) buckets.codes["ci-ai"].push(item);
        else if (alt.includes("ci")) buckets.codes.ci.push(item);
        else if (alt.includes("360v") || alt.includes("360°") || alt.includes("360Â°")) buckets.codes.v360.push(item);
        else if (itemColor === targetColor) buckets.color.push(item);
        else buckets.extras.push(item);
      } else if (itemColor === "" && !isAnyColor) {
         buckets.extras.push(item);
      }
    });

    if (activeVariant?.image?.url || activeVariant?.image) {
      const getCompareUrl = (url) => formatCdnUrl(url).split('?')[0].split('&')[0];
      const variantImgUrl = getCompareUrl(activeVariant.image?.url || activeVariant.image);

      let vImg = null;
      let idx = buckets.color.findIndex(m => {
        const mUrl = m.url || m.previewImage?.url;
        return mUrl && getCompareUrl(mUrl) === variantImgUrl;
      });
      if (idx !== -1) {
        vImg = buckets.color.splice(idx, 1)[0];
      } else {
        idx = buckets.extras.findIndex(m => {
          const mUrl = m.url || m.previewImage?.url;
          return mUrl && getCompareUrl(mUrl) === variantImgUrl;
        });
        if (idx !== -1) {
          vImg = buckets.extras.splice(idx, 1)[0];
        }
      }

      if (vImg) {
        buckets.color.unshift(vImg);
      }
    }

    const takeColor = () => buckets.color.shift() || buckets.extras.shift() || null;
    const takeCode = () => {
      for (const key of ["mv", "mq-ai", "mq", "mh-ai", "mh", "ci-ai", "ci", "360v"]) {
        const k = key === "360v" ? "v360" : key;
        if (buckets.codes[k]?.length) return buckets.codes[k].shift();
      }
      return null;
    };

    const slotPattern = [
      "code", "color", "code",
      "color", "color", "code", "code",
      "color", "color", "code", "code",
      "color"
    ];

    const result = [];
    for (const slot of slotPattern) {
      let node = slot === "color" ? takeColor() : takeCode();
      if (node) result.push(node);
    }

    Object.values(buckets.codes).forEach(arr => {
      arr.forEach(node => { if (!result.includes(node)) result.push(node); });
    });
    buckets.color.forEach(node => { if (!result.includes(node)) result.push(node); });
    buckets.extras.forEach(node => { if (!result.includes(node)) result.push(node); });
    buckets.cert.forEach(node => { if (!result.includes(node)) result.push(node); });

    if (result.length === 0 && formattedMedia.length > 0) return [formattedMedia[0]];
    return result;
  }, [media, activeColor, activeVariant]);

  const activeIndex = Math.min(rawActiveIndex, Math.max(0, sortedMedia.length - 1));

  const viewerImages = useMemo(() => {
    return sortedMedia.map((item) => {
      if (isVideoMedia(item)) {
        return {
          type: "video",
          uri: getVideoSourceUrl(item) || "",
          posterUri: getOptimizedUrl(getVideoPosterUrl(item), 200) || "",
        };
      }
      return {
        type: "image",
        uri: getOptimizedUrl(getImageUrl(item), 1200) || "",
      };
    });
  }, [sortedMedia]);

  // Keep the active thumbnail centred in the strip.
  useEffect(() => {
    const x = THUMB_EDGE + activeIndex * (THUMB_SIZE + THUMB_GAP) - (width - THUMB_SIZE) / 2;
    thumbsRef.current?.scrollTo({ x: Math.max(0, x), animated: true });
  }, [activeIndex, width]);

  const goTo = useCallback(
    (index) => {
      setActiveIndex(index);
      carouselRef.current?.scrollTo({ index, animated: true });
    },
    [setActiveIndex]
  );

  const animationStyle = useCallback(
    (value) => {
      "worklet";
      return {
        transform: [
          { translateX: interpolate(value, [-1, 0, 1], [-width, 0, width]) },
          { scale: interpolate(value, [-1, 0, 1], [0.92, 1, 0.92]) },
        ],
      };
    },
    [width]
  );

  /* ---------- Overlays shared by loaded + empty states ---------- */
  const renderBadges = () =>
    badges.length > 0 && (
      <View style={styles.badgeRow}>
        {badges.map((badge) => (
          <GlassSurface key={badge.key} style={styles.badge}>
            <Text
              style={[styles.badgeText, badge.tone === "ship" ? styles.badgeTextShip : null]}
              numberOfLines={1}
              maxFontSizeMultiplier={TEXT_SCALE_CAP}
            >
              {badge.text}
            </Text>
          </GlassSurface>
        ))}
      </View>
    );

  const renderActions = () => (
    <GlassSurface style={styles.actionCapsule}>
      <Pressable
        style={styles.actionBtn}
        onPress={handleShare}
        accessibilityRole="button"
        accessibilityLabel="Share this product"
        hitSlop={4}
      >
        <Ionicons name="share-social-outline" size={18} color={INK} />
      </Pressable>
      {onShowSimilar && (
        <>
          <View style={styles.actionDivider} />
          <Pressable
            style={styles.actionBtn}
            onPress={handleShowSimilar}
            accessibilityRole="button"
            accessibilityLabel="View similar designs"
            hitSlop={4}
          >
            <ViewSimilarIcon width={20} height={15.5} color={INK} strokeWidth={1.3} />
          </Pressable>
        </>
      )}
    </GlassSurface>
  );

  if (!sortedMedia.length) {
    return (
      <View style={[styles.container, { width }]}>
        <View style={[styles.stage, { width, height: stageHeight }]}>
          {renderBadges()}
          {renderActions()}
        </View>
        <View style={[styles.thumbsContent, styles.thumbsStrip]}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={styles.thumb} />
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { width }]}>
      {/* MAIN STAGE */}
      <View style={[styles.stage, { width, height: stageHeight }]}>
        <Carousel
          ref={carouselRef}
          width={width}
          height={stageHeight}
          data={sortedMedia}
          loop={sortedMedia.length > 1}
          enabled={sortedMedia.length > 1}
          customAnimation={animationStyle}
          scrollAnimationDuration={450}
          onConfigurePanGesture={configureGalleryPan}
          onSnapToItem={(index) => setActiveIndex(index)}
          renderItem={({ item, index }) => {
            if (isVideoMedia(item)) {
              const key = getMediaKey(item, index);
              return (
                <Pressable
                  style={[styles.slide, { width, height: stageHeight }]}
                  onPress={() => {
                    setViewerIndex(index);
                    setIsViewerVisible(true);
                  }}
                >
                  <VideoSlide
                    source={getVideoSourceUrl(item)}
                    isActive={index === activeIndex && !isViewerVisible}
                    onDuration={(seconds) => handleDuration(key, seconds)}
                  />
                </Pressable>
              );
            }

            return (
              <GalleryImageItem
                uri={getOptimizedUrl(getImageUrl(item), 1000)}
                width={width}
                height={stageHeight}
                onPress={() => {
                  setViewerIndex(index);
                  setIsViewerVisible(true);
                }}
              />
            );
          }}
        />

        {/* TOP LEFT: Ships in 24 hrs / New arrival */}
        {renderBadges()}

        {/* TOP RIGHT: share + view similar capsule */}
        {renderActions()}

        {/* BOTTOM LEFT: ★ 4.8 (124) */}
        {ratingCount > 0 && (
          <GlassSurface style={styles.rating}>
            <Pressable
              style={styles.ratingPress}
              onPress={onRatingPress || undefined}
              disabled={!onRatingPress}
              accessibilityRole={onRatingPress ? "button" : "text"}
              accessibilityLabel={`Rated ${ratingAverage.toFixed(1)} out of 5 from ${ratingCount} reviews`}
              hitSlop={6}
            >
              <Ionicons name="star" size={12} color={STAR_GOLD} />
              <Text style={styles.ratingText} maxFontSizeMultiplier={TEXT_SCALE_CAP}>
                {ratingAverage.toFixed(1)}
                <Text style={styles.ratingCount}>{` (${formatCount(ratingCount)})`}</Text>
              </Text>
            </Pressable>
          </GlassSurface>
        )}

        {/* BOTTOM RIGHT: 1 / 9 */}
        {sortedMedia.length > 1 && (
          <GlassSurface style={styles.counter}>
            <Text style={styles.counterText} maxFontSizeMultiplier={TEXT_SCALE_CAP}>{`${activeIndex + 1} / ${sortedMedia.length}`}</Text>
          </GlassSurface>
        )}
      </View>

      {/* THUMBNAIL STRIP */}
      <ScrollView
        ref={thumbsRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.thumbsStrip}
        contentContainerStyle={styles.thumbsContent}
      >
        {sortedMedia.map((item, index) => (
          <GalleryThumb
            key={`thumb-${getMediaKey(item, index)}`}
            item={item}
            index={index}
            total={sortedMedia.length}
            isActive={index === activeIndex}
            duration={durations[getMediaKey(item, index)]}
            onPress={goTo}
          />
        ))}
      </ScrollView>

      <ImageViewing
        images={viewerImages}
        imageIndex={viewerIndex}
        visible={isViewerVisible}
        onRequestClose={() => setIsViewerVisible(false)}
        animationType="fade"
      />
    </View>
  );
};

export default ProductImageSlider;

const styles = createPdpStyleSheet({
  container: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  stage: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: STAGE_BG,
  },
  slide: {
    overflow: "hidden",
    backgroundColor: STAGE_BG,
  },
  fill: {
    width: "100%",
    height: "100%",
  },
  // Explicit absolute fill: RN 0.88 native no longer exports StyleSheet.absoluteFillObject
  // (only react-native-web does), so spreading it left the logo stuck at the top on devices.
  loaderContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1,
  },

  /* Badges */
  badgeRow: {
    position: "absolute",
    top: OVERLAY_INSET,
    left: OVERLAY_INSET,
    right: 72, // never run under the action capsule
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    zIndex: 10,
    pointerEvents: "none",
  },
  badge: {
    height: pdpIosValue(23, 3),
    paddingHorizontal: 10,
    borderRadius: 12,
    justifyContent: "center",
  },
  badgeText: {
    fontFamily: "Figtree",
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "500",
    color: INK_SOFT,
    includeFontPadding: false,
  },
  badgeTextShip: {
    color: SHIP_GREEN,
    fontWeight: "600",
  },

  /* Share / similar capsule */
  actionCapsule: {
    position: "absolute",
    top: OVERLAY_INSET,
    right: OVERLAY_INSET,
    width: 44,
    borderRadius: 22,
    alignItems: "center",
    zIndex: 10,
  },
  actionBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  actionDivider: {
    width: 24,
    height: 1,
    backgroundColor: HAIRLINE,
  },

  /* ★ 4.8 (124) rating — mirrors the counter pill on the left */
  rating: {
    position: "absolute",
    left: OVERLAY_INSET,
    bottom: OVERLAY_INSET,
    height: pdpIosValue(24, 4),
    borderRadius: 14,
    overflow: "hidden",
    zIndex: 10,
  },
  ratingPress: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
  },
  ratingText: {
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 15,
    fontWeight: "600",
    color: INK,
    includeFontPadding: false,
    fontVariant: ["tabular-nums"],
  },
  ratingCount: {
    fontWeight: "500",
    color: INK_MUTED,
  },

  /* 1 / 9 counter */
  counter: {
    position: "absolute",
    right: OVERLAY_INSET,
    bottom: OVERLAY_INSET,
    height: pdpIosValue(24, 4),
    minWidth: pdpIosValue(42, 6),
    paddingHorizontal: 10,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    pointerEvents: "none",
  },
  counterText: {
    fontFamily: "Figtree",
    fontSize: 12,
    lineHeight: 15,
    fontWeight: "600",
    color: INK,
    includeFontPadding: false,
    fontVariant: ["tabular-nums"],
  },

  /* Thumbnails */
  thumbsStrip: {
    width: "100%",
    flexGrow: 0,
    backgroundColor: "#FFFFFF",
  },
  thumbsContent: {
    flexDirection: "row",
    gap: THUMB_GAP,
    paddingHorizontal: THUMB_EDGE,
    paddingTop: 12,
    paddingBottom: 8,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: HAIRLINE,
    backgroundColor: "#FAF8F6",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  thumbActive: {
    borderColor: INK_SOFT,
  },
  thumbFallbackText: {
    fontFamily: "Figtree",
    fontSize: 10,
    fontWeight: "500",
    color: "#67645F",
  },
  playCircle: {
    position: "absolute",
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    alignItems: "center",
    justifyContent: "center",
  },
  playGlyph: {
    marginLeft: 2,
  },
  durationText: {
    position: "absolute",
    right: 5,
    bottom: 3,
    fontFamily: "Figtree",
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "600",
    color: "#FFFFFF",
    includeFontPadding: false,
    textShadowColor: "rgba(0, 0, 0, 0.45)",
    textShadowOffset: { width: 0, height: 0.5 },
    textShadowRadius: 2,
  },
});
