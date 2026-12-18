import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Linking, Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

const JEWELRY_CONTEXTUAL_STRINGS = [
  "9KT",
  "Solitaire",
  "Mangalsutra",
  "Bracelet",
  "Bracelets",
  "Earrings",
  "Necklace",
  "Bangles",
  "Pendant",
  "Diamond Ring",
  "Gold Chain",
];

let cachedSpeechModule;

/**
 * Safely resolves ExpoSpeechRecognitionModule without throwing if an older
 * native binary loads this JS bundle via OTA update or runs inside Expo Go.
 */
function getSpeechRecognitionModule() {
  if (cachedSpeechModule !== undefined) return cachedSpeechModule;

  if (Platform.OS !== "web") {
    try {
      const nativeMod =
        typeof requireOptionalNativeModule === "function"
          ? requireOptionalNativeModule("ExpoSpeechRecognition")
          : null;
      if (!nativeMod) {
        cachedSpeechModule = null;
        return null;
      }
    } catch (_err) {
      cachedSpeechModule = null;
      return null;
    }
  }

  try {
    const pkg = require("expo-speech-recognition");
    cachedSpeechModule = pkg?.ExpoSpeechRecognitionModule || null;
  } catch (_err) {
    cachedSpeechModule = null;
  }

  return cachedSpeechModule;
}

function mapVoiceErrorMessage(code, message) {
  switch (code) {
    case "no-speech":
    case "speech-timeout":
      return "Didn't hear anything. Tap the mic and try again.";
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone or speech permission is required.";
    case "network":
      return "Network error during voice search. Check your connection.";
    case "audio-capture":
      return "Could not access the microphone. Try again.";
    case "busy":
      return "Voice recognition is busy right now. Try again in a moment.";
    default:
      return message || "Couldn't process voice input. Please try again.";
  }
}

function buildStartOptions(lang) {
  return {
    lang,
    interimResults: true,
    continuous: false,
    maxAlternatives: 1,
    contextualStrings: JEWELRY_CONTEXTUAL_STRINGS,
    iosTaskHint: "search",
    ...(Platform.OS === "android"
      ? { androidIntentOptions: { EXTRA_LANGUAGE_MODEL: "web_search" } }
      : {}),
  };
}

/**
 * Provides cross-platform voice-to-search state and controls backed by
 * `expo-speech-recognition`.
 */
export function useVoiceSearch({ onTranscript, onFinalResult } = {}) {
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState(null);

  const onTranscriptRef = useRef(onTranscript);
  const onFinalResultRef = useRef(onFinalResult);
  const manualAbortRef = useRef(false);
  const retriedFallbackLangRef = useRef(false);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
    onFinalResultRef.current = onFinalResult;
  }, [onTranscript, onFinalResult]);

  useEffect(() => {
    const speechMod = getSpeechRecognitionModule();
    if (!speechMod?.addListener) return undefined;

    const subscriptions = [
      speechMod.addListener("start", () => {
        setIsListening(true);
        setVoiceError(null);
      }),
      speechMod.addListener("result", (event) => {
        if (manualAbortRef.current) return;
        const transcript = String(event?.results?.[0]?.transcript || "").trim();
        if (!transcript) return;
        onTranscriptRef.current?.(transcript);
        if (event?.isFinal) {
          onFinalResultRef.current?.(transcript);
        }
      }),
      speechMod.addListener("nomatch", () => {
        setVoiceError("Didn't catch that. Tap the mic and try again.");
      }),
      speechMod.addListener("error", (event) => {
        const code = event?.error;
        if (code === "aborted" && manualAbortRef.current) {
          manualAbortRef.current = false;
          setIsListening(false);
          return;
        }
        if (code === "language-not-supported" && !retriedFallbackLangRef.current) {
          retriedFallbackLangRef.current = true;
          try {
            speechMod.start(buildStartOptions("en-US"));
            return;
          } catch (_fallbackErr) {
            // Fall through to error display below.
          }
        }
        setIsListening(false);
        setVoiceError(mapVoiceErrorMessage(code, event?.message));
      }),
      speechMod.addListener("end", () => {
        manualAbortRef.current = false;
        setIsListening(false);
      }),
    ];

    return () => {
      subscriptions.forEach((sub) => sub?.remove?.());
      try {
        manualAbortRef.current = true;
        speechMod.abort?.();
      } catch (_err) {
        // Ignore cleanup errors if recognizer was not active.
      }
    };
  }, []);

  const startVoiceSearch = useCallback(async () => {
    const speechMod = getSpeechRecognitionModule();
    if (!speechMod) {
      Alert.alert(
        "Voice Search Unavailable",
        "Voice search requires a build with speech recognition enabled. Please type your search for now."
      );
      return false;
    }

    if (
      typeof speechMod.isRecognitionAvailable === "function" &&
      !speechMod.isRecognitionAvailable()
    ) {
      const msg =
        Platform.OS === "web"
          ? "Voice search is not supported in this browser. Please type your search or use Chrome/Safari."
          : "Speech recognition is not available on this device. Ensure Google Speech Services or Siri dictation is enabled.";
      Alert.alert("Voice Search Unavailable", msg);
      return false;
    }

    try {
      const perm = await speechMod.requestPermissionsAsync();
      if (!perm?.granted) {
        if (perm?.canAskAgain === false && Platform.OS !== "web") {
          Alert.alert(
            "Microphone Permission Needed",
            "Allow Microphone and Speech Recognition access in Settings to search by voice.",
            [
              { text: "Cancel", style: "cancel" },
              { text: "Open Settings", onPress: () => Linking.openSettings() },
            ]
          );
        } else {
          setVoiceError("Microphone permission is needed for voice search.");
        }
        return false;
      }

      setVoiceError(null);
      manualAbortRef.current = false;
      retriedFallbackLangRef.current = false;
      speechMod.start(buildStartOptions("en-IN"));
      return true;
    } catch (err) {
      setIsListening(false);
      setVoiceError(err?.message || "Could not start voice search.");
      return false;
    }
  }, []);

  const stopVoiceSearch = useCallback(() => {
    const speechMod = getSpeechRecognitionModule();
    try {
      speechMod?.stop?.();
    } catch (_err) {
      setIsListening(false);
    }
  }, []);

  const abortVoiceSearch = useCallback(() => {
    const speechMod = getSpeechRecognitionModule();
    manualAbortRef.current = true;
    try {
      speechMod?.abort?.();
    } catch (_err) {
      // Ignore abort errors when already inactive.
    }
    setIsListening(false);
    setVoiceError(null);
  }, []);

  const toggleVoiceSearch = useCallback(() => {
    if (isListening) {
      stopVoiceSearch();
      return;
    }
    startVoiceSearch();
  }, [isListening, startVoiceSearch, stopVoiceSearch]);

  const clearVoiceError = useCallback(() => {
    setVoiceError(null);
  }, []);

  return {
    isListening,
    voiceError,
    startVoiceSearch,
    stopVoiceSearch,
    abortVoiceSearch,
    toggleVoiceSearch,
    clearVoiceError,
  };
}
