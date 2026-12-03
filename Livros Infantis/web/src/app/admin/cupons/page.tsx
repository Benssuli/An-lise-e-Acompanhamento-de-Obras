import { requireAdmin } from "@/lib/auth";
import { formatBRL, formatDate } from "@/lib/format";
import { toggleCoupon } from "./actions";
import { CouponForm } from "./coupon-form";

export default async function AdminCoupons() {
  const { supabase } = await requireAdmin("/admin/cupons");
  const { data } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Cupons</h1>
      <div className="card"><CouponForm /></div>
      <table className="w-full text-sm">
        <thead className="text-left text-gray-500">
          <tr><th>Código</th><th>Desconto</th><th>Mínimo</th><th>Usos</th><th>Validade</th><th></th></tr>
        </thead>
        <tbody>
          {(data ?? []).map((c) => (
            <tr key={c.id} className={`border-t ${c.is_active ? "" : "text-gray-400"}`}>
              <td className="py-2 font-mono">{c.code}</td>
              <td>{c.type === "percent" ? `${c.value}%` : formatBRL(c.value)}</td>
              <td>{formatBRL(c.min_order_cents)}</td>
              <td>{c.redemptions_count}{c.max_redemptions ? ` / ${c.max_redemptions}` : ""} · {c.per_user_limit}/cliente</td>
              <td>{c.starts_at ? formatDate(c.starts_at) : "—"} até {c.ends_at ? formatDate(c.ends_at) : "—"}</td>
              <td>
                <form action={toggleCoupon.bind(null, c.id, !c.is_active)}>
                  <button className="text-xs underline">{c.is_active ? "Desativar" : "Ativar"}</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
