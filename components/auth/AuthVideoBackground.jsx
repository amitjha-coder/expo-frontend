// Full-screen looping video behind the whole auth flow (login → OTP → register).
// Mounted once by app/(auth)/_layout.jsx, so it never restarts between those screens.
//
// The video always comes from the CMS (db.lucirajewelry.com) — nothing is hardcoded:
//   1. "onboarding-screens": first item with a `video` (or an .mp4 link in `image`)
//   2. otherwise "hero-slider" (the Home banner), so changing the Home video
//      updates login too
// That item's `image` is the poster. With no video in either, the first CMS image
// is shown still; with nothing at all, just the dark backdrop.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, View, useWindowDimensions } from "react-native";
import { useFocusEffect, useIsFocused } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { VideoView, useVideoPlayer } from "expo-video";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";

import { fetchHomeComponent, API_BASE_URL } from "@/lib/api";
import { useFocusStatusBar } from "@/hooks/useFocusStatusBar";

export const AUTH_VIDEO_COMPONENT_ID = "onboarding-screens";
// Home banner component — same query key as components/HeroSlider.jsx, so the cache is shared.
const HOME_HERO_COMPONENT_ID = "hero-slider";
// Height / width assumed (4:5) until the player reports the real size of the video.
const DEFAULT_VIDEO_RATIO = 1350 / 1080;
// The video frame always reaches at least this far down the screen, so it runs
// behind the brand block and the top of the login sheet.
const MIN_FRAME_SCREEN_SHARE = 0.62;
// Same color as the auth layout's root, so the video fades into it seamlessly
const BACKDROP = "#1C1412";

const isVideoUrl = (url) =>
  typeof url === "string" &&
  (/\.(mp4|webm|mov|m4v|m3u8)(\?.*)?$/i.test(url.trim()) || url.includes("/videos/"));

const cmsItems = (raw) => (Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : []);
const stillImage = (item) =>
  (typeof item?.image === "string" && item.image.trim() && !isVideoUrl(item.image) && item.image.trim()) ||
  (typeof item?.backgroundImage === "string" && item.backgroundImage.trim()) ||
  "";

/** First CMS item with a video → { video, poster }. */
export function pickAuthMedia(raw) {
  for (const item of cmsItems(raw)) {
    const video =
      (typeof item?.video === "string" && item.video.trim()) ||
      (isVideoUrl(item?.image) ? item.image.trim() : "");
    if (!video) continue;
    return { video, poster: stillImage(item) };
  }
  return null;
}

/** First still image in a CMS component (used when there is no video at all). */
const pickStill = (raw) => cmsItems(raw).map(stillImage).find(Boolean) || "";

export default function AuthVideoBackground() {
  useFocusStatusBar("light");
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [videoRatio, setVideoRatio] = useState(DEFAULT_VIDEO_RATIO);

  const cmsQuery = (id) => ({
    queryKey: ["home-component", id, API_BASE_URL],
    queryFn: () => fetchHomeComponent(id),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 60 * 24,
  });
  const { data: onboarding } = useQuery(cmsQuery(AUTH_VIDEO_COMPONENT_ID));
  const { data: hero } = useQuery(cmsQuery(HOME_HERO_COMPONENT_ID));

  // Onboarding video first, else the Home banner video. Nothing hardcoded.
  const media = pickAuthMedia(onboarding) || pickAuthMedia(hero);
  const [failedSrc, setFailedSrc] = useState(null);
  // A video that can't be played is dropped; the poster / still image stays.
  const videoSrc = media && media.video !== failedSrc ? media.video : null;
  const poster = media?.poster || pickStill(onboarding) || pickStill(hero) || null;

  const player = useVideoPlayer(null, (p) => {
    p.loop = true;
    p.muted = true;
    // Don't take audio focus: calls/music on Android would otherwise pause it
    try {
      p.audioMixingMode = "mixWithOthers";
    } catch (e) {}
  });

  // Play whenever the auth flow is on screen and the app is in the foreground
  const shouldPlay = useRef(false);
  const currentSrc = useRef(null);
  const play = useCallback(() => {
    try {
      player.play();
    } catch (e) {}
  }, [player]);

  useEffect(() => {
    if (!videoSrc || currentSrc.current === videoSrc) return;
    currentSrc.current = videoSrc;
    let cancelled = false;
    (async () => {
      try {
        await player.replaceAsync(videoSrc);
      } catch (e) {
        if (!cancelled) setFailedSrc(videoSrc);
        return;
      }
      if (!cancelled && shouldPlay.current) play();
    })();
    return () => {
      cancelled = true;
    };
  }, [videoSrc, player, play]);

  useEffect(() => {
    shouldPlay.current = true;
    play();
    return () => {
      shouldPlay.current = false;
      try {
        player.pause();
      } catch (e) {}
    };
  }, [player, play]);

  useFocusEffect(
    useCallback(() => {
      shouldPlay.current = true;
      play();
      return () => {
        shouldPlay.current = false;
        try {
          player.pause();
        } catch (e) {}
      };
    }, [player, play])
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && shouldPlay.current) play();
    });
    return () => sub.remove();
  }, [play]);

  useEffect(() => {
    const subs = [
      // Resume after stalls or system interruptions while the flow is visible
      player.addListener("playingChange", (e) => {
        const isPlaying = typeof e === "boolean" ? e : e?.isPlaying;
        if (!isPlaying && shouldPlay.current && AppState.currentState === "active") {
          setTimeout(() => {
            if (shouldPlay.current) play();
          }, 400);
        }
      }),
      player.addListener("statusChange", (e) => {
        const status = typeof e === "string" ? e : e?.status;
        if (status === "readyToPlay" && shouldPlay.current) play();
        if (status === "error" && currentSrc.current) {
          setFailedSrc(currentSrc.current);
        }
      }),
      // Size the frame to the real video, in case the CMS video isn't 4:5
      player.addListener("sourceLoad", (e) => {
        const tracks = e?.availableVideoTracks || [];
        const size = tracks.find((t) => t?.size?.width && t?.size?.height)?.size;
        if (size) setVideoRatio(size.height / size.width);
      }),
    ];
    return () => subs.forEach((s) => s?.remove?.());
  }, [player, play]);

  const frameHeight = Math.min(
    screenHeight,
    Math.max(screenWidth * videoRatio, screenHeight * MIN_FRAME_SCREEN_SHARE)
  );

  return (
    <View style={[StyleSheet.absoluteFill, styles.backdrop]} pointerEvents="none">
      {/* Light icons over the dark video; released when the auth flow loses focus */}
      {isFocused && <StatusBar style="light" />}
      {/* The video is ~4:5 and a phone is ~9:19.5. Covering the whole screen
          zoomed it ~2.2x into a slice of the face, so instead it keeps (nearly)
          its own shape at the top and fades into the backdrop below. */}
      <View style={[styles.frame, { height: frameHeight }]}>
        {poster ? <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        {videoSrc ? (
          <VideoView
            player={player}
            // Explicit size: on web a <video> ignores `inset: 0` and renders at its
            // natural 1080x1350, so absoluteFill alone shows a zoomed-in corner.
            style={styles.fill}
            nativeControls={false}
            allowsPictureInPicture={false}
            contentFit="cover"
          />
        ) : null}
        <LinearGradient
          colors={["rgba(28,20,18,0)", BACKDROP]}
          style={[styles.bottomFade, { height: frameHeight * 0.35 }]}
        />
      </View>
      <LinearGradient
        colors={["rgba(20,12,10,0.45)", "rgba(20,12,10,0)"]}
        style={[styles.topScrim, { height: insets.top + 90 }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: BACKDROP,
  },
  frame: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
  },
  fill: {
    // Explicit absolute fill: RN 0.88 native no longer exports StyleSheet.absoluteFillObject.
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },
  bottomFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  topScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
});
