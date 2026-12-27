/** Menu vertical do editor: ferramentas em ícones sobre o canto do mapa; as opções de cada uma abrem ao lado. */
import { useState, type ReactNode } from 'react'
import {
  ESTILOS,
  FUNDOS,
  LIQUIDOS,
  OBJETOS,
  PAREDES,
  PISOS,
  type Material,
  type TipoDeEstilo,
  type TipoDeFundo,
  type TipoDeObjeto,
  type TipoDeParede,
  PORTAS,
  JANELAS,
  type TipoDeJanela,
  type TipoDePorta,
} from '../../../mapas/mapa'
import { arte } from '../../../mapas/arte'
import { Icone } from '../../componentes/Icone'
import { IconeDaJanela, IconeDaPorta, IconeDoMuro, IconeDoObjeto, Simbolo } from './IconesDoMapa'
import { Amostra } from './ObjetoDoMapa'

export type Ferramenta = 'mover' | 'ajustar' | 'sala' | 'agua' | 'parede' | 'porta' | 'objeto' | 'apagar'
const FERRAMENTAS: { id: Ferramenta; nome: string }[] = [
  { id: 'mover', nome: 'Mover' },
  { id: 'ajustar', nome: 'Ajustar' },
  { id: 'sala', nome: 'Sala' },
  { id: 'agua', nome: 'Líquido' },
  { id: 'parede', nome: 'Parede' },
  { id: 'porta', nome: 'Porta' },
  { id: 'objeto', nome: 'Objeto' },
  { id: 'apagar', nome: 'Apagar' },
]
/** As ferramentas que abrem uma segunda coluna, e o nome dela. */
const LISTAS = { sala: 'Chão', agua: 'Líquido', parede: 'Parede', porta: 'Porta', objeto: 'Objeto', fundo: 'Fundo', estilo: 'Estilo' } as const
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
  estilo: TipoDeEstilo
  aoEscolherEstilo: (e: TipoDeEstilo) => void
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

const iconeDaPorta = (estilo: TipoDeEstilo, t: Abertura) =>
  t === 'tirar' ? (
    <Simbolo tipo="apagar" />
  ) : t === 'janela-arco' || t === 'janela-folhas' || t === 'janela-grade' ? (
    <IconeDaJanela estilo={estilo} tipo={t.slice(7) as TipoDeJanela} />
  ) : (
    <IconeDaPorta tipo={t} />
  )

export function MenuDoMapa(p: Props) {
  const [aberto, setAberto] = useState(true)
  const [lista, setLista] = useState<Lista | null>(null)
  const atual = FERRAMENTAS.find((f) => f.id === p.ferramenta)!

  const iconeDoObjeto = (o: TipoDeObjeto | 'tirar') => (o === 'tirar' ? <Simbolo tipo="apagar" /> : <IconeDoObjeto estilo={p.estilo} tipo={o} />)
  // O botão mostra o que está escolhido, com o desenho que vai para o mapa.
  const marca = (f: Ferramenta) => {
    switch (f) {
      case 'mover':
      case 'ajustar':
      case 'apagar':
        return <Simbolo tipo={f} />
      case 'sala':
        return <Amostra estilo={p.estilo} de={{ chao: p.piso }} />
      case 'agua':
        return <Amostra estilo={p.estilo} de={{ chao: p.liquido }} />
      case 'parede':
        return <IconeDoMuro estilo={p.estilo} muro={p.muro} />
      case 'porta':
        return iconeDaPorta(p.estilo, p.porta)
      case 'objeto':
        return iconeDoObjeto(p.objeto)
    }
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
      desenho: <Amostra estilo={p.estilo} de={{ chao: m.letra }} />,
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
          desenho: <IconeDoMuro estilo={p.estilo} muro={t.tipo} />,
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
          desenho: iconeDaPorta(p.estilo, t.tipo),
          escolher: () => p.aoEscolherPorta(t.tipo),
        }))
      case 'objeto':
        return [...OBJETOS, { tipo: 'tirar' as const, nome: 'Tirar objeto' }].map((o) => ({
          chave: o.tipo,
          nome: o.nome,
          marcada: p.objeto === o.tipo,
          desenho: iconeDoObjeto(o.tipo),
          escolher: () => p.aoEscolherObjeto(o.tipo),
        }))
      case 'fundo':
        return FUNDOS.map((f) => ({
          chave: f.tipo,
          nome: f.nome,
          marcada: p.fundo === f.tipo,
          desenho: <Amostra estilo={p.estilo} de={{ fundo: f.tipo }} />,
          escolher: () => p.aoEscolherFundo(f.tipo),
        }))
      case 'estilo':
        return ESTILOS.map((e) => ({
          chave: e.tipo,
          nome: e.nome,
          marcada: p.estilo === e.tipo,
          // O nome vai junto: os estilos se parecem no quadro pequeno.
          desenho: (
            <>
              <img className="mapa__amostra" src={arte(e.tipo, 'mesa-redonda')} alt="" />
              <span>{e.nome}</span>
            </>
          ),
          escolher: () => p.aoEscolherEstilo(e.tipo),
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
              <Amostra estilo={p.estilo} de={{ fundo: p.fundo }} />
            </button>
            <button
              type="button"
              className="mapa__item"
              aria-label="Estilo"
              title="Estilo"
              aria-expanded={lista === 'estilo'}
              onClick={() => setLista(lista === 'estilo' ? null : 'estilo')}
            >
              <img className="mapa__amostra" src={arte(p.estilo, 'mesa-redonda')} alt="" />
            </button>
          </>
        ) : (
          botao(atual, () => setAberto(true))
        )}
      </div>
      {aberto && lista && (
        <div
          className={`mapa__coluna${lista === 'objeto' ? ' mapa__coluna--grade' : lista === 'estilo' ? ' mapa__coluna--nomes' : ''}`}
          role="group"
          aria-label={LISTAS[lista]}
        >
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
