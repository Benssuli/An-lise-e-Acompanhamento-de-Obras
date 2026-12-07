import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/auth/", "/admin", "/conta", "/minha-biblioteca", "/pedido/", "/carrinho", "/consentimento", "/entrar", "/cadastro", "/recuperar-senha", "/offline"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
