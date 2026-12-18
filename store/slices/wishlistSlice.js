import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  items: [], // Array of product IDs or full objects
  totalCount: 0,
};

const wishlistSlice = createSlice({
  name: "wishlist",
  initialState,
  reducers: {
    setWishlistData: (state, action) => {
      state.items = action.payload || [];
      state.totalCount = (action.payload || []).length;
    },
    addToWishlistLocal: (state, action) => {
      // action.payload is the product object or ID
      const exists = state.items.some(item => 
        (item.productId === action.payload.productId) || 
        (item === action.payload)
      );
      if (!exists) {
        state.items.push(action.payload);
        state.totalCount = state.items.length;
      }
    },
    removeFromWishlistLocal: (state, action) => {
      const productId = action.payload;
      state.items = state.items.filter(item => 
        (item.productId !== productId) && (item !== productId)
      );
      state.totalCount = state.items.length;
    },
    clearWishlist: (state) => {
      state.items = [];
      state.totalCount = 0;
    }
  },
});

export const { 
  setWishlistData, 
  addToWishlistLocal, 
  removeFromWishlistLocal, 
  clearWishlist 
} = wishlistSlice.actions;

export default wishlistSlice.reducer;
