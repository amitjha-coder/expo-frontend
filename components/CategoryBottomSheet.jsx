import BottomSheet, { BottomSheetBackdrop } from "@gorhom/bottom-sheet";
import { forwardRef, useMemo } from "react";
import { Text, View } from "react-native";

const CategoryBottomSheet = forwardRef((props, ref) => {
  const snapPoints = useMemo(() => ["50%", "85%"], []);

  return (
    <BottomSheet
      ref={ref}
      index={-1}
      snapPoints={snapPoints}
      enablePanDownToClose
      backdropComponent={(backdropProps) => (
        <BottomSheetBackdrop
          {...backdropProps}
          appearsOnIndex={0}
          disappearsOnIndex={-1}
          opacity={0.4}
        />
      )}
    >
      <View style={{ padding: 20 }}>
        <Text style={{ fontSize: 18, fontWeight: "600" }}>
          Categories
        </Text>
      </View>
    </BottomSheet>
  );
});

export default CategoryBottomSheet;
