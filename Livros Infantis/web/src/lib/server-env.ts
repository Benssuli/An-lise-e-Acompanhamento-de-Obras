import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`);
  return value;
}

export const serverEnv = {
  supabaseSecretKey: () => required("SUPABASE_SECRET_KEY"),
  mercadoPagoAccessToken: () => required("MERCADOPAGO_ACCESS_TOKEN"),
  mercadoPagoWebhookSecret: () => required("MERCADOPAGO_WEBHOOK_SECRET"),
  shippingFlatCents: () => {
    const n = Number.parseInt(process.env.SHIPPING_FLAT_CENTS ?? "1500", 10);
    return Number.isFinite(n) && n >= 0 ? n : 1500;
  },
};
