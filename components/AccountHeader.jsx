import React from "react";
import AppHeader from "./AppHeader";
import { StatusBar } from "expo-status-bar";

export default function AccountHeader({ title, isCart, showCart }) {
  return (
    <>
      <StatusBar style="dark" />
      <AppHeader
        title={title}
        showMenu={false}
        centerTitle={false}
        isPDP={!isCart}
        isCart={isCart}
        showCart={showCart}
      />
    </>
  );
}
