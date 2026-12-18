import { FlatList, StyleSheet, Text, View } from "react-native";
import { useRef } from "react";
import ProductCard from "./ProductCard";
import { router } from "expo-router";
import { COLORS, SIZES } from "@/constants/colors";

/* ==========================
   PRODUCT LIST
========================== */
const ProductLists = ({ onShowSimilar }) => {
  const lastNavTime = useRef(0);
  const handleProductPress = (handle, color) => {
    const now = Date.now();
    if (now - lastNavTime.current < 800) return;
    lastNavTime.current = now;

    router.push({
      pathname: `/products/${handle}`,
      params: { color }
    });
  };

  const products = [
    {
      id: "1",
      shopifyId: "gid://shopify/Product/1",
      handle: "diamond-ring",
      title: "Diamond Ring",
      price: 15000,
      compare_price: 20000,
      image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/product.jpg",
      colors: ["Yellow Gold"],
      selectedColor: "Yellow Gold",
      variants: [],
      reviews: { count: 12 }
    },
    {
      id: "2",
      shopifyId: "gid://shopify/Product/2",
      handle: "gold-earrings",
      title: "Gold Earrings",
      price: 8000,
      compare_price: 10000,
      image: "https://cdn.shopify.com/s/files/1/0739/8516/3482/files/product.jpg",
      colors: ["Rose Gold"],
      selectedColor: "Rose Gold",
      variants: [],
      reviews: { count: 8 }
    }
  ];

  return (
    <View style={styles.wrapper}>
      {/* HEADER */}
      <View style={styles.categorySection}>
        <Text style={styles.sectionTitle}>DEAL OF THE WEEK</Text>
        <Text style={styles.sectionSubTitle}>
          Special Deals Only for You
        </Text>
      </View>

      {/* GRID */}
      <FlatList
        data={products}
        keyExtractor={(item) => item.handle}
        numColumns={2}
        columnWrapperStyle={styles.row}
        scrollEnabled={false} // Since it's nested in HomeScreen FlatList
        renderItem={({ item, index }) => (
          <View style={{ width: '48%' }}>
            <ProductCard
              item={item}
              onPress={handleProductPress}
              onShowSimilar={onShowSimilar}
            />
          </View>
        )}
      />
    </View>
  );
};

export default ProductLists;


/* ==========================
   STYLES
========================== */
const styles = StyleSheet.create({
  wrapper: {
    marginTop: 40,
    paddingHorizontal: 16,
    backgroundColor: "#fff",
  },

  row: {
    justifyContent: "space-between",
    gap: 16, // ✅ horizontal gap
  },

  card: {
    width: "48%",
    backgroundColor: "#fff",
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#eee",
  },

  cardGap: {
    marginBottom: 16, // ✅ vertical gap
  },

  listImageContainer: {
    backgroundColor: "#fafafa",
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  image: {
    width: "100%",
    aspectRatio: 1,
    mixBlendMode:'multiply'
  },

  info: {
    padding: 12,
  },

  title: {
    fontSize: 14,
    fontWeight: "400",
    color: "#222",
    marginBottom: 6,
  },

  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  price: {
    fontSize: 16,
    fontWeight: "700",
    color: "#000",
  },

  comparePrice: {
    fontSize: 13,
    color: "#888",
    textDecorationLine: "line-through",
  },

  categorySection: {
    paddingHorizontal: 16,
    alignItems: "flex-start",
    marginBottom: 24,
  },

  sectionTitle: {
    fontSize: SIZES.sectionTitle,
    fontWeight: SIZES.sectionWeight,
    color: COLORS.primary,
    textTransform: "uppercase",
  },

  sectionSubTitle: {
    fontSize: SIZES.sectionSubtitle,
    color: COLORS.gray700,
    marginTop: 4,
  },
});
