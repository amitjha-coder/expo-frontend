import React, { useState } from "react";
import { Modal, Platform, Pressable, Text, View, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { CART_INK, CART_TYPE } from "@/constants/cartType";
import { THEME, THEME_UI } from "@/constants/appTheme";

/**
 * Tap-to-pick date field used for Date of Birth / Anniversary.
 *  - Android: system date dialog
 *  - iOS: bottom sheet with the spinner picker + Done
 *  - Web: native <input type="date"> (the community picker does not render on web)
 *
 * value / onChange use the string `format` the screen already stores:
 *   "YYYY-MM-DD" (My Account) or "DD-MM-YYYY" (Rewards).
 */
const pad = (n) => String(n).padStart(2, "0");

export function parseDateString(value, format = "YYYY-MM-DD") {
  const raw = String(value || "").trim().split("T")[0];
  if (!raw) return null;
  const parts = raw.split(/[-/]/).map(Number);
  if (parts.length !== 3 || parts.some((n) => !n)) return null;
  let y;
  let m;
  let d;
  if (parts[0] > 31) {
    [y, m, d] = parts;
  } else if (parts[2] > 31) {
    [d, m, y] = parts;
  } else {
    [y, m, d] = format === "DD-MM-YYYY" ? [parts[2], parts[1], parts[0]] : parts;
  }
  if (y < 1900 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateString(date, format = "YYYY-MM-DD") {
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  return format === "DD-MM-YYYY" ? `${d}-${m}-${y}` : `${y}-${m}-${d}`;
}

const toIso = (date) => (date ? formatDateString(date, "YYYY-MM-DD") : "");
const displayText = (date) =>
  date ? date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "";

export default function DateField({
  value,
  onChange,
  format = "YYYY-MM-DD",
  placeholder = "Select date",
  maximumDate = new Date(),
  minimumDate = new Date(1920, 0, 1),
  style,
  accessibilityLabel,
}) {
  const date = parseDateString(value, format);
  const [iosOpen, setIosOpen] = useState(false);
  const [iosTemp, setIosTemp] = useState(date || new Date(1995, 0, 1));
  const fallback = date || new Date(1995, 0, 1);

  if (Platform.OS === "web") {
    // RN-web renders host DOM elements, so a real date input gives the browser's own picker.
    return (
      <View style={[styles.field, style]}>
        {React.createElement("input", {
          type: "date",
          value: toIso(date),
          max: toIso(maximumDate),
          min: toIso(minimumDate),
          "aria-label": accessibilityLabel || placeholder,
          onChange: (e) => {
            const picked = parseDateString(e.target.value, "YYYY-MM-DD");
            onChange?.(picked ? formatDateString(picked, format) : "");
          },
          style: webInputStyle(!!date),
        })}
      </View>
    );
  }

  const open = () => {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: fallback,
        mode: "date",
        maximumDate,
        minimumDate,
        onChange: (event, picked) => {
          if (event.type === "set" && picked) onChange?.(formatDateString(picked, format));
        },
      });
      return;
    }
    setIosTemp(fallback);
    setIosOpen(true);
  };

  return (
    <>
      <Pressable
        onPress={open}
        style={[styles.field, style]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || placeholder}
        accessibilityValue={{ text: displayText(date) || "Not set" }}
      >
        <Text style={[styles.value, !date && styles.placeholder]} numberOfLines={1}>
          {displayText(date) || placeholder}
        </Text>
        <Ionicons name="calendar-outline" size={18} color={CART_INK.secondary} />
      </Pressable>

      {Platform.OS === "ios" && (
        <Modal visible={iosOpen} transparent animationType="slide" onRequestClose={() => setIosOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setIosOpen(false)} accessibilityLabel="Close date picker" />
          <View style={styles.sheet}>
            <View style={styles.sheetBar}>
              <Pressable onPress={() => setIosOpen(false)} hitSlop={10} accessibilityRole="button">
                <Text style={styles.sheetCancel}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  onChange?.(formatDateString(iosTemp, format));
                  setIosOpen(false);
                }}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={styles.sheetDone}>Done</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={iosTemp}
              mode="date"
              display="spinner"
              maximumDate={maximumDate}
              minimumDate={minimumDate}
              onChange={(_, picked) => picked && setIosTemp(picked)}
              textColor={CART_INK.primary}
              themeVariant="light"
            />
          </View>
        </Modal>
      )}
    </>
  );
}

function webInputStyle(hasValue) {
  return {
    flex: 1,
    width: "100%",
    border: "none",
    outline: "none",
    background: "transparent",
    fontFamily: "Figtree, system-ui, sans-serif",
    fontSize: 14,
    color: hasValue ? CART_INK.primary : THEME.placeholder,
    padding: 0,
    minHeight: 22,
  };
}

const styles = StyleSheet.create({
  field: {
    ...THEME_UI.input,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  value: { ...CART_TYPE.body, color: CART_INK.primary, flex: 1 },
  placeholder: { color: THEME.placeholder },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  sheet: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingBottom: 28 },
  sheetBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  sheetCancel: { ...CART_TYPE.body, color: CART_INK.secondary },
  sheetDone: { ...CART_TYPE.body, fontWeight: "600", color: THEME.brand },
});
