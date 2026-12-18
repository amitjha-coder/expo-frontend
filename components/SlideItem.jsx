import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import img0 from "../assets/purple-0.jpg";
import img1 from "../assets/purple-1.jpg";

export const PURPLE_IMAGES = [img0, img1];


export const SlideItem = (props) => {
  const {
    style,
    index = 0,
    rounded = false,
    testID,
    colorFill = false,
    source: sourceProp,
    ...animatedViewProps
  } = props;

  const source = useMemo(
    () => sourceProp || PURPLE_IMAGES[index % PURPLE_IMAGES.length],
    [index, sourceProp]
  );

  return (
    <Animated.View testID={testID} style={{ flex: 1 }} {...animatedViewProps}>
      {!colorFill && (
        <Animated.Image
          source={source}
          contentFit="cover"
          style={[
            styles.container,
            style,
            rounded && { borderRadius: 15 },
          ]}
        />
      )}

      {colorFill && (
        <View
          style={[
            styles.colorFill,
            rounded && { borderRadius: 15 },
          ]}
        />
      )}

      <View style={styles.overlay}>
        <View style={styles.overlayTextContainer}>
          <Text style={styles.overlayText}>{index}</Text>
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: "100%",
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
  },
  overlayText: {
    color: "white",
    fontSize: 20,
    fontWeight: "bold",
  },
  overlayTextContainer: {
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    padding: 10,
    borderRadius: 10,
    minWidth: 40,
    minHeight: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  colorFill: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "gray",
  },
});
