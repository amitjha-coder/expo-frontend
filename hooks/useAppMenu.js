import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import defaultCategoryApi from "@/assets/data/categoryApi";
import { API_BASE_URL } from "@/lib/api";

const APP_MENU_CACHE_KEY = "@lucira_app_menu_cache";

export const useAppMenu = () => {
  const [menuData, setMenuData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const fetchMenu = async () => {
      try {
        // 1. Try to load from cache first for instant display
        const cachedStr = await AsyncStorage.getItem(APP_MENU_CACHE_KEY);
        if (cachedStr && isMounted) {
          setMenuData(JSON.parse(cachedStr));
        }

        // 2. Fetch fresh data from backend
        const res = await fetch(`${API_BASE_URL}/api/app-menu`);
        if (res.ok) {
          const result = await res.json();
          if (result.success && result.data) {
            const serverData = result.data;
            if (isMounted) setMenuData(serverData);
            // Update cache silently
            await AsyncStorage.setItem(APP_MENU_CACHE_KEY, JSON.stringify(serverData));
          }
        }
      } catch (err) {
        console.warn("Failed to fetch dynamic app menu, falling back to cache/default:", err);
        if (!menuData && isMounted) {
           // Fallback to hardcoded if everything fails and cache is empty
           setMenuData(defaultCategoryApi.data);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchMenu();

    return () => {
      isMounted = false;
    };
  }, []);

  return { menuData, loading };
};
