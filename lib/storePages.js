/*
 * Store data now comes directly from Dashboard -> Stores (`store_inventory.locations`)
 * via the app backend's `/api/stores` endpoint (no hardcoded store URLs or overrides).
 */

export async function fetchStorePages() {
  return [];
}

export function withStorePage(store) {
  if (!store) return store;
  return {
    ...store,
    openingSoon: store.status === "opening_soon" || Boolean(store.openingSoon),
  };
}
