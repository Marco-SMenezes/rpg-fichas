/** Menu vertical do editor: ferramentas em ícones sobre o canto do mapa; as opções de cada uma abrem ao lado. */
import { useState, type ReactNode } from 'react'
import {
  FUNDOS,
  LIQUIDOS,
  OBJETOS,
  PAREDES,
  PISOS,
  type Material,
  type TipoDeFundo,
  type TipoDeObjeto,
  type TipoDeParede,
  PORTAS,
  JANELAS,
  type TipoDeJanela,
  type TipoDePorta,
} from '../../../mapas/mapa'
import { amostraDoChao } from '../../../mapas/pedra'
import { Icone } from '../../componentes/Icone'
import { IconeDoMapa, IconeDoMaterial } from './IconesDoMapa'
import { AmostraDoFundo } from './ObjetoDoMapa'

export type Ferramenta = 'mover' | 'sala' | 'agua' | 'parede' | 'porta' | 'objeto' | 'apagar'
const FERRAMENTAS: { id: Ferramenta; nome: string }[] = [
  { id: 'mover', nome: 'Mover' },
  { id: 'sala', nome: 'Sala' },
  { id: 'agua', nome: 'Líquido' },
  { id: 'parede', nome: 'Parede' },
  { id: 'porta', nome: 'Porta' },
  { id: 'objeto', nome: 'Objeto' },
  { id: 'apagar', nome: 'Apagar' },
]
/** As ferramentas que abrem uma segunda coluna, e o nome dela. */
const LISTAS = { sala: 'Chão', agua: 'Líquido', parede: 'Parede', porta: 'Porta', objeto: 'Objeto', fundo: 'Fundo' } as const
type Lista = keyof typeof LISTAS

/** O que a ferramenta Porta põe na parede, ou tira dela. */
export type Abertura = TipoDePorta | `janela-${TipoDeJanela}` | 'tirar'

interface Props {
  ferramenta: Ferramenta
  objeto: TipoDeObjeto | 'tirar'
  piso: Material
  liquido: Material
  muro: TipoDeParede
  porta: Abertura
  aoEscolherPorta: (p: Abertura) => void
  fundo: TipoDeFundo
  aoEscolher: (f: Ferramenta) => void
  aoEscolherObjeto: (o: TipoDeObjeto | 'tirar') => void
  aoEscolherPiso: (m: Material) => void
  aoEscolherLiquido: (m: Material) => void
  aoEscolherMuro: (p: TipoDeParede) => void
  aoEscolherFundo: (f: TipoDeFundo) => void
}

interface Opcao {
  chave: string
  nome: string
  marcada: boolean
  desenho: ReactNode
  escolher: () => void
}

const iconeDaPorta = (t: Abertura) => (
  <IconeDoMapa
    tipo={
      t === 'tirar'
        ? 'apagar'
        : t === 'janela-arco'
          ? 'janela'
          : t === 'janela-folhas' || t === 'janela-grade'
            ? t
            : t === 'madeira'
              ? 'porta'
              : `porta-${t}`
    }
  />
)

export function MenuDoMapa(p: Props) {
  const [aberto, setAberto] = useState(true)
  const [lista, setLista] = useState<Lista | null>(null)
  const atual = FERRAMENTAS.find((f) => f.id === p.ferramenta)!

  // O botão mostra o que está escolhido; no comum, fica o desenho da ferramenta.
  const marca = (f: Ferramenta) => {
    if (f === 'objeto') return <IconeDoMapa tipo={p.objeto === 'tirar' ? 'apagar' : p.objeto} />
    if (f === 'sala' && p.piso !== 'p') return <IconeDoMaterial camadas={amostraDoChao(p.piso)} />
    if (f === 'agua' && p.liquido !== 'a') return <IconeDoMaterial camadas={amostraDoChao(p.liquido)} />
    if (f === 'parede' && p.muro !== 'pedra') return <IconeDoMapa tipo={`muro-${p.muro}`} />
    if (f === 'porta') return iconeDaPorta(p.porta)
    return <IconeDoMapa tipo={f} />
  }

  const botao = (f: (typeof FERRAMENTAS)[number], aoTocar: () => void) => (
    <button key={f.id} type="button" className="mapa__item" aria-label={f.nome} title={f.nome} aria-pressed={p.ferramenta === f.id} onClick={aoTocar}>
      {marca(f.id)}
    </button>
  )

  const material = (itens: readonly { letra: Material; nome: string }[], marcada: Material, escolher: (m: Material) => void): Opcao[] =>
    itens.map((m) => ({
      chave: m.letra,
      nome: m.nome,
      marcada: marcada === m.letra,
      desenho: <IconeDoMaterial camadas={amostraDoChao(m.letra)} />,
      escolher: () => escolher(m.letra),
    }))
  const opcoes = (qual: Lista): Opcao[] => {
    switch (qual) {
      case 'sala':
        return material(PISOS, p.piso, p.aoEscolherPiso)
      case 'agua':
        return material(LIQUIDOS, p.liquido, p.aoEscolherLiquido)
      case 'parede':
        return PAREDES.map((t) => ({
          chave: t.tipo,
          nome: t.nome,
          marcada: p.muro === t.tipo,
          desenho: <IconeDoMapa tipo={t.tipo === 'pedra' ? 'parede' : `muro-${t.tipo}`} />,
          escolher: () => p.aoEscolherMuro(t.tipo),
        }))
      case 'porta':
        return [
          ...PORTAS,
          ...JANELAS.map((j) => ({ tipo: `janela-${j.tipo}` as const, nome: j.nome })),
          { tipo: 'tirar' as const, nome: 'Tirar' },
        ].map((t) => ({
          chave: t.tipo,
          nome: t.nome,
          marcada: p.porta === t.tipo,
          desenho: iconeDaPorta(t.tipo),
          escolher: () => p.aoEscolherPorta(t.tipo),
        }))
      case 'objeto':
        return [...OBJETOS, { tipo: 'tirar' as const, nome: 'Tirar objeto' }].map((o) => ({
          chave: o.tipo,
          nome: o.nome,
          marcada: p.objeto === o.tipo,
          desenho: <IconeDoMapa tipo={o.tipo === 'tirar' ? 'apagar' : o.tipo} />,
          escolher: () => p.aoEscolherObjeto(o.tipo),
        }))
      case 'fundo':
        return FUNDOS.map((f) => ({
          chave: f.tipo,
          nome: f.nome,
          marcada: p.fundo === f.tipo,
          desenho: <AmostraDoFundo tipo={f.tipo} />,
          escolher: () => p.aoEscolherFundo(f.tipo),
        }))
    }
  }

  return (
    <div className="mapa__menu">
      <div className="mapa__coluna" role="group" aria-label="Ferramentas">
        <button
          type="button"
          className="mapa__item"
          aria-label={aberto ? 'Esconder o menu' : 'Mostrar o menu'}
          title={aberto ? 'Esconder o menu' : 'Mostrar o menu'}
          aria-expanded={aberto}
          onClick={() => {
            setAberto(!aberto)
            setLista(null)
          }}
        >
          <Icone nome={aberto ? 'voltar' : 'avancar'} tamanho={24} />
        </button>
        {aberto ? (
          <>
            {FERRAMENTAS.map((f) =>
              botao(f, () => {
                p.aoEscolher(f.id)
                setLista(f.id in LISTAS && lista !== f.id ? (f.id as Lista) : null)
              }),
            )}
            <button
              type="button"
              className="mapa__item mapa__item--fundo"
              aria-label="Fundo"
              title="Fundo"
              aria-expanded={lista === 'fundo'}
              onClick={() => setLista(lista === 'fundo' ? null : 'fundo')}
            >
              <IconeDoMapa tipo="fundo" />
            </button>
          </>
        ) : (
          botao(atual, () => setAberto(true))
        )}
      </div>
      {aberto && lista && (
        <div className={`mapa__coluna${lista === 'objeto' ? ' mapa__coluna--grade' : ''}`} role="group" aria-label={LISTAS[lista]}>
          {opcoes(lista).map((o) => (
            <button
              key={o.chave}
              type="button"
              className="mapa__item"
              aria-label={o.nome}
              title={o.nome}
              aria-pressed={o.marcada}
              onClick={() => {
                o.escolher()
                setLista(null)
              }}
            >
              {o.desenho}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
