import React, { useEffect, useRef } from "react";
import { Modal, View, Text, TouchableOpacity, StatusBar, Linking, Alert, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { WebView } from "react-native-webview";
import { buildRazorpayCheckoutHtml } from "@/lib/dgrpApi";

async function openUpiAppUrl(url) {
  let target = url;
  let fallback = null;
  if (url.startsWith("intent://")) {
    const hashIndex = url.indexOf("#Intent;");
    const path = url.slice("intent://".length, hashIndex > -1 ? hashIndex : undefined);
    const params = hashIndex > -1 ? url.slice(hashIndex + "#Intent;".length) : "";
    const scheme = params.match(/(?:^|;)scheme=([^;]+)/)?.[1];
    const fallbackParam = params.match(/(?:^|;)S\.browser_fallback_url=([^;]+)/)?.[1];
    if (fallbackParam) fallback = decodeURIComponent(fallbackParam);
    target = scheme ? `${scheme}://${path}` : fallback || url;
  }
  try {
    await Linking.openURL(target);
  } catch {
    if (fallback) {
      try {
        await Linking.openURL(fallback);
        return;
      } catch {
        // fall through
      }
    }
    Alert.alert(
      "UPI app not found",
      "Install a UPI app such as PhonePe, Google Pay, or Paytm, or pay with a UPI ID or card on this screen."
    );
  }
}

function loadWebRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function DgrpRazorpayModal({
  visible,
  options,
  title = "Complete DGRP Payment",
  onSuccess,
  onDismiss,
  onError,
}) {
  const insets = useSafeAreaInsets();
  const webOpenedOrderRef = useRef(null);

  // On Expo Web, open Razorpay's web checkout.js directly (react-native-webview is native-only).
  useEffect(() => {
    if (Platform.OS !== "web" || !visible || !options?.order_id) return;
    if (webOpenedOrderRef.current === options.order_id) return;
    webOpenedOrderRef.current = options.order_id;

    let cancelled = false;
    loadWebRazorpayScript().then((loaded) => {
      if (cancelled) return;
      if (!loaded || !window.Razorpay) {
        webOpenedOrderRef.current = null;
        onError?.({ description: "Unable to load Razorpay checkout script" });
        return;
      }
      const rzp = new window.Razorpay({
        ...options,
        handler: (response) => {
          webOpenedOrderRef.current = null;
          onSuccess?.(response);
        },
        modal: {
          ondismiss: () => {
            webOpenedOrderRef.current = null;
            onDismiss?.();
          },
        },
      });
      rzp.on("payment.failed", (resp) => {
        webOpenedOrderRef.current = null;
        onError?.(resp?.error || { description: "Payment failed" });
      });
      rzp.open();
    });

    return () => {
      cancelled = true;
    };
  }, [visible, options, onSuccess, onDismiss, onError]);

  if (Platform.OS === "web") {
    return null;
  }

  const handleNavigation = (request) => {
    const url = String(request?.url || "");
    if (!url || /^javascript:/i.test(url)) return false;
    if (/^(https?|about|data|blob):/i.test(url)) return true;
    openUpiAppUrl(url);
    return false;
  };

  const handleMessage = (event) => {
    try {
      const parsed = JSON.parse(event?.nativeEvent?.data || "{}");
      if (parsed.event === "success") {
        onSuccess?.(parsed.data);
      } else if (parsed.event === "dismiss") {
        onDismiss?.();
      } else if (parsed.event === "error") {
        onError?.(parsed.data);
      }
    } catch {
      // ignore malformed messages
    }
  };

  return (
    <Modal
      visible={Boolean(visible && options)}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => onDismiss?.()}
    >
      <View style={{ flex: 1, backgroundColor: "#FFFFFF", paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View
          style={{
            paddingHorizontal: 16,
            paddingVertical: 14,
            borderBottomWidth: 1,
            borderBottomColor: "#EFEAE6",
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <TouchableOpacity onPress={() => onDismiss?.()} hitSlop={10}>
            <Ionicons name="close" size={24} color="#261C1A" />
          </TouchableOpacity>
          <Text style={{ fontFamily: "Figtree", fontSize: 16, fontWeight: "600", color: "#261C1A", marginLeft: 14 }}>
            {title}
          </Text>
        </View>
        {options && (
          <WebView
            key={options.order_id}
            originWhitelist={["*"]}
            javaScriptEnabled
            domStorageEnabled
            thirdPartyCookiesEnabled
            sharedCookiesEnabled
            setSupportMultipleWindows={false}
            onShouldStartLoadWithRequest={handleNavigation}
            source={{ baseUrl: "https://lucirajewelry.com", html: buildRazorpayCheckoutHtml(options) }}
            onMessage={handleMessage}
            style={{ flex: 1 }}
          />
        )}
      </View>
    </Modal>
  );
}
