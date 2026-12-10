// Torre Ops (antes Central DLL): abre na hora com a cópia guardada no aparelho (09/12/2026, pedido do usuário: "velocidade").
// Antes buscava sempre o site inteiro (~314 KB) a cada abertura. Agora mostra a cópia guardada na hora e,
// por trás, baixa a versão do GitHub; se mudou, guarda a nova e o site mostra "Versão nova: Atualizar".
// Sem internet, a cópia guardada continua abrindo. Dados do Supabase e fontes do Google NUNCA passam por aqui:
// os números são sempre os do banco, só o "programa" do site pode estar uma versão atrás até atualizar.
const CACHE = "central-dll-v2";
const MARCA_NOVA = "./__versao_nova";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(nomes => Promise.all(nomes.filter(n => n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

const versao = r => r && (r.headers.get("etag") || r.headers.get("last-modified"));

async function avisarVersaoNova(cache) {
  await cache.put(MARCA_NOVA, new Response("1"));
  for (const c of await self.clients.matchAll({ type: "window" })) c.postMessage({ tipo: "versao-nova" });
}

self.addEventListener("fetch", e => {
  const pedido = e.request;
  if (pedido.method !== "GET" || new URL(pedido.url).origin !== self.location.origin) return;
  const pagina = pedido.mode === "navigate";
  const chave = pagina ? new URL("./", self.registration.scope).href : pedido;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardada = await cache.match(chave);
    const daRede = fetch(pedido).then(async r => {
      if (r.ok && r.type === "basic") {
        await cache.put(chave, r.clone());
        if (pagina && guardada && versao(guardada) && versao(r) && versao(guardada) !== versao(r)) await avisarVersaoNova(cache);
      }
      return r;
    });
    if (guardada) { e.waitUntil(daRede.catch(() => {})); return guardada; }
    return daRede.catch(async () => (await cache.match(chave)) || Response.error());
  })());
});
