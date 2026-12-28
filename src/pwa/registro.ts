/** Liga o service worker (src/pwa/sw.js) no site publicado. No modo de desenvolvimento ele fica de fora. */
export function registrarServico(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
      .then((registro) => {
        if (!registro) return
        // O app instalado fica dias aberto em segundo plano: ao voltar, confere se há versão nova.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') void registro.update().catch(() => {})
        })
      })
      .catch(() => {})
    // Instalado no celular: pede ao navegador para não apagar as fichas quando faltar espaço.
    if (window.matchMedia('(display-mode: standalone)').matches) void navigator.storage?.persist?.().catch(() => {})
  })
}
