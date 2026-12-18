import { Platform } from "react-native";

let storage;

if (Platform.OS === "web") {
  storage = {
    getItem: (key) => {
      try {
        return Promise.resolve(localStorage.getItem(key));
      } catch {
        return Promise.resolve(null);
      }
    },
    setItem: (key, value) => {
      try {
        localStorage.setItem(key, value);
        return Promise.resolve(true);
      } catch {
        return Promise.resolve(false);
      }
    },
    removeItem: (key) => {
      try {
        localStorage.removeItem(key);
        return Promise.resolve();
      } catch {
        return Promise.resolve();
      }
    },
  };
} else {
  storage =
    require("@react-native-async-storage/async-storage").default;
}

export default storage;