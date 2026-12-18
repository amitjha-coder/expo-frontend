import { Pressable, StyleSheet, View } from "react-native";

export function Pagination({ length, currentIndex, onPressDot }) {
  return (
    <View style={styles.container}>
      {Array.from({ length }).map((_, i) => {
        const isActive = i === currentIndex;
        return (
          <Pressable
            key={i}
            onPress={() => onPressDot(i)}
            style={styles.pressable}
          >
            <View
              style={[
                styles.dot,
                isActive && styles.activeDot,
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
  },
  pressable: {
    marginHorizontal: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255, 255, 255, 0.5)",
  },
  activeDot: {
    width: 16,
    backgroundColor: "#fff",
  },
});
