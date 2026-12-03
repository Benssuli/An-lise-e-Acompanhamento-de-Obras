import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Portabilidade (LGPD art. 18): export_my_data() é SECURITY INVOKER → a RLS limita aos dados do titular
export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data, error } = await supabase.rpc("export_my_data");
  if (error) return NextResponse.json({ error: "export_failed" }, { status: 500 });

  // Registro de atendimento da solicitação (prestação de contas)
  await createAdminClient()
    .from("lgpd_requests")
    .insert({ user_id: auth.claims.sub, request_type: "export", status: "completed", completed_at: new Date().toISOString() });

  const body = JSON.stringify({ email: auth.claims.email ?? null, ...(data as object) }, null, 2);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="meus-dados-livros-infantis.json"`,
      "Cache-Control": "no-store",
    },
  });
}
