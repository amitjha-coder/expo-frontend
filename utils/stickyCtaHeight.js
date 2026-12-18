import { useSyncExternalStore } from "react";

const entries = new Map();
const listeners = new Set();
let activeHeight = 0;

function recompute() {
  let nextHeight = 0;
  for (const entry of entries.values()) {
    if (entry.focused && entry.height > 0) {
      nextHeight = entry.height;
    }
  }
  if (nextHeight !== activeHeight) {
    activeHeight = nextHeight;
    listeners.forEach((listener) => listener());
  }
}

export function updateStickyCta(instanceId, { height, focused }) {
  entries.set(instanceId, { height, focused });
  recompute();
}

export function removeStickyCta(instanceId) {
  if (entries.delete(instanceId)) {
    recompute();
  }
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return activeHeight;
}

export function useStickyCtaHeight() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/* Tracks scroll-based visibility for FloatingContactButton across scrolled screens */
const scrollEntries = new Map();
const scrollListeners = new Set();
let activeFloatingVisible = true;

function recomputeScroll() {
  let nextVisible = true;
  if (scrollEntries.size > 0) {
    nextVisible = false;
    for (const visible of scrollEntries.values()) {
      if (visible) {
        nextVisible = true;
        break;
      }
    }
  }
  if (nextVisible !== activeFloatingVisible) {
    activeFloatingVisible = nextVisible;
    scrollListeners.forEach((listener) => listener());
  }
}

export function updateFloatingScroll(instanceId, visible) {
  if (scrollEntries.get(instanceId) === Boolean(visible)) return;
  scrollEntries.set(instanceId, Boolean(visible));
  recomputeScroll();
}

export function removeFloatingScroll(instanceId) {
  if (scrollEntries.delete(instanceId)) {
    recomputeScroll();
  }
}

function subscribeScroll(listener) {
  scrollListeners.add(listener);
  return () => scrollListeners.delete(listener);
}

function getScrollSnapshot() {
  return activeFloatingVisible;
}

export function useFloatingButtonVisible() {
  return useSyncExternalStore(subscribeScroll, getScrollSnapshot, getScrollSnapshot);
}
