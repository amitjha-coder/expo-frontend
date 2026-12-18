import { useState } from "react";

let authState = {
  isLoggedIn: false,
  otpRequested: false,
};

export function useAuthState() {
  const [, rerender] = useState(0);

  return {
    isLoggedIn: authState.isLoggedIn,
    otpRequested: authState.otpRequested,

    requestOtp() {
      authState.otpRequested = true;
      rerender(n => n + 1);
    },

    login() {
      authState.isLoggedIn = true;
      authState.otpRequested = false;
      rerender(n => n + 1);
    },

    logout() {
      authState.isLoggedIn = false;
      authState.otpRequested = false;
      rerender(n => n + 1);
    },
  };
}
