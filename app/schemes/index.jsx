import React, { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View, FlatList, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import AccountHeader from "@/components/AccountHeader";
import { COLORS } from "@/constants/colors";
import { useSelector } from "react-redux";
import { fetchCustomerProfile, fetchCustomerSchemes } from "@/lib/api";
import { useRouter } from "expo-router";
import { pushPageView, pushPromoClick } from "@/lib/analytics";

export default function SchemesPage() {
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { accessToken } = useSelector((state) => state.auth);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const loadData = async () => {
    try {
      if (!accessToken) {
        setLoading(false);
        return;
      }

      // 1. Fetch customer profile to get the phone number
      const profileData = await fetchCustomerProfile(accessToken);
      const phone = profileData?.customer?.phone;

      if (!phone) {
        setSchemes([]);
        return;
      }

      // Format phone number to remove the '+' if the backend requires it, but let's send it as is for now
      // The old backend used `mobile` parameter. 
      const cleanPhone = phone.replace("+91", "").replace("+", "");

      // 2. Fetch schemes using the phone number
      const schemesData = await fetchCustomerSchemes(accessToken, cleanPhone);
      setSchemes(schemesData?.schemes || []);
    } catch (err) {
      console.error("Failed to load schemes", err);
      setSchemes([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
    pushPageView({
      page_name: "Customer Schemes",
      location_id: "customer_schemes_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, [accessToken]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Ionicons name="ticket" size={24} color={COLORS.primary} />
        <Text style={styles.cardTitle}>Scheme #{item.party_id}</Text>
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardLabel}>Party Name:</Text>
        <Text style={styles.cardValue}>{item.party_name}</Text>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <AccountHeader title="My Schemes" />
      
      {loading ? (
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading schemes...</Text>
        </View>
      ) : schemes.length === 0 ? (
        <ScrollView 
          contentContainerStyle={styles.centerContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.iconWrapper}>
            <Ionicons name="ticket-outline" size={64} color="#ccc" />
          </View>
          <Text style={styles.title}>No Enrolled Schemes</Text>
          <Text style={styles.subtext}>You haven't enrolled in any savings scheme yet. Start your jewelry savings journey today!</Text>
          
          <TouchableOpacity 
            style={styles.enrollBtn} 
            onPress={() => router.replace("/(tabs)/schemes")}
          >
            <Text style={styles.enrollBtnText}>Enroll Now</Text>
          </TouchableOpacity>
        </ScrollView>
      ) : (
        <FlatList
          data={schemes}
          keyExtractor={(item, index) => item.party_id?.toString() || index.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          removeClippedSubviews={true}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={3}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fafafa" },
  centerContent: { flex: 1, justifyContent: "center", alignItems: "center", padding: 32 },
  iconWrapper: { width: 120, height: 120, borderRadius: 60, backgroundColor: "#f5f5f5", justifyContent: "center", alignItems: "center", marginBottom: 24 },
  title: { fontSize: 22, fontWeight: "800", color: COLORS.primary, marginBottom: 12 },
  subtext: { fontSize: 15, color: "#666", textAlign: "center", lineHeight: 22, marginBottom: 24, paddingHorizontal: 20 },
  enrollBtn: { backgroundColor: COLORS.primary, paddingVertical: Platform.OS === 'ios' ? 18 : 14, paddingHorizontal: 32, borderRadius: 12 },
  enrollBtnText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  loadingText: { marginTop: 12, fontSize: 14, color: "#666" },
  listContent: { padding: 16 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#eee",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
    paddingBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#333",
    marginLeft: 8,
  },
  cardBody: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  cardLabel: {
    fontSize: 14,
    color: "#666",
    fontWeight: "500",
  },
  cardValue: {
    fontSize: 14,
    color: "#333",
    fontWeight: "600",
    textTransform: "capitalize",
  }
});
