import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { caminho, useRota, type Rota } from '../rotas'
import { semMovimento } from '../movimento'
import { Icone, type NomeIcone } from './Icone'
import { BotaoConta } from './Conta'
import { BotaoLivros } from './BotaoLivros'
import { SeletorTema } from './Tema'

interface Props {
  titulo?: string
  voltarPara?: string
  acoes?: ReactNode
}

/** Clicou na marca em outra tela: a tela da lista monta um Topo novo, que gira o dado ao aparecer. */
let girarAoMontar = false

function animarDado(marca: HTMLElement | null) {
  marca
    ?.querySelector('svg')
    ?.animate(
      [
        { transform: 'rotate(0) scale(1)' },
        { transform: 'rotate(200deg) scale(1.3)', offset: 0.35 },
        { transform: 'rotate(520deg) scale(1.1)', offset: 0.75 },
        { transform: 'rotate(720deg) scale(1)' },
      ],
      { duration: 1400, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
}

/** Ao clicar na marca, o dado gira como se tivesse sido jogado (recomeça a cada clique). */
function girarDado(e: MouseEvent<HTMLAnchorElement>) {
  if (semMovimento()) return
  if (new URL(e.currentTarget.href).hash === window.location.hash) animarDado(e.currentTarget)
  else girarAoMontar = true
}

export function Topo({ titulo, voltarPara, acoes }: Props) {
  const marca = useRef<HTMLAnchorElement>(null)
  useLayoutEffect(() => {
    if (!girarAoMontar) return
    girarAoMontar = false
    if (!semMovimento()) animarDado(marca.current)
  }, [])
  return (
    <header className="topo">
      <div className="topo__dentro">
        {voltarPara ? (
          <a className="botao botao--fantasma botao--icone" href={voltarPara} aria-label="Voltar">
            <Icone nome="voltar" />
          </a>
        ) : (
          <a ref={marca} className="topo__marca" href={caminho.lista()} translate="no" onClick={girarDado}>
            <Icone nome="d20" tamanho={24} />
            Tomo
          </a>
        )}
        {voltarPara ? <span className="topo__titulo">{titulo}</span> : <Abas />}
        {acoes}
        {!voltarPara && <BotaoLivros />}
        <BotaoConta />
        <SeletorTema />
      </div>
    </header>
  )
}

const ABAS: { nome: string; curto?: string; icone: NomeIcone; href: string; ativa: (r: Rota) => boolean }[] = [
  { nome: 'Personagens', icone: 'pessoa', href: caminho.lista(), ativa: (r) => r.nome === 'lista' },
  { nome: 'Campanhas', icone: 'mapa', href: caminho.campanhas(), ativa: (r) => r.nome === 'campanhas' || r.nome === 'campanha' },
  { nome: 'Elenco', icone: 'grupo', href: caminho.meusPersonagens(), ativa: (r) => r.nome === 'meus-personagens' || r.nome === 'monstro' },
  { nome: 'Anotações', icone: 'arquivo', href: caminho.anotacoes(), ativa: (r) => r.nome === 'anotacoes' },
  { nome: 'Dados', icone: 'dados', href: caminho.dados(), ativa: (r) => r.nome === 'dados' },
  { nome: 'Guia', icone: 'livro', href: caminho.guia(), ativa: (r) => r.nome === 'guia' },
]

// Posição da barra na troca anterior: cada página monta o topo de novo, então a barra parte de onde estava.
/** Posição da aba dentro do nav, com frações (offsetLeft e offsetWidth arredondam e a barra saía até meio pixel fora da aba). */
function medir(nav: HTMLElement, aba: HTMLElement) {
  const n = nav.getBoundingClientRect()
  const a = aba.getBoundingClientRect()
  return { esquerda: a.left - n.left, largura: a.width }
}

const DURACAO_DA_BARRA = 420
let troca: { de: { esquerda: number; largura: number }; inicio: number } | null = null
let barraAnterior: { esquerda: number; largura: number } | null = null

/** Abas principais do topo (nas páginas de primeiro nível). */
function Abas() {
  const rota = useRota()
  const nav = useRef<HTMLElement>(null)
  const barra = useRef<HTMLSpanElement>(null)
  const ativa = ABAS.findIndex((a) => a.ativa(rota))
  useLayoutEffect(() => {
    // Janela redimensionada: a barra acompanha a aba sem animar.
    const ro = new ResizeObserver(() => {
      const aba = nav.current?.querySelector<HTMLElement>('[aria-current="page"]')
      if (!aba || !barra.current) return
      const { esquerda, largura } = medir(nav.current!, aba)
      barra.current.style.left = `${esquerda}px`
      barra.current.style.width = `${largura}px`
    })
    if (nav.current) ro.observe(nav.current)
    return () => ro.disconnect()
  }, [])
  useLayoutEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-current="page"]')
    const b = barra.current
    if (!el || !b) return
    const agora = medir(nav.current!, el)
    b.style.left = `${agora.esquerda}px`
    b.style.width = `${agora.largura}px`
    const antes = barraAnterior
    // Ao sair (outra página ou outra aba), guarda onde a barra estava para a próxima partir dali.
    const guardar = () => {
      barraAnterior = agora
    }
    // Se a página montar o topo mais de uma vez na mesma troca (carregando e depois pronta), a barra continua o mesmo deslize.
    const agoraMs = performance.now()
    const mudou = antes && (antes.esquerda !== agora.esquerda || antes.largura !== agora.largura)
    if (mudou) troca = { de: antes, inicio: agoraMs }
    const origem = troca && agoraMs - troca.inicio < DURACAO_DA_BARRA ? troca : null
    if (origem && !semMovimento()) {
      const de = origem.de
      b.animate([{ transform: `translateX(${de.esquerda - agora.esquerda}px) scaleX(${de.largura / agora.largura})` }, { transform: 'none' }], {
        duration: DURACAO_DA_BARRA,
        delay: -(agoraMs - origem.inicio),
        easing: 'cubic-bezier(0.3, 0.8, 0.3, 1)',
      })
    }
    return guardar
  }, [ativa])
  return (
    <nav className="abas" aria-label="Seções" ref={nav}>
      {ABAS.map((a, i) => (
        <a key={a.nome} className="abas__aba" href={a.href} aria-label={a.nome} title={a.nome} aria-current={i === ativa ? 'page' : undefined}>
          <Icone nome={a.icone} />
          <span className="abas__nome">
            <span className="abas__longo">
              {i === ativa
                ? [...a.nome].map((letra, j) => (
                    <span key={j} className="abas__letra" style={{ animationDelay: `${j * 45}ms` }} aria-hidden="true">
                      {letra}
                    </span>
                  ))
                : a.nome}
            </span>
            {a.curto && <span className="abas__curto">{a.curto}</span>}
          </span>
        </a>
      ))}
      {ativa >= 0 && <span className="abas__barra" ref={barra} aria-hidden="true" />}
    </nav>
  )
}
