import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

// Link de e-mail com token_hash: funciona mesmo abrindo o e-mail em outro aparelho.
// Template: {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/minha-biblioteca
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (tokenHash && type && TYPES.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${SITE_URL}${next}`);
  }
  return NextResponse.redirect(`${SITE_URL}/entrar?erro=confirmacao`);
}
