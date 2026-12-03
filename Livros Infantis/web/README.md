# Loja — aplicação web (Next.js 16)

```bash
cp .env.example .env.local   # preencha as variáveis
npm install
npm run dev                  # http://localhost:3000
npm run build && npm start   # produção
npm run lint
```

## Mapa

| Caminho | O que é |
|---------|---------|
| `src/proxy.ts` | CSP com nonce, proteção de rotas privadas, sessão Supabase |
| `src/lib/supabase/*` | Clientes do navegador, do servidor (sessão) e admin (chave secreta, só no servidor) |
| `src/app/api/checkout` | Cria o pedido com preço do banco e a preferência do Mercado Pago (`dryRun` só calcula o total) |
| `src/app/api/webhooks/mercadopago` | Valida a assinatura, consulta o pagamento e libera/revoga o acesso |
| `src/app/admin/*` | Painel (exige papel admin + MFA; a RLS confere de novo) |
| `src/app/colorir` | Modo Colorir: canvas local, nada sai do aparelho |
| `public/sw.js` | Service worker: cacheia só estáticos e páginas públicas |

A chave secreta (`SUPABASE_SECRET_KEY`) nunca pode ter prefixo `NEXT_PUBLIC_`.
