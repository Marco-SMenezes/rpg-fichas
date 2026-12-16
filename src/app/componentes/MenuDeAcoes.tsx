import { useEffect, useId, useRef, useState } from 'react'
import { Icone, type NomeIcone } from './Icone'

export interface AcaoDoMenu {
  texto: string
  aoEscolher: () => void
  perigo?: boolean
  desabilitado?: boolean
  /** O menu continua aberto depois de escolher (para confirmar uma ação). */
  manter?: boolean
  /** Título de grupo antes desta ação. */
  grupo?: string
  icone?: NomeIcone
  /** Linha de explicação sob o texto. */
  detalhe?: string
}

/** Gatilho com texto (em vez do ⋯ só com ícone). */
export interface GatilhoDoMenu {
  texto: string
  icone?: NomeIcone
  /** Classes do botão; padrão: fantasma. */
  classe?: string
}

/** Botão ⋯ que abre uma lista de ações. Fecha ao escolher, ao clicar fora e com Esc; setas percorrem as ações. */
export function MenuDeAcoes({
  rotulo,
  acoes,
  gatilho,
  alinhar = 'fim',
}: {
  rotulo: string
  acoes: AcaoDoMenu[]
  gatilho?: GatilhoDoMenu
  /** De que lado do gatilho a lista se alinha. */
  alinhar?: 'inicio' | 'fim'
}) {
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [aberto])

  useEffect(() => {
    if (aberto) raiz.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus()
  }, [aberto])

  const aoTeclar = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setAberto(false)
      raiz.current?.querySelector<HTMLButtonElement>('[aria-haspopup]')?.focus()
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const itens = Array.from(raiz.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])
    const i = itens.indexOf(document.activeElement as HTMLButtonElement)
    if (i < 0) return
    e.preventDefault()
    itens[(i + (e.key === 'ArrowDown' ? 1 : itens.length - 1)) % itens.length]?.focus()
  }

  return (
    <div className={`menu-acoes${alinhar === 'inicio' ? ' menu-acoes--inicio' : ''}`} ref={raiz} onKeyDown={aoTeclar}>
      <button
        type="button"
        className={gatilho ? `botao ${gatilho.classe ?? 'botao--fantasma'}` : 'botao botao--fantasma botao--icone'}
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={aberto ? id : undefined}
        aria-label={rotulo}
        title={rotulo}
        onClick={() => setAberto(!aberto)}
      >
        {gatilho ? (
          <>
            {gatilho.icone && <Icone nome={gatilho.icone} />}
            {gatilho.texto}
            <Icone nome="baixo" tamanho={16} />
          </>
        ) : (
          <Icone nome="mais_opcoes" />
        )}
      </button>
      {aberto && (
        <div className="menu-acoes__lista" role="menu" id={id} aria-label={rotulo}>
          {acoes.map((a, i) => (
            <div key={a.texto + i} role="none">
              {a.grupo && <p className="menu-acoes__grupo">{a.grupo}</p>}
              <button
                type="button"
                role="menuitem"
                className={`menu-acoes__item${a.perigo ? ' menu-acoes__item--perigo' : ''}`}
                disabled={a.desabilitado}
                onClick={() => {
                  a.aoEscolher()
                  if (!a.manter) setAberto(false)
                }}
              >
                {a.icone && <Icone nome={a.icone} tamanho={18} />}
                <span>
                  {a.texto}
                  {a.detalhe && <small className="menu-acoes__detalhe">{a.detalhe}</small>}
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
