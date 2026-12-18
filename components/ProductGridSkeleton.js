import { StyleSheet, View } from "react-native";
import ProductCardSkeleton from "./ProductCardSkeleton";
import Shimmer from "./Shimmer";

/**
 * Two-column grid of ProductCardSkeleton.
 * Defaults match the wishlist grid (listContent padding 10/10, cardWrapper 49% + 18 bottom,
 * and the "Move to Cart" + remove row under each card). Pass the drawer's values for
 * SimilarProductsSheet (16 padding, 14 gap, 16 top, simple cards, no action row).
 */
export default function ProductGridSkeleton({
  count = 6,
  paddingHorizontal = 10,
  paddingTop = 10,
  gap = 0,
  itemWidth = "49%",
  rowGap = 18,
  simple = false,
  wishlistActions = false,
}) {
  return (
    <View style={[styles.container, { paddingHorizontal, paddingTop, columnGap: gap }]}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={{ width: itemWidth, marginBottom: rowGap }}>
          <ProductCardSkeleton index={i} simple={simple} />
          {wishlistActions && (
            // mirrors wishlist styles.actionRow / moveToCartBtn / removeBtn
            <View style={styles.actionRow}>
              <Shimmer height={36} radius={10} delay={(i % 6) * 120} style={styles.flex} />
              <Shimmer width={36} height={36} radius={10} delay={(i % 6) * 120} />
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  actionRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 8,
  },
  flex: {
    flex: 1,
  },
});
