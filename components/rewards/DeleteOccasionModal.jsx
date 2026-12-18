import React from "react";
import { Platform, Modal, View, Text, TouchableOpacity, StyleSheet } from "react-native";

export default function DeleteOccasionModal({ visible, occasion, onConfirm, onCancel }) {
  if (!visible || !occasion) return null;

  return (
    <Modal visible={visible} animationType="fade" transparent={true} onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.content}>
          <Text style={styles.title}>Delete Occasion?</Text>
          <Text style={styles.message}>
            Are you sure you want to delete <Text style={{ fontFamily: 'Figtree', fontWeight: '600' }}>{occasion.occasion_title}</Text>? This action cannot be undone.
          </Text>
          
          <View style={styles.row}>
            <TouchableOpacity style={styles.btnOutline} onPress={onCancel}>
              <Text style={styles.btnOutlineText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnDanger} onPress={onConfirm}>
              <Text style={styles.btnDangerText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  content: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 25,
    width: "100%",
    maxWidth: 400,
  },
  title: {
    fontSize: 20,
    fontFamily: "Figtree", fontWeight: "700",
    color: "#333",
    marginBottom: 10,
  },
  message: {
    fontSize: 15,
    fontFamily: "Figtree", fontWeight: "400",
    color: "#555",
    lineHeight: 22,
    marginBottom: 25,
  },
  row: {
    flexDirection: "row",
    gap: 15,
  },
  btnOutline: {
    flex: 1,
    paddingVertical: Platform.OS === 'ios' ? 16 : 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ccc",
    alignItems: "center",
  },
  btnOutlineText: {
    fontSize: 16,
    fontFamily: "Figtree", fontWeight: "600",
    color: "#333",
  },
  btnDanger: {
    flex: 1,
    paddingVertical: Platform.OS === 'ios' ? 16 : 12,
    borderRadius: 8,
    backgroundColor: "#d32f2f",
    alignItems: "center",
  },
  btnDangerText: {
    fontSize: 16,
    fontFamily: "Figtree", fontWeight: "600",
    color: "#fff",
  },
});
