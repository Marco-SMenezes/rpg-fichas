/** Menu vertical do mapa de cidade, como o do mapa de batalha: ícones desenhados do próprio mapa. */
import { ehMao, ehDeCima } from '../../../mapas/visao'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { desenharPeca, pincel, type Visao } from '../../../mapas/casas'
import { DA_ARVORE, GROSSURAS, TAMANHOS, TIPOS_DE_PECA, type ModeloDeArvore, type Peca, type TipoDePeca } from '../../../mapas/cidade'
import { QUANTIDADES, type Quantidade } from '../../../mapas/floresta'
import { carregarPeca, imagemDo, temModelo } from '../../../mapas/predios3d'
import { folhasDoPortao } from '../../../mapas/muralhaEmPe'
import { casaDoPortao, cobertoDeCima, pedacoDoMuro } from '../../../mapas/muralha'
import { Icone } from '../../componentes/Icone'
import { Simbolo } from './IconesDoMapa'

export type FerramentaDeCidade = 'mover' | 'peca' | 'ruas' | 'rios' | 'muralhas' | 'mata' | 'apagar'
export type FormaDeMuralha = 'tracar' | 'retangulo' | 'torre' | 'portao' | 'coberto'
export type FormaDeApagar = 'unidade' | 'traco' | 'inteiro'
/** As teclas 1 a 7. A floresta veio depois: ficou com a 7, para as outras não mudarem. */
export const ORDEM_DAS_FERRAMENTAS: FerramentaDeCidade[] = ['mover', 'peca', 'ruas', 'rios', 'muralhas', 'apagar', 'mata']

const FERRAMENTAS: { id: FerramentaDeCidade; nome: string }[] = [
  { id: 'mover', nome: 'Mover' },
  { id: 'peca', nome: 'Construir' },
  { id: 'ruas', nome: 'Rua' },
  { id: 'rios', nome: 'Rio' },
  { id: 'muralhas', nome: 'Muralha' },
  { id: 'mata', nome: 'Árvores' },
  { id: 'apagar', nome: 'Apagar' },
]
const LISTAS = {
  peca: 'O que construir',
  ruas: 'Grossura da rua',
  rios: 'Grossura do rio',
  muralhas: 'Muralha, torre e portão',
  mata: 'Quantas árvores e de que modelo',
  apagar: 'Como apagar',
}
type Lista = keyof typeof LISTAS

const LADO = 80
const ARVORES_NO_ICONE = { uma: 1, algumas: 3, muitas: 6 } as const
/** Um quadrinho desenhado em unidades do mapa: `meio` é meio lado, `sobe` leva o centro para baixo. */
function Desenho({
  chave,
  meio,
  sobe = 0,
  emTres,
  desenhar,
}: {
  chave: string
  meio: number
  sobe?: number
  /** Quadrinho de um modelo em 3D: fundo escuro em vez do chão. */
  emTres?: boolean
  desenhar: (g: CanvasRenderingContext2D) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = ref.current?.getContext('2d')
    if (!g) return
    const escala = LADO / (meio * 2)
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, LADO, LADO)
    g.setTransform(escala, 0, 0, escala, LADO / 2, LADO / 2 + sobe * escala)
    g.lineCap = g.lineJoin = 'round'
    desenhar(g)
  }, [chave])
  return (
    <canvas ref={ref} className={`mapa__amostra${emTres ? ' mapa__amostra--3d' : ''}`} width={LADO} height={LADO} aria-hidden="true" />
  )
}

const FOLHA = 1000
// Uma folha só para todos os quadrinhos: medir a peça lê os pontos dela.
let folha: HTMLCanvasElement | null = null
const MAIOR = Math.max(...TAMANHOS.map((t) => t.vezes))
/** O que muda o desenho de um quadrinho; o resto é o de sempre. */
export type Amostra = Pick<Peca, 'tipo'> & Partial<Pick<Peca, 'formato' | 'tamanho' | 'telhado' | 'parede' | 'semente'>>
/** Pinta numa folha grande, mede o que saiu e enquadra: nada fica cortado. */
function enquadrar(g: CanvasRenderingContext2D, pintar: (f: CanvasRenderingContext2D) => void, vezes: number) {
  folha ??= Object.assign(document.createElement('canvas'), { width: FOLHA, height: FOLHA })
  const f = folha.getContext('2d', { willReadFrequently: true })
  if (!f) return
  f.setTransform(1, 0, 0, 1, 0, 0)
  f.clearRect(0, 0, FOLHA, FOLHA)
  // A folha tem 500 unidades do mapa, a 2 pontos cada, com a peça no meio.
  f.setTransform(2, 0, 0, 2, FOLHA / 2, FOLHA / 2)
  pintar(f)
  const pontos = f.getImageData(0, 0, FOLHA, FOLHA).data
  let [x0, y0, x1, y1] = [FOLHA, FOLHA, -1, -1]
  for (let y = 0; y < FOLHA; y++)
    for (let x = 0; x < FOLHA; x++)
      if (pontos[(y * FOLHA + x) * 4 + 3]! > 40) {
        ;[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
      }
  if (x1 < 0) return
  const [l, a] = [x1 - x0 + 1, y1 - y0 + 1]
  const k = ((LADO - 6) / Math.max(l, a)) * vezes
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.drawImage(folha, x0, y0, l, a, (LADO - l * k) / 2, (LADO - a * k) / 2, l * k, a * k)
}

/** A peça desenhada como no mapa. Com `tamanho`, o quadrinho encolhe junto, para comparar um com o outro. */
export function DesenhoDaPeca({ visao, tamanho, realista, ...amostra }: Amostra & { visao: Visao; realista?: boolean }) {
  const { tipo, formato, telhado, parede, semente } = amostra
  const vezes = tamanho ? TAMANHOS.find((t) => t.tipo === tamanho)!.vezes / MAIOR : 1
  // A praça é chão: quem a desenha é o mapa, não o pincel das construções.
  if (tipo === 'praca')
    return (
      <Desenho
        chave={`praca ${visao}`}
        meio={116}
        desenhar={(g) => {
          g.fillStyle = ehMao(visao) ? '#d4bd8c' : '#bfa67a'
          g.strokeStyle = 'rgba(70,52,30,.6)'
          g.lineWidth = 6
          g.beginPath()
          g.ellipse(0, 0, 100, 80, 0, 0, 7)
          g.fill()
          g.stroke()
        }}
      />
    )
  const chave = [tipo, visao, formato, telhado, parede, semente, vezes].join(' ')
  const peca: Peca = { x: 0, y: 0, giro: 0, formato: 'simples', semente: 4242, nome: '', ...amostra, tamanho: 'm' }
  const desenhar = (g: CanvasRenderingContext2D) => enquadrar(g, (f) => desenharPeca(f, peca, visao, 0, 0, 2), vezes)
  // No Realista o que já tem modelo em 3D aparece no quadrinho como vai ficar no mapa.
  if (realista && temModelo(peca)) return <DesenhoEmTres peca={peca} deCima={ehDeCima(visao)} vezes={vezes} senao={desenhar} />
  return <Desenho chave={chave} meio={LADO / 2} desenhar={desenhar} />
}

/** O quadrinho feito da imagem em 3D; até ela chegar (ou sem rede), vale o desenho. */
function DesenhoEmTres({ peca, deCima, vezes, senao }: { peca: Peca; deCima: boolean; vezes: number; senao: (g: CanvasRenderingContext2D) => void }) {
  const [, chegou] = useState(false)
  const imagem = imagemDo(peca, deCima, 'dia')
  useEffect(() => {
    if (imagem) return
    let vivo = true
    carregarPeca(peca, deCima).then(
      () => vivo && chegou(true),
      () => undefined,
    )
    return () => {
      vivo = false
    }
  }, [deCima, imagem])
  const pintar = (g: CanvasRenderingContext2D) => {
    if (!imagem) return senao(g)
    // A imagem inteira cabe na folha de 500 unidades, com folga.
    enquadrar(g, (f) => f.drawImage(imagem, -200, -200, 400, 400), vezes)
  }
  return <Desenho chave={`3d ${deCima} ${vezes} ${!!imagem}`} meio={LADO / 2} desenhar={pintar} emTres />
}

function faixa(g: CanvasRenderingContext2D, beira: string, fundo: string, largura: number) {
  for (const [cor, l] of [
    [beira, largura + 7],
    [fundo, largura],
  ] as const) {
    g.strokeStyle = cor
    g.lineWidth = l
    g.beginPath()
    g.moveTo(-44, 26)
    g.bezierCurveTo(-8, 22, 8, -22, 44, -26)
    g.stroke()
  }
}

interface Props {
  ferramenta: FerramentaDeCidade
  tipo: TipoDePeca
  visao: Visao
  /** O visual Realista: as miniaturas do que já tem modelo são as em 3D. */
  realista?: boolean
  larguraDaRua: number
  larguraDoRio: number
  muralha: FormaDeMuralha
  apagar: FormaDeApagar
  quantidade: Quantidade
  modelo: ModeloDeArvore
  grade: boolean
  aoEscolher: (f: FerramentaDeCidade) => void
  aoEscolherTipo: (t: TipoDePeca) => void
  aoEscolherRua: (l: number) => void
  aoEscolherRio: (l: number) => void
  aoEscolherMuralha: (f: FormaDeMuralha) => void
  aoEscolherApagar: (f: FormaDeApagar) => void
  aoEscolherQuantidade: (q: Quantidade) => void
  aoEscolherModelo: (m: ModeloDeArvore) => void
  aoQuadricular: () => void
}

export function MenuDaCidade(p: Props) {
  const [aberto, setAberto] = useState(true)
  const [lista, setLista] = useState<Lista | null>(null)
  // Trocando pelo teclado, a lista aberta antes não volta junto depois.
  useEffect(() => setLista(null), [p.ferramenta])
  const mao = ehMao(p.visao)
  const rua = (largura: number) => (
    <Desenho
      chave={`rua ${p.visao} ${largura}`}
      meio={44}
      desenhar={(g) => faixa(g, mao ? '#6b5638' : '#7d6a48', mao ? '#d4bd8c' : '#c4ab7e', largura)}
    />
  )
  const rio = (largura: number) => (
    <Desenho
      chave={`rio ${p.visao} ${largura}`}
      meio={62}
      desenhar={(g) => faixa(g, mao ? '#3b2a1a' : '#beaa7c', mao ? '#a9bcae' : '#356070', largura)}
    />
  )
  const muro = (
    <Desenho
      chave={`muro ${p.visao}`}
      meio={40}
      sobe={14}
      desenhar={(g) => {
        const obra = pincel(g, p.visao, 99)
        if (ehDeCima(p.visao)) obra.muro(-38, 0, 10, 0, 28)
        else pedacoDoMuro(g, { x: -36, y: 0 }, { x: 14, y: 0 }, p.visao)
        obra.torre(18, 2, 16, 44, mao ? '#8d8a7c' : '#66707c', 8)
      }}
    />
  )
  const torre = (
    <Desenho
      chave={`torre ${p.visao}`}
      meio={36}
      sobe={24}
      desenhar={(g) => pincel(g, p.visao, 99).torre(0, 0, 20, 50, mao ? '#8d8a7c' : '#66707c', 8)}
    />
  )
  const portao = (
    <Desenho
      chave={`portao ${p.visao}`}
      meio={44}
      sobe={16}
      desenhar={(g) => {
        const obra = pincel(g, p.visao, 99)
        const telha = mao ? '#8d8a7c' : '#66707c'
        folhasDoPortao(g, { x: -22, y: 6 }, { x: 22, y: 6 }, mao, ehDeCima(p.visao))
        obra.torre(-27, 4, 12, 40, telha, 8)
        obra.torre(27, 4, 12, 40, telha, 8)
      }}
    />
  )
  const coberto = (
    <Desenho
      chave={`coberto ${p.visao}`}
      meio={44}
      sobe={24}
      desenhar={(g) => {
        const telha = mao ? '#8d8a7c' : '#66707c'
        if (ehDeCima(p.visao)) cobertoDeCima(g, { x: -26, y: 0 }, { x: 26, y: 0 }, telha, p.visao)
        else casaDoPortao(g, { x: 0, y: -4 }, 26, 0, telha, p.visao)
      }}
    />
  )
  /** Árvores do modelo escolhido: uma sozinha, um punhado ou um monte. */
  const bosque = (modelo: ModeloDeArvore, quantas: 1 | 3 | 6) => (
    <Desenho
      chave={`mata ${p.visao} ${modelo} ${quantas}`}
      meio={50}
      desenhar={(g) => {
        const lugares = {
          1: [[0, modelo === 'palmeira' ? 30 : 16]],
          3: [
            [-22, -4],
            [22, 2],
            [0, 30],
          ],
          6: [
            [-28, -10],
            [2, -16],
            [30, -6],
            [-18, 22],
            [14, 18],
            [36, 32],
          ],
        }[quantas]
        lugares.forEach(([x, y], i) => {
          g.save()
          g.translate(x!, y!)
          const porte = quantas === 1 ? (modelo === 'palmeira' ? 1.6 : 2) : quantas === 3 ? 1.4 : 1.1
          g.scale(porte, porte)
          desenharPeca(g, { x: 0, y: 0, tipo: 'arvore', giro: 0, formato: modelo, tamanho: 'm', nome: '', semente: i + 1 }, p.visao, 0, 0, 2)
          g.restore()
        })
      }}
    />
  )
  const retangulo = (
    <svg className="mapa__amostra mapa__amostra--simbolo" viewBox="0 0 30 30" aria-hidden="true">
      <path d="M6 8h18v14H6z" fill="none" stroke="currentColor" strokeWidth={2.4} />
      {[
        [3, 5],
        [21, 5],
        [3, 19],
        [21, 19],
      ].map(([x, y]) => (
        <rect key={`${x} ${y}`} x={x} y={y} width={6} height={6} rx={1} fill="currentColor" />
      ))}
    </svg>
  )
  const riscando = (
    <svg className="mapa__amostra mapa__amostra--simbolo" viewBox="0 0 30 30" aria-hidden="true">
      <path d="M3 22q6-14 12-6t10-6" fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" opacity={0.35} />
      <path d="M19 6l8 8M27 6l-8 8" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" />
    </svg>
  )
  const pedaco = (inteiro: boolean) => (
    <svg className="mapa__amostra mapa__amostra--simbolo" viewBox="0 0 30 30" aria-hidden="true">
      {inteiro ? (
        <path d="M4 20L26 10" stroke="currentColor" strokeWidth={5} strokeLinecap="round" opacity={0.35} />
      ) : (
        <path d="M4 20l6-2.7M20 12.700L26 10" stroke="currentColor" strokeWidth={5} strokeLinecap="round" />
      )}
      <path d={inteiro ? 'M9 9l12 12M21 9L9 21' : 'M12 12l6 6M18 12l-6 6'} stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" />
    </svg>
  )

  const marca = (f: FerramentaDeCidade): ReactNode => {
    if (f === 'mover' || f === 'apagar') return <Simbolo tipo={f} />
    if (f === 'peca') return <DesenhoDaPeca tipo={p.tipo} visao={p.visao} realista={p.realista} />
    if (f === 'ruas') return rua(p.larguraDaRua / 1.6)
    if (f === 'rios') return rio(p.larguraDoRio / 1.6)
    if (f === 'mata') return bosque(p.modelo, ARVORES_NO_ICONE[p.quantidade])
    return p.muralha === 'torre' ? torre : p.muralha === 'portao' ? portao : p.muralha === 'coberto' ? coberto : muro
  }
  const item = (chave: string, nome: string, marcado: boolean | undefined, desenho: ReactNode, tocar: () => void, extra: object = {}) => (
    <button key={chave} type="button" className="mapa__item" aria-label={nome} title={nome} aria-pressed={marcado} onClick={tocar} {...extra}>
      {desenho}
      <span aria-hidden="true">{nome}</span>
    </button>
  )
  const escolha = (chave: string, nome: string, marcado: boolean, desenho: ReactNode, escolher: () => void) =>
    item(chave, nome, marcado, desenho, () => {
      escolher()
      setLista(null)
    })
  const opcoes = (qual: Lista) => {
    switch (qual) {
      case 'peca':
        return TIPOS_DE_PECA.map((t) =>
          escolha(t.tipo, t.nome, p.tipo === t.tipo, <DesenhoDaPeca tipo={t.tipo} visao={p.visao} realista={p.realista} />, () =>
            p.aoEscolherTipo(t.tipo),
          ),
        )
      case 'ruas':
        return GROSSURAS.ruas.map((g) =>
          escolha(g.nome, g.nome, p.larguraDaRua === g.largura, rua(g.largura / 1.6), () => p.aoEscolherRua(g.largura)),
        )
      case 'rios':
        return GROSSURAS.rios.map((g) =>
          escolha(g.nome, g.nome, p.larguraDoRio === g.largura, rio(g.largura / 1.6), () => p.aoEscolherRio(g.largura)),
        )
      case 'muralhas':
        return [
          escolha('tracar', 'Traçar', p.muralha === 'tracar', muro, () => p.aoEscolherMuralha('tracar')),
          escolha('retangulo', 'Retângulo', p.muralha === 'retangulo', retangulo, () => p.aoEscolherMuralha('retangulo')),
          escolha('torre', 'Torre', p.muralha === 'torre', torre, () => p.aoEscolherMuralha('torre')),
          escolha('portao', 'Portão de torres', p.muralha === 'portao', portao, () => p.aoEscolherMuralha('portao')),
          escolha('coberto', 'Portão coberto', p.muralha === 'coberto', coberto, () => p.aoEscolherMuralha('coberto')),
        ]
      case 'mata':
        return [
          <span key="quantas" className="mapa__titulo">
            Quantas
          </span>,
          ...QUANTIDADES.map((q) =>
            escolha(q.tipo, q.nome, p.quantidade === q.tipo, bosque(p.modelo, ARVORES_NO_ICONE[q.tipo]), () => p.aoEscolherQuantidade(q.tipo)),
          ),
          <span key="modelo" className="mapa__titulo">
            Modelo
          </span>,
          ...DA_ARVORE.map((m) => escolha(m.tipo, m.nome, p.modelo === m.tipo, bosque(m.tipo, 1), () => p.aoEscolherModelo(m.tipo))),
        ]
      case 'apagar':
        return [
          escolha('unidade', 'Por unidade', p.apagar === 'unidade', pedaco(false), () => p.aoEscolherApagar('unidade')),
          escolha('traco', 'Por traço', p.apagar === 'traco', riscando, () => p.aoEscolherApagar('traco')),
          escolha('inteiro', 'Inteiro', p.apagar === 'inteiro', pedaco(true), () => p.aoEscolherApagar('inteiro')),
        ]
    }
  }
  const atual = FERRAMENTAS.find((f) => f.id === p.ferramenta)!

  return (
    <div className={`mapa__menu mapa__menu--nomes${mao ? ' mapa__menu--mao' : ''}`}>
      <div className="mapa__coluna" role="group" aria-label="Ferramentas">
        <button
          type="button"
          className="mapa__item mapa__item--esconder"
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
              item(
                f.id,
                f.nome,
                p.ferramenta === f.id,
                marca(f.id),
                () => {
                  // O primeiro toque só escolhe; as opções abrem (e fecham) no toque sobre a que já está escolhida.
                  setLista(p.ferramenta === f.id && f.id in LISTAS && lista !== f.id ? (f.id as Lista) : null)
                  p.aoEscolher(f.id)
                },
                { title: `${f.nome} (${ORDEM_DAS_FERRAMENTAS.indexOf(f.id) + 1})` },
              ),
            )}
            {item(
              'grade',
              'Quadriculado',
              p.grade,
              <svg className="mapa__amostra mapa__amostra--simbolo" viewBox="0 0 30 30" aria-hidden="true">
                <path d="M11 4v22M19 4v22M4 11h22M4 19h22" stroke="currentColor" strokeWidth={2} />
              </svg>,
              p.aoQuadricular,
              { 'data-separado': true, title: 'Quadriculado (G)' },
            )}
          </>
        ) : (
          item(atual.id, atual.nome, true, marca(atual.id), () => setAberto(true))
        )}
      </div>
      {aberto && lista && lista === p.ferramenta && (
        <div className={`mapa__coluna${lista === 'peca' || lista === 'mata' ? ' mapa__coluna--grade' : ''}`} role="group" aria-label={LISTAS[lista]}>
          {opcoes(lista)}
        </div>
      )}
    </div>
  )
}
