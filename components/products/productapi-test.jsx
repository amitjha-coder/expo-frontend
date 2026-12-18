import { StyleSheet, Text, View, ScrollView } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { fetchProduct } from "@/lib/api";
import { SafeAreaView } from "react-native-safe-area-context";
import AppHeader from "@/components/AppHeader";
import ProductImageSlider from "@/components/ProductImageSlider";

const Product = () => {
  const { slug } = useLocalSearchParams();

  const [loading, setLoading] = useState(true);
  const [product, setProduct] = useState(null);

  useEffect(() => {
    setLoading(true);

    fetchProduct(slug)
      .then((res) => {
        setProduct(res?.product || null);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  /* ================= LOADING ================= */
  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <AppHeader showSearch showWishlist showCart showBack />
        <View style={styles.center}>
          <Text>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  /* ================= NOT FOUND ================= */
  if (!product) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <AppHeader showSearch showWishlist showCart showBack />
        <View style={styles.center}>
          <Text>Product not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const price = Number(product.price || 0);
  const compare = Number(product.compare_at_price || 0);
  const showCompare = compare > price;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
      <ScrollView>
        <AppHeader showSearch showWishlist showCart showBack />

        {/* IMAGE / VIDEO SLIDER */}
        {product.media?.length > 0 && (
          <ProductImageSlider images={product.media} />
        )}

        {/* TITLE */}
        <Text style={styles.title}>{product.title}</Text>

        {/* PRICE */}
        <View style={styles.priceRow}>
          <Text style={styles.price}>₹{price.toLocaleString()}</Text>

          {showCompare && (
            <Text style={styles.compare}>
              ₹{compare.toLocaleString()}
            </Text>
          )}
        </View>

        {/* SIZE & CUSTOMIZATION */}
        <View style={styles.customBlock}>
          <Text style={styles.customTextLine}>
            {product.selectedColor || "Color"} | Size :{" "}
            {product.selectedSize || "—"}
          </Text>

          <View style={styles.customBtn}>
            <Text style={styles.customText}>CUSTOMIZE</Text>
          </View>
        </View>

        {/* DESCRIPTION */}
        {product.description && (
          <Text style={styles.description}>
            {product.description.replace(/<[^>]+>/g, "")}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default Product;

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  title: {
    fontSize: 18,
    fontWeight: "600",
    marginHorizontal: 12,
    marginTop: 12,
  },

  priceRow: {
    flexDirection: "row",
    gap: 8,
    marginHorizontal: 12,
    marginTop: 6,
    alignItems: "center",
  },

  price: {
    fontSize: 16,
    fontWeight: "600",
  },

  compare: {
    fontSize: 14,
    textDecorationLine: "line-through",
    color: "#888",
  },

  customBlock: {
    margin: 12,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#fff6f4",
  },

  customTextLine: {
    fontSize: 13,
    color: "#333",
  },

  customBtn: {
    marginTop: 10,
    padding: 12,
    borderRadius: 6,
    backgroundColor: "#f2f2f2",
    alignItems: "center",
  },

  customText: {
    letterSpacing: 1,
    fontSize: 12,
  },

  description: {
    marginHorizontal: 12,
    marginVertical: 16,
    lineHeight: 20,
    color: "#333",
  },
});
