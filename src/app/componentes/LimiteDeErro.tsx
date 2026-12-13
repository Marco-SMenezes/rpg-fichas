import { Component, type ReactNode } from 'react'

/** Chaves guardadas no navegador que podem deixar a tela presa num erro (só o rascunho da criação: fichas ficam). */
export const CHAVES_DO_RASCUNHO = ['tomo:rascunho:v1']

export function limparRascunhoERecarregar() {
  try {
    for (const chave of CHAVES_DO_RASCUNHO) localStorage.removeItem(chave)
  } catch {
    /* sem armazenamento */
  }
  location.hash = '#/'
  location.reload()
}

/** Nunca deixa o site numa tela escura: mostra o que houve e um jeito de sair. */
export class LimiteDeErro extends Component<{ children: ReactNode }, { erro: Error | null }> {
  state = { erro: null as Error | null }

  static getDerivedStateFromError(erro: Error) {
    return { erro }
  }

  componentDidCatch(erro: Error) {
    console.error('Erro na tela:', erro)
  }

  render() {
    if (!this.state.erro) return this.props.children
    return (
      <main role="alert" style={{ maxWidth: '34rem', margin: '4rem auto', padding: '0 1rem' }}>
        <h1>Algo deu errado nesta tela</h1>
        <p>O Tomo encontrou um erro e parou para não perder nada. Suas fichas guardadas não foram tocadas.</p>
        <p className="suave">{this.state.erro.message}</p>
        <p style={{ display: 'flex', gap: '.75rem', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => location.reload()}>
            Recarregar
          </button>
          <button type="button" onClick={limparRascunhoERecarregar}>
            Limpar rascunho e recarregar
          </button>
        </p>
      </main>
    )
  }
}
