// "Service worker": guarda o app no celular pra ele abrir mesmo sem internet.
// Quando publicar uma versão nova, troque o número abaixo.
const VERSAO = "despensa-v2.5";
const ARQUIVOS = ["/", "/index.html", "/html5-qrcode.min.js", "/manifest.webmanifest", "/icone-192.png", "/icone-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(nomes => Promise.all(nomes.filter(n => n !== VERSAO).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  // Dados (/api) nunca vêm do cache: sempre direto do servidor
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;

  // Abre na hora com a cópia guardada (não fica esperando sinal fraco no mercado)
  // e, em segundo plano, baixa a versão nova pra próxima vez.
  const daRede = fetch(req).then(resp => {
    if (resp.ok) { const copia = resp.clone(); caches.open(VERSAO).then(c => c.put(req, copia)); }
    return resp;
  });
  e.respondWith(
    caches.match(req, { ignoreSearch: true })
      .then(r => r || (req.mode === "navigate" ? caches.match("/index.html") : null))
      .then(r => {
        if (r) { e.waitUntil(daRede.catch(() => {})); return r; }
        return daRede;
      })
  );
});
