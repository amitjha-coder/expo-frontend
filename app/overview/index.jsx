import React, { useEffect, useState, useCallback } from "react";
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { router } from "expo-router";

import LogoutButton from "@/components/LogoutButton";
import AccountHeader from "@/components/AccountHeader";
import { fetchCustomerDashboardStats, fetchCustomerOrders } from "@/lib/api";
import { COLORS } from "@/constants/colors";
import { pushPageView, pushPromoClick } from "@/lib/analytics";
import { Platform } from "react-native";

const OverviewPage = () => {
  const { user, accessToken } = useSelector((state) => state.auth);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({
    points: "0",
    tier: "Member",
    nextTierPoints: "0",
    progress: 0,
    wishlistCount: 0
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      if (!accessToken) return;

      setLoading(true);

      const [statsData, ordersData] = await Promise.allSettled([
        fetchCustomerDashboardStats(accessToken),
        fetchCustomerOrders(accessToken)
      ]);

      if (statsData.status === "fulfilled" && statsData.value) {
        setStats(statsData.value);
      }

      if (ordersData.status === "fulfilled" && ordersData.value?.orders) {
        const rawOrders = ordersData.value.orders.slice(0, 5); // Take top 5
        const formattedOrders = rawOrders.map(order => {
            const items = order.lineItems || [];
            let displayProduct = order.product || "Jewelry Item";
            let displayImage = order.image || "https://via.placeholder.com/150";
            
            if (items.length > 0) {
              const sortedItems = [...items].sort((a, b) => {
                const priceA = parseFloat(a.price?.amount || a.variant?.price?.amount || 0);
                const priceB = parseFloat(b.price?.amount || b.variant?.price?.amount || 0);
                return priceB - priceA;
              });
              displayProduct = sortedItems[0]?.title || displayProduct;
              displayImage = sortedItems[0]?.image || sortedItems[0]?.variant?.image?.url || displayImage;
            }
            
            const fStatus = (order.fulfillmentStatus || "").toUpperCase();
            let status = "Processing";
            if (fStatus === "FULFILLED" || fStatus === "DELIVERED") status = "Delivered";
            else if (fStatus === "PARTIAL" || fStatus === "IN_TRANSIT" || fStatus === "IN_PROGRESS") status = "In Transit";

            return {
                id: order.id,
                orderNumber: order.orderNumber.toString(),
                date: new Date(order.processedAt).toLocaleDateString('en-IN', {
                  year: 'numeric', month: 'long', day: 'numeric'
                }),
                status,
                amount: new Intl.NumberFormat('en-IN', {
                  style: 'currency', currency: order.totalPrice?.currencyCode || 'INR',
                }).format(parseFloat(order.totalPrice?.amount || order.totalPrice || 0)),
                product: displayProduct,
                image: displayImage,
            };
        });
        setOrders(formattedOrders);
      }
    } catch (err) {
      console.log("Error loading dashboard data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
    pushPageView({
      page_name: "Account Overview",
      location_id: "overview_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, [accessToken]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [accessToken]);

  const fName = user?.firstName || user?.first_name || "";
  const lName = user?.lastName || user?.last_name || "";
  const displayName = (user ? `${fName} ${lName}`.trim() : "") || user?.name || "";

  const customerStats = [
    {
      title: "Orders Placed",
      value: loading ? "..." : String(orders?.length ?? 0),
      subtitle: "Total history",
      icon: "bag-handle-outline",
    },
    {
      title: "Wishlist Items",
      value: loading ? "..." : String(stats?.wishlistCount ?? 0),
      subtitle: "Saved for later",
      icon: "heart-outline",
    },

    {
      title: "Active Returns",
      value: "0",
      subtitle: "In progress",
      icon: "time-outline",
    }
  ];

  return (
    <SafeAreaView style={styles.container}>
      <AccountHeader title="My Overview" />
      
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Greeting */}
        <View style={styles.greetingSection}>
          <Text style={styles.greetingText}>
            {displayName ? `Hello, ${displayName}` : "Account Overview"}
          </Text>
          <Text style={styles.greetingSubtext}>
            Manage your orders and track deliveries.
          </Text>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          {customerStats.map((stat, index) => (
            <View key={index} style={styles.statCard}>
              <View style={styles.statHeader}>
                <View style={styles.iconWrapper}>
                  <Ionicons name={stat.icon} size={20} color="#fff" />
                </View>
                <View style={styles.statValues}>
                  <Text style={styles.statTitle}>{stat.title}</Text>
                  <Text style={styles.statValue}>{stat.value}</Text>
                </View>
              </View>
              <View style={styles.statFooter}>
                <Text style={styles.statSubtitle}>{stat.subtitle}</Text>
                <Ionicons name="chevron-forward" size={14} color={COLORS.primary} />
              </View>
            </View>
          ))}
        </View>

        {/* Recent Orders */}
        <View style={styles.ordersSection}>
          <View style={styles.ordersHeaderRow}>
            <Text style={styles.ordersTitle}>RECENT ORDERS</Text>
            <TouchableOpacity style={styles.viewAllBtn}>
              <Text style={styles.viewAllText}>VIEW ALL</Text>
              <Ionicons name="arrow-forward" size={14} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 30 }} />
          ) : orders.length > 0 ? (
            orders.slice(0, 3).map((order) => (
              <View key={order.id} style={styles.orderCard}>
                <View style={styles.orderImageWrapper}>
                  <Image source={{ uri: order.image || 'https://via.placeholder.com/80' }} style={styles.orderImage} contentFit="cover" />
                </View>
                <View style={styles.orderDetails}>
                  <View style={styles.orderTags}>
                    <Text style={styles.orderNumber}>#{order.orderNumber || "N/A"}</Text>
                    <Text style={[
                      styles.orderStatus, 
                      order.status === "Delivered" ? styles.statusDelivered : styles.statusProcessing
                    ]}>
                      {order.status || "Processing"}
                    </Text>
                  </View>
                  <Text style={styles.orderProduct} numberOfLines={1}>{order.product || "Jewelry Item"}</Text>
                  <Text style={styles.orderDate}>{order.date || "Date Unknown"}</Text>
                </View>
                <View style={styles.orderRight}>
                  <Text style={styles.orderAmount}>{order.amount || "0.00"}</Text>
                  <TouchableOpacity style={styles.viewDetailsBtn}>
                    <Text style={styles.viewDetailsText}>VIEW</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyOrders}>
              <Ionicons name="bag-handle-outline" size={40} color="#ddd" />
              <Text style={styles.emptyOrdersText}>NO ORDERS FOUND YET</Text>
              <TouchableOpacity onPress={() => router.push("/")}>
                <Text style={styles.startShoppingText}>START SHOPPING</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Logout */}
        <View style={styles.logoutWrapper}>
          <LogoutButton />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default OverviewPage;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  greetingSection: {
    marginBottom: 24,
  },
  greetingText: {
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.primary,
    marginBottom: 4,
  },
  greetingSubtext: {
    fontSize: 14,
    color: "#666",
    fontWeight: "500",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 30,
  },
  statCard: {
    width: "48%",
    backgroundColor: "#fff",
    borderRadius: 16,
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
  statHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  statValues: {
    alignItems: "flex-end",
    flex: 1,
    marginLeft: 8,
  },
  statTitle: {
    fontSize: 9,
    fontWeight: "700",
    color: "#999",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
    textAlign: "right",
  },
  statValue: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.primary,
  },
  statFooter: {
    flexDirection: "row",
    alignItems: "center",
  },
  statSubtitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
    marginRight: 4,
  },
  ordersSection: {
    marginBottom: 30,
  },
  ordersHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  ordersTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.primary,
    letterSpacing: 0.5,
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
  },
  viewAllText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
    marginRight: 4,
    letterSpacing: 1,
  },
  orderCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#eee",
    alignItems: "center",
  },
  orderImageWrapper: {
    width: 60,
    height: 60,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#f5f5f5",
    borderWidth: 1,
    borderColor: "#eee",
  },
  orderImage: {
    width: "100%",
    height: "100%",
  },
  orderDetails: {
    flex: 1,
    paddingHorizontal: 12,
  },
  orderTags: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  orderNumber: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.primary,
    backgroundColor: `${COLORS.primary}10`,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: "hidden",
    marginRight: 6,
  },
  orderStatus: {
    fontSize: 9,
    fontWeight: "700",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: "hidden",
    textTransform: "uppercase",
  },
  statusDelivered: {
    backgroundColor: "#ecfdf5",
    color: "#059669",
  },
  statusProcessing: {
    backgroundColor: "#eff6ff",
    color: "#2563eb",
  },
  orderProduct: {
    fontSize: 13,
    fontWeight: "700",
    color: "#333",
    marginBottom: 2,
  },
  orderDate: {
    fontSize: 11,
    fontWeight: "600",
    color: "#999",
  },
  orderRight: {
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: "100%",
  },
  orderAmount: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.primary,
    marginBottom: 8,
  },
  viewDetailsBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  viewDetailsText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  emptyOrders: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#eee",
    padding: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyOrdersText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#999",
    marginTop: 12,
    marginBottom: 8,
    letterSpacing: 1,
  },
  startShoppingText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
    letterSpacing: 1,
    textDecorationLine: "underline",
  },
  logoutWrapper: {
    width: "100%",
  }
});
