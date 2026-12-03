"use client";

import { useSyncExternalStore } from "react";

export type CartItem = { variantId: string; quantity: number };

const KEY = "li-cart-v1";
const EVENT = "li-cart-change";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function read(): CartItem[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((i) => i && typeof i.variantId === "string" && UUID.test(i.variantId))
      .map((i) => ({ variantId: i.variantId, quantity: Math.min(99, Math.max(1, Number(i.quantity) || 1)) }));
  } catch {
    return [];
  }
}

let cache: { raw: string | null; items: CartItem[] } = { raw: null, items: [] };
function snapshot(): CartItem[] {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) cache = { raw, items: read() };
  return cache.items;
}

function write(items: CartItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(EVENT));
}

export function addToCart(variantId: string, quantity = 1, maxOne = false) {
  const items = read();
  const found = items.find((i) => i.variantId === variantId);
  if (found) found.quantity = maxOne ? 1 : Math.min(99, found.quantity + quantity);
  else items.push({ variantId, quantity: maxOne ? 1 : quantity });
  write(items);
}

export function setQuantity(variantId: string, quantity: number) {
  write(read().map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(99, Math.max(1, quantity)) } : i)));
}

export function removeFromCart(variantId: string) {
  write(read().filter((i) => i.variantId !== variantId));
}

export function clearCart() {
  write([]);
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

const EMPTY: CartItem[] = [];
export function useCart(): CartItem[] {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}
