import { StyleSheet, View } from "react-native";
import { VideoView, useVideoPlayer } from "expo-video";
import { useEffect, useRef } from "react";

const VideoSlide = ({ source, isActive, onDuration, style }) => {
  const player = useVideoPlayer(source, (player) => {
    player.loop = true;
    player.muted = true;
  });

  // Keep the latest callback without re-subscribing to player events every render.
  const onDurationRef = useRef(onDuration);
  useEffect(() => {
    onDurationRef.current = onDuration;
  });

  /* ⏱ Report real clip length (shown on the gallery's video thumbnail, e.g. "0:08") */
  useEffect(() => {
    if (!player) return;
    const report = (seconds) => {
      if (Number.isFinite(seconds) && seconds > 0) onDurationRef.current?.(seconds);
    };
    report(player.duration);
    // Native emits "sourceLoad" with the duration; web only emits "statusChange" -> readyToPlay.
    const subs = [
      player.addListener("sourceLoad", (payload) => report(payload?.duration)),
      player.addListener("statusChange", (payload) => {
        if (payload?.status === "readyToPlay") report(player.duration);
      }),
    ];
    return () => subs.forEach((sub) => sub?.remove());
  }, [player]);

  /* ▶️ Play / Pause based on active slide */
  useEffect(() => {
    if (!player) return;

    if (isActive) {
      player.play();
    } else {
      player.pause();
      player.currentTime = 0; // 🔥 Reset video when not active (optional but premium feel)
    }
  }, [isActive, player]);

  return (
    <View style={[styles.container, style]}>
      <VideoView
        player={player}
        style={styles.video}
        nativeControls={false}          // ❌ No controls even on tap
        allowsPictureInPicture={false}  // ❌ No PiP
        contentFit="contain"            // ✅ Never crop the clip (matches gallery images)
      />
    </View>
  );
};

export default VideoSlide;

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: "100%",
    backgroundColor: "#F6F4F2",
    overflow: "hidden",
  },
  video: {
    width: "100%",
    height: "100%",
  },
});
