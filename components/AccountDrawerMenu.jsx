import React, { useRef, useEffect } from "react";
import { Platform, StyleSheet, Text, View, TouchableOpacity, Modal, Animated, Dimensions, TouchableWithoutFeedback, Alert, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";
import { useDispatch } from "react-redux";
import { logout } from "@/store/slices/authSlice";
import { clearCart } from "@/store/slices/cartSlice";
import { clearWishlist } from "@/store/slices/wishlistSlice";
import { persistor } from "@/store";
import { performFullLogout } from "@/utils/logoutHelper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { pushPromoClick } from "@/lib/analytics";

const { width, height } = Dimensions.get("window");
const DRAWER_WIDTH = width * 0.85;

const MENU_ITEMS = [
  { id: "overview", label: "My Overview", icon: "grid-outline", iconColor: "#fff", iconBg: "#7a5d59", route: "/profile" },
  { id: "orders", label: "My Orders", icon: "bag-handle-outline", iconColor: "#10b981", iconBg: "#ecfdf5", route: "/orders" },
  { id: "wishlist", label: "Wishlist", icon: "heart-outline", iconColor: "#ef4444", iconBg: "#fef2f2", route: "/wishlist" },
  { id: "schemes", label: "My Schemes", icon: "ticket-outline", iconColor: "#f97316", iconBg: "#fff7ed", route: "/my-scheme" },
  { id: "dgrp", label: "My DGRP Plans", icon: "shield-checkmark-outline", iconColor: "#8A6A3A", iconBg: "#FBF3EA", route: "/my-dgrp" },
  { id: "addresses", label: "Saved Addresses", icon: "location-outline", iconColor: "#f97316", iconBg: "#fff7ed", route: "/addresses" },
  { id: "rewards", label: "Earn Rewards", icon: "gift-outline", iconColor: "#eab308", iconBg: "#fefce8", route: "/rewards" },
  { id: "profile", label: "My Profile", icon: "person-outline", iconColor: "#6b7280", iconBg: "#f3f4f6", route: "/account" },
  { id: "refer", label: "Refer & Earn", icon: "diamond-outline", iconColor: "#6366f1", iconBg: "#eef2ff", route: "/refer" },
  { id: "education", label: "Education", icon: "school-outline", iconColor: "#d97706", iconBg: "#fffbeb", route: "/education" },
];

export default function AccountDrawerMenu({ visible, onClose }) {
  const [isModalVisible, setIsModalVisible] = React.useState(visible);
  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pathname = usePathname();
  const dispatch = useDispatch();

  useEffect(() => {
    if (visible) {
      setIsModalVisible(true);
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        })
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -DRAWER_WIDTH,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        })
      ]).start(() => {
        setIsModalVisible(false);
      });
    }
  }, [visible]);

  const handleNavigate = (item) => {
    pushPromoClick({
      creative_name: "Account Drawer Menu",
      promo_id: item.id || item.route,
      promo_name: item.label,
      location_id: "account_drawer",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    onClose();
    setTimeout(() => {
      router.push(item.route);
    }, 200);
  };

  const handleLogout = () => {
    onClose();
    if (Platform.OS === "web") {
      const confirmed = typeof window !== "undefined" ? window.confirm("Are you sure you want to sign out?") : true;
      if (confirmed) {
        performFullLogout(dispatch, router);
      }
      return;
    }
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: () => performFullLogout(dispatch, router),
      },
    ]);
  };

  // Determine active item based on current pathname
  const getActiveItem = () => {
    if (pathname === "/profile") return "overview";
    if (pathname === "/wishlist") return "wishlist";
    if (pathname === "/orders") return "orders";
    if (pathname === "/my-dgrp") return "dgrp";
    // Add more exact matches if needed
    return null;
  };

  const activeId = getActiveItem();

  return (
    <Modal visible={isModalVisible} transparent={true} animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableWithoutFeedback onPress={onClose}>
          <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]} />
        </TouchableWithoutFeedback>

        <Animated.View style={[styles.drawerContainer, { transform: [{ translateX: slideAnim }] }]}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>ACCOUNT MENU</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          {/* Menu Items & Logout in ScrollView */}
          <ScrollView style={styles.menuList} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
            {MENU_ITEMS.map((item) => {
              const isActive = activeId === item.id;
              
              // Active styling overrides
              const wrapperStyle = isActive ? [styles.menuItem, styles.menuItemActive] : styles.menuItem;
              const textStyle = isActive ? [styles.menuText, styles.menuTextActive] : styles.menuText;
              
              // In active state (Overview), the icon background is #7a5d59, icon is white.
              // We defined that in the object already for "overview", but if another item becomes active, 
              // we want it to adopt the dark theme too.
              const currentIconBg = isActive ? "#7a5d59" : item.iconBg;
              const currentIconColor = isActive ? "#fff" : item.iconColor;

              return (
                <TouchableOpacity 
                  key={item.id} 
                  style={wrapperStyle} 
                  onPress={() => handleNavigate(item)}
                >
                  <View style={[styles.iconWrapper, { backgroundColor: currentIconBg }]}>
                    <Ionicons name={item.icon} size={18} color={currentIconColor} />
                  </View>
                  <Text style={textStyle}>{item.label}</Text>
                </TouchableOpacity>
              );
            })}

            {/* Divider */}
            <View style={styles.divider} />

            {/* Sign Out */}
            <TouchableOpacity style={styles.signOutBtn} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={20} color="#dc2626" style={{ marginRight: 16 }} />
              <Text style={styles.signOutText}>Sign Out</Text>
            </TouchableOpacity>
          </ScrollView>

        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: "row",
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  drawerContainer: {
    width: DRAWER_WIDTH,
    height: "100%",
    backgroundColor: "#fff",
    paddingTop: 50,
    paddingHorizontal: 24,
    shadowColor: "#000",
    shadowOffset: { width: 5, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 10,
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
  },
  headerTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: "#999",
    letterSpacing: 1.5,
  },
  closeBtn: {
    padding: 4,
  },
  menuList: {
    flex: 1,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Platform.OS === 'ios' ? 16 : 12,
    paddingHorizontal: 16,
    marginBottom: 8,
    borderRadius: 20,
  },
  menuItemActive: {
    backgroundColor: "#5c4340",
  },
  iconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  menuText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#4b5563",
  },
  menuTextActive: {
    color: "#fff",
  },
  divider: {
    height: 1,
    backgroundColor: "#f3f4f6",
    marginVertical: 20,
  },
  signOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Platform.OS === 'ios' ? 16 : 12,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#dc2626",
  }
});
