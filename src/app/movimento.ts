/** Sem animação: o aparelho pede movimento reduzido ou a pessoa desligou as animações em Aparência. */
export const semMovimento = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.animacoes === 'desligadas'
