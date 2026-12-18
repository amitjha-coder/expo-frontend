import React, { useState, useEffect, useRef } from "react";
import {
  Modal,
  View,
  TouchableOpacity,
  Animated,
  StyleSheet,
  Platform,
  Keyboard,
  KeyboardAvoidingView,
  useWindowDimensions,
} from "react-native";
import { useKeyboardHeight } from "@/hooks/useKeyboardHeight";

export default function SlideUpModal({ visible, onClose, children, contentStyle }) {
  const [showModal, setShowModal] = useState(visible);
  const { height: screenHeight } = useWindowDimensions();
  const slideAnim = useRef(new Animated.Value(screenHeight)).current;
  const keyboardHeight = useKeyboardHeight();

  useEffect(() => {
    if (visible) {
      setShowModal(true);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Keyboard.dismiss();
      Animated.timing(slideAnim, {
        toValue: screenHeight,
        duration: 260,
        useNativeDriver: true,
      }).start(() => setShowModal(false));
    }
  }, [visible, screenHeight, slideAnim]);

  const handleClose = () => {
    Keyboard.dismiss();
    onClose?.();
  };

  // On Android, Modal windows often don't resize with the soft keyboard (especially edge-to-edge).
  // Lifting the sheet by keyboardHeight and clamping maxHeight keeps every input visible and scrollable.
  const androidBottomLift = Platform.OS === "android" ? keyboardHeight : 0;
  const dynamicMaxHeight =
    keyboardHeight > 0
      ? Math.max(240, screenHeight - keyboardHeight - 48)
      : Math.round(screenHeight * 0.9);

  const sheetBody = (
    <View style={[styles.modalOverlay, { paddingBottom: androidBottomLift }]}>
      <TouchableOpacity style={StyleSheet.absoluteFill} onPress={handleClose} activeOpacity={1} />
      <Animated.View
        style={[
          styles.modalContent,
          contentStyle,
          { maxHeight: dynamicMaxHeight, transform: [{ translateY: slideAnim }] },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );

  return (
    <Modal
      visible={showModal}
      animationType="fade"
      transparent={true}
      statusBarTranslucent={Platform.OS === "android"}
      onRequestClose={handleClose}
    >
      {Platform.OS === "ios" ? (
        <KeyboardAvoidingView behavior="padding" style={styles.kav}>
          {sheetBody}
        </KeyboardAvoidingView>
      ) : (
        sheetBody
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  kav: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    minHeight: 200,
    paddingBottom: 40,
  },
});
