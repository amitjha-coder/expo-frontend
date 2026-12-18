import React from "react";
import { COLORS } from "@/constants/colors";
import { router } from "expo-router";
import { Alert, StyleSheet, Text, TouchableOpacity, Platform } from "react-native";
import { useDispatch } from "react-redux";
import { performFullLogout } from "@/utils/logoutHelper";

export default function LogoutButton() {
  const dispatch = useDispatch();

  const handleLogout = () => {
    if (Platform.OS === "web") {
      const confirmLogout = typeof window !== "undefined" ? window.confirm("Are you sure you want to logout?") : true;
      if (confirmLogout) {
        performFullLogout(dispatch, router);
      }
      return;
    }
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: () => performFullLogout(dispatch, router),
      },
    ]);
  };

  return (
    <TouchableOpacity style={styles.button} onPress={handleLogout}>
      <Text style={styles.text}>Logout</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: COLORS.primary,
    paddingVertical: Platform.OS === 'ios' ? 18 : 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 20,
  },
  text: {
    color: COLORS.textInverse,
    fontSize: 16,
    fontWeight: "600",
  },
});
