import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// OAuth (Google), link mágico e confirmação de e-mail (fluxo PKCE com ?code=)
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${SITE_URL}${next}`);
  }
  return NextResponse.redirect(`${SITE_URL}/entrar?erro=callback`);
}
