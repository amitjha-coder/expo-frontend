// utils/normalizeFilters.js
import { FILTER_CONFIG } from "./filterConfig";

export function normalizeFilters(rawFilters = {}) {
  return Object.entries(rawFilters)
    .map(([key, values]) => {
      const config = FILTER_CONFIG[key];
      if (!config || !values?.length) return null;

      return {
        key,
        label: config.label || key,
        order: config.order,
        values,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.order - b.order);
}
