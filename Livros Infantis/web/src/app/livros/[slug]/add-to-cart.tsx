"use client";

import { useState } from "react";
import { addToCart } from "@/lib/cart";

export function AddToCart({ variantId, digital, disabled }: { variantId: string; digital: boolean; disabled?: boolean }) {
  const [added, setAdded] = useState(false);
  return (
    <button
      type="button"
      className="btn-primary mt-2"
      disabled={disabled}
      onClick={() => {
        addToCart(variantId, 1, digital);
        setAdded(true);
      }}
    >
      {added ? "Adicionado ✓" : "Adicionar ao carrinho"}
    </button>
  );
}
