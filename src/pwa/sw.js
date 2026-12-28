/**
 * Guarda o site no aparelho para abrir sem internet. O build (vite.config.ts) troca __VERSAO__ e
 * __ARQUIVOS__ e grava em dist/sw.js. Só arquivos deste site passam por aqui: o que vem do Supabase
 * (fichas, contas, livros privados) nunca é guardado neste cache.
 */
const VERSAO = '__VERSAO__'
const ARQUIVOS = __ARQUIVOS__
const APP = `tomo-app-${VERSAO}`
const ARTES = 'tomo-artes'
const ESPERA_DA_REDE = 4000

const base = new URL('./', self.location.href)
const PAGINA = new URL('index.html', base).href

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(APP)
      await Promise.all(
        ARQUIVOS.map(async (arquivo) => {
          const url = new URL(arquivo, base).href
          // O nome em assets/ muda quando o conteúdo muda: o que já está guardado não precisa descer de novo.
          const guardado = arquivo.startsWith('assets/') ? await caches.match(url, { ignoreVary: true }) : undefined
          if (guardado) return cache.put(url, guardado)
          const resposta = await fetch(url, { cache: 'reload' })
          if (!resposta.ok) throw new Error(`${arquivo}: ${resposta.status}`)
          return cache.put(url, resposta)
        }),
      )
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      // Fica a versão nova e a anterior (uma tela aberta antes da troca ainda pede os arquivos antigos).
      const versoes = (await caches.keys()).filter((n) => n.startsWith('tomo-app-') && n !== APP)
      await Promise.all(versoes.slice(0, -1).map((n) => caches.delete(n)))
      await self.clients.claim()
    })(),
  )
})

async function pagina(pedido) {
  const desistir = new AbortController()
  const relogio = setTimeout(() => desistir.abort(), ESPERA_DA_REDE)
  const guardada = await (await caches.open(APP)).match(PAGINA, { ignoreVary: true })
  try {
    // no-cache: confere com o servidor, para a versão publicada agora não ficar atrás de uma guardada pelo navegador.
    const resposta = await fetch(pedido.url, { cache: 'no-cache', signal: guardada ? desistir.signal : undefined })
    return resposta.ok || !guardada ? resposta : guardada
  } catch (erro) {
    if (guardada) return guardada
    throw erro
  } finally {
    clearTimeout(relogio)
  }
}

/** Desenhos dos mapas: ficam conforme são usados e se atualizam por trás. */
async function arte(e) {
  const cache = await caches.open(ARTES)
  const guardada = await cache.match(e.request, { ignoreVary: true })
  const daRede = fetch(e.request).then(async (resposta) => {
    if (resposta.ok) await cache.put(e.request, resposta.clone())
    return resposta
  })
  if (!guardada) return daRede
  e.waitUntil(daRede.catch(() => undefined))
  return guardada
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return
  if (e.request.mode === 'navigate') {
    if (url.pathname === base.pathname || url.pathname === new URL(PAGINA).pathname) e.respondWith(pagina(e.request))
    return
  }
  if (url.pathname.startsWith(`${base.pathname}mapas/`)) e.respondWith(arte(e))
  else e.respondWith(caches.match(e.request, { ignoreVary: true }).then((guardado) => guardado ?? fetch(e.request)))
})
