import { useCallback, useRef, useState } from "react";
import { fetchCategoryProducts } from "@/lib/api";

export const useCategoryProducts = (slug) => {
  const cacheRef = useRef(new Map());
  const debounceRef = useRef(null);

  const [products, setProducts] = useState([]);
  const [filters, setFilters] = useState({});
  const [cursor, setCursor] = useState(null);
  const [hasNextPage, setHasNextPage] = useState(true);
  const [loading, setLoading] = useState(false);

  const fetchData = useCallback(
    async ({ append = false, cursorParam = null, sort, filters }) => {
      const cacheKey = JSON.stringify({
        slug,
        sort,
        filters,
        cursorParam,
      });

      if (!append && cacheRef.current.has(cacheKey)) {
        const cached = cacheRef.current.get(cacheKey);
        setProducts(cached.products);
        setFilters(cached.filters);
        setCursor(cached.cursor);
        setHasNextPage(cached.hasNextPage);
        return;
      }

      setLoading(true);

      const res = await fetchCategoryProducts({
        handle: slug,
        limit: 50,
        cursor: cursorParam,
        sort,
        filters: JSON.stringify(filters),
      });

      const nextData = {
        products: append
          ? [...products, ...(res.products || [])]
          : res.products || [],
        filters: res.filters || {},
        cursor: res.pageInfo?.endCursor || null,
        hasNextPage: !!res.pageInfo?.hasNextPage,
      };

      cacheRef.current.set(cacheKey, nextData);

      setProducts(nextData.products);
      setFilters(nextData.filters);
      setCursor(nextData.cursor);
      setHasNextPage(nextData.hasNextPage);
      setLoading(false);
    },
    [slug, products]
  );

  const applyFiltersDebounced = useCallback(
    (params) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      debounceRef.current = setTimeout(() => {
        fetchData(params);
      }, 300);
    },
    [fetchData]
  );

  return {
    products,
    filters,
    cursor,
    hasNextPage,
    loading,
    fetchData,
    applyFiltersDebounced,
  };
};
