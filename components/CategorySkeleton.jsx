import { ScrollView, StyleSheet, View } from "react-native";
import Shimmer from "./Shimmer";

/**
 * Loading placeholder for the Categories tab. Mirrors app/(tabs)/category.jsx:
 * horizontal 2:1 banners (270 wide, radius 18), 2-column category pills (#FAFAFA,
 * radius 18, 42px image + 2-line title, 12 gap / 10 bottom), the 16:7 single banner,
 * and the SERVICES grid (48% cards: icon, title, description).
 */
export default function CategorySkeleton() {
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list} scrollEnabled={false}>
      {/* Horizontal banners (styles.bannerRow / bannerImage) */}
      <View style={styles.bannerRow}>
        {[0, 1].map((i) => (
          <Shimmer key={i} width={270} radius={18} delay={i * 120} style={styles.banner} />
        ))}
      </View>

      {/* Category pills (styles.row / card) */}
      {[0, 1, 2, 3, 4].map((r) => (
        <View key={r} style={styles.row}>
          {[0, 1].map((c) => {
            const i = r * 2 + c;
            return (
              <View key={c} style={styles.card}>
                <Shimmer width={42} height={42} radius={8} delay={(i % 6) * 80} />
                <View style={styles.cardContent}>
                  <Shimmer width={i % 3 === 0 ? "80%" : "62%"} height={12} radius={6} delay={(i % 6) * 80} />
                </View>
              </View>
            );
          })}
        </View>
      ))}

      {/* Single 16:7 banner */}
      <View style={styles.singleBannerWrap}>
        <Shimmer width="100%" radius={18} style={styles.singleBanner} />
      </View>

      {/* SERVICES */}
      <View style={styles.servicesSection}>
        <View style={styles.servicesTitle}>
          <Shimmer width={84} height={13} radius={6} />
        </View>
        <View style={styles.servicesGrid}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={styles.serviceCard}>
              <Shimmer width={26} height={26} radius={8} delay={i * 80} />
              <Shimmer width="70%" height={13} radius={6} delay={i * 80} style={{ marginTop: 12 }} />
              <View style={{ marginTop: 8, gap: 6 }}>
                <Shimmer width="92%" height={10} radius={5} delay={i * 80} />
                <Shimmer width="64%" height={10} radius={5} delay={i * 80} />
              </View>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingTop: 2,
    paddingBottom: 24,
  },
  bannerRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 20,
    overflow: "hidden",
  },
  banner: {
    aspectRatio: 2 / 1,
  },
  row: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
  },
  card: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FAFAFA",
    borderRadius: 18,
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 52,
  },
  cardContent: {
    flex: 1,
    marginLeft: 10,
    justifyContent: "center",
  },
  singleBannerWrap: {
    paddingHorizontal: 16,
    marginVertical: 14,
  },
  singleBanner: {
    aspectRatio: 16 / 7,
  },
  servicesSection: {
    paddingHorizontal: 16,
    marginTop: 14,
  },
  servicesTitle: {
    height: 18,
    justifyContent: "center",
    marginBottom: 14,
  },
  servicesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  serviceCard: {
    width: "48%",
    backgroundColor: "#FAFAFA",
    borderRadius: 16,
    padding: 14,
  },
});
