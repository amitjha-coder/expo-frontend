import React, { useState, useEffect, useRef } from "react";
import { Platform, StyleSheet, Text, View, FlatList, Pressable, ActivityIndicator, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import Reanimated, { useAnimatedStyle, interpolate, Extrapolation } from "react-native-reanimated";

import AppHeader from "@/components/AppHeader";
import { COLORS } from "@/constants/colors";
import { CART_TYPE, CART_INK } from "@/constants/cartType";
import { THEME } from "@/constants/appTheme";
import { fetchNotificationsHistory } from "@/lib/api";
import { normalizeAppUrl } from "@/utils/urlHelper";
import { pushPageView, pushPromoClick } from "@/lib/analytics";

const NOTIFICATION_READ_KEY = "readNotificationIds";
const NOTIFICATION_DELETED_KEY = "deletedNotificationIds";

const getNotificationTheme = (title = "") => {
  const lowerTitle = title.toLowerCase();

  if (lowerTitle.includes("fail") || lowerTitle.includes("error") || lowerTitle.includes("issue") || lowerTitle.includes("decline") || lowerTitle.includes("delete")) {
    return {
      bg: "#FFFFFF",
      iconBg: "#FBEAEA",
      iconColor: "#B42318",
      iconName: "trash",
      textColor: CART_INK.primary,
      subtextColor: CART_INK.secondary,
      tint: "light",
      border: THEME.border,
    };
  }

  if (lowerTitle.includes("pay") || lowerTitle.includes("cost") || lowerTitle.includes("warning") || lowerTitle.includes("alert") || lowerTitle.includes("reset") || lowerTitle.includes("time")) {
    return {
      bg: "#FFFFFF",
      iconBg: THEME.goldSoft,
      iconColor: CART_INK.warning,
      iconName: "time",
      textColor: CART_INK.primary,
      subtextColor: CART_INK.secondary,
      tint: "light",
      border: THEME.border,
    };
  }

  return {
    bg: "#FFFFFF",
    iconBg: THEME.warmTint,
    iconColor: THEME.brand,
    iconName: "document-text",
    textColor: CART_INK.primary,
    subtextColor: CART_INK.secondary,
    tint: "light",
    border: THEME.border,
  };
};

const NotificationRightAction = ({ drag, onDelete }) => {
  const styleAnimation = useAnimatedStyle(() => {
    return {
      transform: [
        {
          scale: interpolate(drag.value, [-80, 0], [1, 0], Extrapolation.CLAMP),
        },
      ],
    };
  });

  return (
    <Pressable
      style={styles.deleteAction}
      onPress={onDelete}
    >
      <Reanimated.View style={[styles.deleteActionContent, styleAnimation]}>
        <Ionicons name="trash-outline" size={24} color={COLORS.white} />
        <Text style={styles.deleteActionText}>Delete</Text>
      </Reanimated.View>
    </Pressable>
  );
};

const stripMarkdown = (text = "") =>
  String(text || "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .trim();

const NotificationItem = ({ notification, isRead, onRead, onDelete }) => {
  const theme = getNotificationTheme(notification.title);
  const [timeLeft, setTimeLeft] = useState("");
  const [isExpired, setIsExpired] = useState(false);
  const swipeableRef = useRef(null);

  useEffect(() => {
    if (!notification.expiryTime) return;

    const calculateTimeLeft = () => {
      const now = new Date();
      const expiry = new Date(notification.expiryTime);
      const diff = expiry - now;

      if (diff <= 0) {
        setIsExpired(true);
        setTimeLeft("");
        return;
      }

      setIsExpired(false);
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      let timeString = "";
      if (days > 0) timeString += `${days}d `;
      timeString += `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
      setTimeLeft(timeString);
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(timer);
  }, [notification.expiryTime]);

  const handlePress = () => {
    pushPromoClick({
      creative_name: "notification card",
      promo_id: String(notification.id || ""),
      promo_name: notification.title || "Notification",
      location_id: "notifications_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
    if (!isRead) {
      onRead(notification.id);
    }
    if (notification.url) {
      const targetUrl = normalizeAppUrl(notification.url);
      if (targetUrl) {
        if (targetUrl.startsWith("http")) {
          Linking.openURL(targetUrl);
        } else {
          router.push(targetUrl);
        }
      }
    }
  };

  const renderRightActions = (progress, dragX, swipeableMethods) => {
    return (
      <NotificationRightAction
        drag={dragX}
        onDelete={() => {
          swipeableMethods?.close?.() || swipeableRef.current?.close();
          onDelete(notification.id);
        }}
      />
    );
  };

  const cleanTitle = stripMarkdown(notification.title);
  const cleanBody = stripMarkdown(notification.body);

  return (
    <ReanimatedSwipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      rightThreshold={40}
      overshootRight={false}
      containerStyle={styles.swipeContainer}
    >
      <Pressable onPress={handlePress}>
        <View
          style={[
            styles.notificationCard,
            { backgroundColor: theme.bg, borderColor: theme.border },
          ]}
        >
          <View style={[styles.cardContent, isExpired && styles.cardContentExpired]}>
            <View style={[styles.iconContainer, { backgroundColor: theme.iconBg }]}>
              <Ionicons
                name={theme.iconName}
                size={20}
                color={theme.iconColor}
              />
            </View>

            <View style={styles.textContainer}>
              <View style={styles.titleContainer}>
                <View style={styles.titleLeft}>
                  {!isRead && !isExpired && <View style={styles.unreadDot} />}
                  <Text style={[styles.title, { color: theme.textColor }]} numberOfLines={1}>
                    {cleanTitle}
                  </Text>
                </View>

                {notification.createdAt && (
                  <Text style={[styles.dateText, { color: theme.subtextColor }]}>
                    {new Date(notification.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </Text>
                )}
              </View>

              {!!cleanBody && (
                <Text style={[styles.body, { color: theme.subtextColor }]} numberOfLines={2}>
                  {cleanBody}
                </Text>
              )}

              {notification.expiryTime && !isExpired && timeLeft !== "" && (
                <View style={styles.timerContainer}>
                  <Ionicons name="time-outline" size={13} color={theme.iconColor} />
                  <Text style={[styles.timerText, { color: theme.iconColor }]}>Expires in {timeLeft}</Text>
                </View>
              )}

              {notification.expiryTime && isExpired && (
                <View style={styles.expiredPill}>
                  <Ionicons name="time-outline" size={12} color="#7A6E68" />
                  <Text style={styles.expiredPillText}>Expired</Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </Pressable>
    </ReanimatedSwipeable>
  );
};

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState([]);
  const [readIds, setReadIds] = useState(new Set());
  const [deletedIds, setDeletedIds] = useState(new Set());

  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  // Load state on mount
  useEffect(() => {
    const loadState = async () => {
      try {
        const storedRead = await AsyncStorage.getItem(NOTIFICATION_READ_KEY);
        const storedDeleted = await AsyncStorage.getItem(NOTIFICATION_DELETED_KEY);

        if (storedRead) setReadIds(new Set(JSON.parse(storedRead)));
        if (storedDeleted) setDeletedIds(new Set(JSON.parse(storedDeleted)));
      } catch (e) {
        console.error("Error loading notification state from local storage", e);
      }
    };
    loadState();
  }, []);

  // Fetch initial page after state loads
  useEffect(() => {
    loadNotifications(1);
    pushPageView({
      page_name: "Notifications",
      location_id: "notifications_page",
      source: Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : "Web",
    });
  }, []);

  const loadNotifications = async (pageNumber) => {
    if (!hasMore && pageNumber !== 1) return;

    try {
      if (pageNumber === 1) setIsLoading(true);
      else setIsLoadingMore(true);

      const data = await fetchNotificationsHistory({ page: pageNumber, limit: 10 });

      if (data.length < 10) {
        setHasMore(false);
      }

      setNotifications(prev => pageNumber === 1 ? data : [...prev, ...data]);
      setPage(pageNumber);
    } catch (error) {
      console.error("Failed to load notifications:", error);
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  const handleLoadMore = () => {
    if (!isLoading && !isLoadingMore && hasMore) {
      loadNotifications(page + 1);
    }
  };

  const handleRead = async (id) => {
    if (!id) return;
    const newReadSet = new Set(readIds);
    newReadSet.add(id);
    setReadIds(newReadSet);
    try {
      await AsyncStorage.setItem(NOTIFICATION_READ_KEY, JSON.stringify([...newReadSet]));
    } catch (e) { }
  };

  const handleDelete = async (id) => {
    if (!id) return;
    const newDeletedSet = new Set(deletedIds);
    newDeletedSet.add(id);
    setDeletedIds(newDeletedSet);
    try {
      await AsyncStorage.setItem(NOTIFICATION_DELETED_KEY, JSON.stringify([...newDeletedSet]));
    } catch (e) { }
  };

  const displayableNotifications = notifications.filter(n => !deletedIds.has(n.id));

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <AppHeader title="Notifications" isListing={true} centerTitle={true} />

      <View style={styles.content}>
        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : displayableNotifications.length === 0 ? (
          <View style={styles.centerContainer}>
            <View style={styles.emptyIcon}><Ionicons name="notifications-off-outline" size={28} color={THEME.brand} /></View>
            <Text style={styles.emptyText}>No notifications yet.</Text>
          </View>
        ) : (
          <FlatList
            data={displayableNotifications}
            keyExtractor={(item, index) => item.id || index.toString()}
            contentContainerStyle={styles.listContainer}
            renderItem={({ item }) => (
              <NotificationItem
                notification={item}
                isRead={readIds.has(item.id)}
                onRead={handleRead}
                onDelete={handleDelete}
              />
            )}
            showsVerticalScrollIndicator={false}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={() => (
              <View style={styles.footerContainer}>
                {isLoadingMore ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : !hasMore && displayableNotifications.length > 0 ? (
                  <Text style={styles.noMoreText}>You've reached the end!</Text>
                ) : null}
              </View>
            )}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

// Themed to match home / PLP / PDP / checkout (CART_TYPE + appTheme).
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F8F8" },
  content: { flex: 1, backgroundColor: "#F8F8F8" },
  centerContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: THEME.warmTint, justifyContent: "center", alignItems: "center" },
  emptyText: { ...CART_TYPE.heading, marginTop: 14 },
  listContainer: { padding: 14, gap: 10 },
  swipeContainer: {
    borderRadius: 16,
    overflow: "hidden",
  },
  notificationCard: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: "center",
  },
  cardContent: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  cardContentExpired: { opacity: 0.58 },
  iconContainer: { alignItems: "center", justifyContent: "center", width: 42, height: 42, borderRadius: 12, marginTop: 2 },
  textContainer: { flex: 1, justifyContent: "center" },
  titleContainer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 4 },
  titleLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: THEME.brand,
  },
  title: { ...CART_TYPE.heading, fontSize: 14, flex: 1 },
  body: { ...CART_TYPE.body, fontSize: 12.5, lineHeight: 18 },
  timerContainer: { flexDirection: "row", alignItems: "center", marginTop: 8, gap: 4 },
  timerText: { ...CART_TYPE.badge, fontWeight: "600" },
  expiredPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: "#F3F0EE",
  },
  expiredPillText: {
    ...CART_TYPE.caption,
    fontSize: 11,
    fontWeight: "600",
    color: "#7A6E68",
  },
  dateText: { ...CART_TYPE.caption, fontSize: 11, fontWeight: "500" },
  deleteAction: {
    backgroundColor: "#B42318",
    justifyContent: "center",
    alignItems: "center",
    width: 80,
  },
  deleteActionContent: { alignItems: "center", justifyContent: "center" },
  deleteActionText: { ...CART_TYPE.badge, color: "#FFFFFF", marginTop: 4 },
  footerContainer: { paddingVertical: 20, alignItems: "center", justifyContent: "center" },
  noMoreText: { ...CART_TYPE.caption },
});
