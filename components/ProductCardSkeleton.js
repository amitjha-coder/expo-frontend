import { View, StyleSheet, Platform } from "react-native";
import Shimmer from "./Shimmer";

/**
 * Placeholder for ProductCard. Fills its parent's width, so it lines up with the real
 * card in any grid or carousel slot.
 *
 * variant="plp"  (default) PLP / search / wishlist card: square image, price + struck
 *                price, title, offer line, round "Quick Add" pill + round similar button.
 * variant="home" home carousel card: white rounded card (no border), square image, title, price.
 * simple         similar-products drawer card: the CTA is an underlined "View Details" link.
 */
export default function ProductCardSkeleton({ index = 0, variant = "plp", simple = false }) {
  const d = (index % 6) * 120;

  if (variant === "home") {
    return (
      <View style={styles.homeCard}>
        <Shimmer width="100%" radius={0} delay={d} style={styles.square} />
        <View style={styles.homeInfo}>
          {/* homeTitle 12px (≈15 line) */}
          <Shimmer width="85%" height={12} radius={6} delay={d} style={styles.lineGap} />
          {/* homePrice 13.5px · homeCompare 11.5px */}
          <View style={styles.row}>
            <Shimmer width="42%" height={14} radius={6} delay={d} />
            <Shimmer width="28%" height={11} radius={6} delay={d} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Shimmer width="100%" radius={6} delay={d} style={styles.square} />
      <View style={styles.info}>
        <View style={styles.top}>
          {/* price 15px (≈19 line) · compare 12px */}
          <View style={[styles.row, styles.priceRow]}>
            <Shimmer width="38%" height={16} radius={6} delay={d} />
            <Shimmer width="26%" height={12} radius={6} delay={d} />
          </View>
          {/* title: lineHeight 16 */}
          <View style={styles.titleRow}>
            <Shimmer width="88%" height={12} radius={6} delay={d} />
          </View>
          {/* deal line (marginTop 2) */}
          <Shimmer width="58%" height={10} radius={5} delay={d} style={styles.deal} />
        </View>
        {simple ? (
          // "View Details" underlined link: marginTop 8, ~12px text, left aligned
          <View style={styles.viewDetails}>
            <Shimmer width={78} height={12} radius={5} delay={d} />
          </View>
        ) : (
          <View style={styles.ctaRow}>
            <Shimmer height={32} radius={16} delay={d} style={styles.ctaPill} />
            <Shimmer width={32} height={32} radius={16} delay={d} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // ---- PLP (mirrors ProductCard styles.card / infoContainer / ctaRow) ----
  card: {
    width: "100%",
    marginBottom: 10,
  },
  square: {
    aspectRatio: 1,
  },
  info: {
    paddingHorizontal: 4,
    paddingTop: 10,
    paddingBottom: 6,
    gap: 10,
  },
  top: {
    gap: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  priceRow: {
    height: 19,
  },
  titleRow: {
    height: 16,
    justifyContent: "center",
  },
  deal: {
    marginTop: 2,
  },
  ctaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  ctaPill: {
    flex: 1,
  },
  // mirrors ProductCard styles.viewDetailsBtn
  viewDetails: {
    alignSelf: "flex-start",
    marginTop: 8,
    paddingVertical: Platform.OS === "ios" ? 8 : 4,
  },

  // ---- Home (mirrors ProductCard styles.homeCard / homeInfoContainer) ----
  homeCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    overflow: "hidden",
  },
  homeInfo: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 14,
    gap: 4,
  },
  lineGap: {
    marginVertical: 1.5,
  },
});
