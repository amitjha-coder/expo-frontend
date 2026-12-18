import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { persistReducer, persistStore } from "redux-persist";

import authReducer from "./slices/authSlice";
import cartReducer from "./slices/cartSlice";
import wishlistReducer from "./slices/wishlistSlice";
import storage from "./storage";

/* ================= REDUCERS ================= */

const rootReducer = combineReducers({
  auth: authReducer,
  cart: cartReducer,
  wishlist: wishlistReducer,
});

/* ================= PERSIST CONFIG ================= */

const persistConfig = {
  key: "root",
  version: 1,
  storage,
  whitelist: ["auth", "cart"], // persist only these
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

/* ================= STORE ================= */

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false, // required for redux-persist
    }),
  devTools: false,
});

/* ================= PERSISTOR ================= */

export const persistor = persistStore(store);