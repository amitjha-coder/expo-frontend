import React from 'react';
import { Platform, View, Text, StyleSheet } from "react-native";
import { Ionicons, Feather } from '@expo/vector-icons';
import { TYPOGRAPHY } from "@/constants/typography";

const rows = [
  { label: "Chemically and physically a real diamond", lab: true, mined: true },
  { label: "Graded by global certification standards (4Cs)", lab: true, mined: true },
  { label: "Better value for same quality (40–70% less)", lab: true, mined: false },
  { label: "Environmentally responsible and conflict-free", lab: true, mined: false },
  { label: "Durable for everyday, lifetime wear", lab: true, mined: true },
  { label: "Wider flexibility in shapes and sizes", lab: true, mined: false },
  { label: "Ethically produced with zero mining impact", lab: true, mined: false },
];

const CheckBadge = () => (
  <View style={styles.checkBadge}>
    <Feather name="check" size={13} color="#15803D" />
  </View>
);

const CrossBadge = () => (
  <View style={styles.crossBadge}>
    <Feather name="x" size={13} color="#9E8F88" />
  </View>
);

const DiamondComparison = () => {
  return (
    <View style={styles.container}>
      <View style={styles.headerBlock}>
        <Text style={styles.title}>Lab Grown Vs. Mined Diamonds</Text>
        <Text style={styles.subtitle}>
          Identical brilliance and certification with superior value
        </Text>
      </View>

      <View style={styles.tableCard}>
        {/* Table Header */}
        <View style={styles.tableHeaderRow}>
          <View style={styles.colLabelHeader}>
            <Text style={styles.colLabelHeaderText}>COMPARISON</Text>
          </View>
          <View style={[styles.colValueHeader, styles.labHighlightHeader]}>
            <Text style={styles.labHeaderText}>Lab-Grown</Text>
          </View>
          <View style={styles.colValueHeader}>
            <Text style={styles.minedHeaderText}>Mined</Text>
          </View>
        </View>

        {/* Rows */}
        {rows.map((row, index) => {
          const isLast = index === rows.length - 1;
          return (
            <View
              key={index}
              style={[styles.row, isLast && { borderBottomWidth: 0 }]}
            >
              <View style={styles.colLabel}>
                <Text style={styles.labelText}>{row.label}</Text>
              </View>
              <View style={[styles.colValue, styles.labHighlightCell]}>
                {row.lab ? <CheckBadge /> : <CrossBadge />}
              </View>
              <View style={styles.colValue}>
                {row.mined ? <CheckBadge /> : <CrossBadge />}
              </View>
            </View>
          );
        })}
      </View>

      {/* Key Assurances */}
      <View style={styles.infoCardsContainer}>
        <View style={styles.infoCard}>
          <View style={styles.infoIconBadge}>
            <Ionicons name="repeat-outline" size={18} color="#8C5A4C" />
          </View>
          <Text style={styles.infoText}>
            Every Lucira lab-grown diamond includes lifetime exchange and buyback assurance.
          </Text>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoIconBadge}>
            <Ionicons name="sparkles-outline" size={18} color="#8C5A4C" />
          </View>
          <Text style={styles.infoText}>
            Lab-grown and mined diamonds are optically identical — indistinguishable to the naked eye.
          </Text>
        </View>
      </View>
    </View>
  );
};

export default DiamondComparison;

const noShadow = {
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
  ...(Platform.OS === "web" ? { boxShadow: "none" } : {}),
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FAF7F5",
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  headerBlock: {
    alignItems: "center",
    marginBottom: 18,
  },
  title: {
    ...TYPOGRAPHY.h2,
    fontFamily: Platform.OS === "web" ? "Abhaya Libre" : "AbhayaLibre-SemiBold",
    fontSize: 22,
    lineHeight: 28,
    color: "#270F05",
    textAlign: "center",
    marginBottom: 4,
    ...(Platform.OS === "web" ? { fontWeight: "600" } : {}),
  },
  subtitle: {
    fontFamily: "Figtree",
    fontSize: 13,
    lineHeight: 18,
    color: "#7A6E68",
    fontWeight: "400",
    textAlign: "center",
  },
  tableCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 14,
    ...noShadow,
  },
  tableHeaderRow: {
    flexDirection: "row",
    alignItems: "stretch",
    borderBottomWidth: 1,
    borderBottomColor: "#EFE8E4",
    backgroundColor: "#FFFFFF",
  },
  colLabelHeader: {
    flex: 2.1,
    justifyContent: "center",
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 8,
  },
  colLabelHeaderText: {
    fontFamily: "Figtree",
    fontSize: 11,
    fontWeight: "600",
    color: "#8C7D77",
    letterSpacing: 0.7,
  },
  colValueHeader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 6,
  },
  labHighlightHeader: {
    backgroundColor: "#FAF4F0",
  },
  labHeaderText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#8C5A4C",
    textAlign: "center",
  },
  minedHeaderText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "600",
    color: "#5C4B47",
    textAlign: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    borderBottomWidth: 1,
    borderBottomColor: "#F4EEEA",
  },
  colLabel: {
    flex: 2.1,
    justifyContent: "center",
    paddingVertical: 13,
    paddingLeft: 16,
    paddingRight: 10,
  },
  labelText: {
    fontFamily: "Figtree",
    fontSize: 12.5,
    fontWeight: "500",
    color: "#270F05",
    lineHeight: 18,
  },
  colValue: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 13,
  },
  labHighlightCell: {
    backgroundColor: "#FCF9F7",
  },
  checkBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#E6F4EA",
    alignItems: "center",
    justifyContent: "center",
  },
  crossBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#F3EFEC",
    alignItems: "center",
    justifyContent: "center",
  },
  infoCardsContainer: {
    gap: 10,
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 14,
    borderRadius: 16,
    gap: 12,
    ...noShadow,
  },
  infoIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FAF4F0",
    alignItems: "center",
    justifyContent: "center",
  },
  infoText: {
    flex: 1,
    fontFamily: "Figtree",
    fontSize: 13,
    fontWeight: "500",
    color: "#3A312F",
    lineHeight: 19,
  },
});
