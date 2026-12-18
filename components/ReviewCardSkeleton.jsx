import React from "react";
import { View, StyleSheet } from "react-native";
import Shimmer from "./Shimmer";

/**
 * Placeholder for ReviewCard (same card box and rows):
 * 38px avatar + name / "Verified" pill + date, stars row, 3 lines of review text,
 * and the tinted product reference chip.
 */
export default function ReviewCardSkeleton({ index = 0 }) {
  const delay = (index % 6) * 120;
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Shimmer width={38} height={38} radius={19} delay={delay} style={styles.avatar} />
        <View style={styles.headerInfo}>
          <Shimmer width={120} height={13} radius={6} delay={delay} />
          <View style={styles.metaSubRow}>
            <Shimmer width={58} height={17} radius={10} delay={delay} />
            <Shimmer width={70} height={10} radius={5} delay={delay} />
          </View>
        </View>
      </View>

      {/* 5 × 13px stars + rating number */}
      <View style={styles.ratingRow}>
        <Shimmer width={73} height={13} radius={4} delay={delay} />
        <Shimmer width={20} height={11} radius={4} delay={delay} style={{ marginLeft: 6 }} />
      </View>

      {/* review text: lineHeight 18.5 */}
      <View style={styles.textBlock}>
        <Shimmer width="100%" height={11} radius={5} delay={delay} />
        <Shimmer width="92%" height={11} radius={5} delay={delay} />
        <Shimmer width="58%" height={11} radius={5} delay={delay} />
      </View>

      <View style={styles.productRefRow}>
        <Shimmer width={24} height={24} radius={12} delay={delay} />
        <Shimmer width="60%" height={12} radius={6} delay={delay} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // mirrors ReviewCard styles.card / header / ratingRow / productRefRow
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    marginBottom: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  avatar: {
    marginRight: 10,
  },
  headerInfo: {
    flex: 1,
    gap: 5,
  },
  metaSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    height: 15,
  },
  textBlock: {
    gap: 7.5,
    paddingVertical: 3.5,
  },
  productRefRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FAF7F5",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    marginTop: 12,
    gap: 8,
  },
});
