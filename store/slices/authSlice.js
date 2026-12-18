import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  isLoggedIn: false,
  otpRequested: false,
  mobile: null,
  user: null,
  accessToken: null,
  customerId: null,
  expiresAt: null, // token expiry
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    requestOtp(state, action) {
      state.otpRequested = true;
      state.mobile = action.payload;
    },

    loginSuccess(state, action) {
      const { user, token, accessToken, expiresAt } = action.payload;
      const finalToken = token || accessToken || null;

      state.isLoggedIn = true;
      state.user = user;
      state.accessToken = finalToken;
      state.customerId = user?.id || user?.customer?.id || null;
      state.expiresAt = expiresAt || null;
      state.otpRequested = false;
    },

    setUser(state, action) {
      state.user = action.payload;
    },

    // Merge changed fields (e.g. firstName / lastName / email after a profile save)
    // into the logged-in user without dropping the rest of it.
    updateUser(state, action) {
      if (!action.payload || typeof action.payload !== "object") return;
      state.user = { ...(state.user || {}), ...action.payload };
    },

    logout() {
      return initialState; // 🔥 full reset
    },
  },
});

export const {
  requestOtp,
  loginSuccess,
  logout,
  setUser,
  updateUser,
} = authSlice.actions;

export default authSlice.reducer;