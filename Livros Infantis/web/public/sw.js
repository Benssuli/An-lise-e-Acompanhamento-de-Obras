// Service worker mínimo e conservador.
// - Só faz cache de arquivos estáticos do Next e de páginas públicas, apenas GET do mesmo domínio.
// - NUNCA guarda respostas de API, autenticação, conta, admin, carrinho, pedidos ou biblioteca
//   (dados pessoais e links assinados não podem ficar no aparelho).
const VERSION = "v1";
const STATIC = `static-${VERSION}`;
const PAGES = `pages-${VERSION}`;
const OFFLINE = "/offline";
const PRIVATE = /^\/(api|auth|admin|conta|minha-biblioteca|pedido|carrinho|entrar|cadastro|recuperar-senha|consentimento)(\/|$)/;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll([OFFLINE, "/colorir"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== STATIC && k !== PAGES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || PRIVATE.test(url.pathname)) return;

  // Estáticos versionados do Next: cache primeiro
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
    return;
  }

  // Páginas públicas: rede primeiro; sem rede, cópia salva ou a página offline
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const cc = res.headers.get("cache-control") || "";
          if (res.ok && !cc.includes("no-store") && !cc.includes("private")) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match(OFFLINE))),
    );
  }
});
