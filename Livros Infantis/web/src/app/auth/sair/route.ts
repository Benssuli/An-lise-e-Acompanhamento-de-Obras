import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// POST (não GET) para que links/prefetch não desloguem ninguém
export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(`${SITE_URL}/`, { status: 303 });
}
