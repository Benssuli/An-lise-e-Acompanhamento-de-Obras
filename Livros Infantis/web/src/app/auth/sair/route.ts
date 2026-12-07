import { NextResponse, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// POST (não GET) para que links/prefetch não desloguem ninguém.
// CSRF: só aceita o formulário do próprio site.
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || (origin !== new URL(SITE_URL).origin && origin !== request.nextUrl.origin)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(`${SITE_URL}/`, { status: 303 });
}
