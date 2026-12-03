import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { SUPABASE_URL } from "@/lib/env";
import { serverEnv } from "@/lib/server-env";

// Cliente com a CHAVE SECRETA: ignora RLS. Use só em Route Handlers/Server Actions
// depois de autenticar e autorizar o pedido. Nunca importe em Client Components.
export function createAdminClient() {
  return createClient<Database>(SUPABASE_URL, serverEnv.supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
