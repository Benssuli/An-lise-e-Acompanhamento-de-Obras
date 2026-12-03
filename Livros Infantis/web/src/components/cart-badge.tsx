"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";

export function CartBadge() {
  const count = useCart().reduce((n, i) => n + i.quantity, 0);
  return (
    <Link href="/carrinho" className="relative hover:text-brand" aria-label={`Carrinho com ${count} itens`}>
      🛒
      {count > 0 && (
        <span className="absolute -right-3 -top-2 rounded-full bg-brand px-1.5 text-xs font-bold text-white">{count}</span>
      )}
    </Link>
  );
}
