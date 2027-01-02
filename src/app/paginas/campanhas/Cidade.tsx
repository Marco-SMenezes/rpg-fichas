/** Editor do mapa de cidade (só o mestre): põe, move, gira e personaliza construções; traça ruas, rio e muralha. */
import { useTraco } from './usarTraco'
import { FantasmaNoMapa } from './FantasmaNoMapa'
import { chaveDaPrevia, desenharSolta } from './pecaSolta'
import { ArrastoNaCidade, deslocar, janelaDoRemendo, type Remendo } from './ArrastoNaCidade'
import { adiantarOutraVista, carregarModelos, carregarPeca, esperandoModelo, passoNaGrade, passoSolto, temModelo } from '../../../mapas/predios3d'
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import {
  alturaDa,
  CONSTRUCOES,
  formatosDe,
  girarPeca,
  larguraDa,
  numeradasDa,
  redimensionarCidade,
  tamanhoDaCidade,
  PAREDES,
  TAMANHOS,
  TELHADOS,
  TIPOS_DE_PECA,
  VISOES,
  VISTAS,
  anguloDa,
  GROSSURAS,
  apagarCaminho,
  apagarNaCidade,
  encaixar,
  gerarCidade,
  ocupadoAoMover,
  PASSO_DO_POSTE,
  pecaEm,
  porPeca,
  porPortao,
  porTorre,
  sobreAMuralha,
  sobreConstrucao,
  dentroDoMar,
  LADOS_DO_MAR,
  type LadoDoMar,
  QUADRADO,
  quadradosDaPeca,
  raioDaPeca,
  retanguloDeMuralha,
  tracarNaCidade,
  tracoNaGrade,
  hexDaPeca,
  type Cidade,
  type CorDaPeca,
  type ModeloDeArvore,
  type Peca,
  type TipoDePeca,
} from '../../../mapas/cidade'
import { TamanhoDoMapa } from './TamanhoDoMapa'
import { gerarInterior } from '../../../mapas/interior'
import type { Mapa } from '../../../mapas/mapa'
import { desenharCidade } from '../../../mapas/desenhoCidade'
import { pecasTrocadas, repintarCidade, type Desenho } from '../../../mapas/repintar'
import { colar, desligar, haDesenhista, pedirDesenho, TROCADO } from '../../../mapas/pintor'
import { carregarTexturas } from '../../../mapas/escuro'
import { porMata, RAIO_DO_PINCEL, type Quantidade } from '../../../mapas/floresta'
import type { Ponto } from '../../../mapas/regiao'
import type { MinhaCampanha } from '../../../nuvem/campanhas'
import { apagarMapa, criarMapa, publicarRegiao, salvarMapa, type CidadeSalva, type RegiaoSalva } from '../../../nuvem/mapas'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { caminho } from '../../rotas'
import { gravacao } from './gravacao'
import { InterioresDaCidade, semTeto } from './InterioresDaCidade'
import { CeuDaHora } from './CeuDaHora'
import { DesenhoDaPeca, MenuDaCidade, ORDEM_DAS_FERRAMENTAS, type FerramentaDeCidade, type FormaDeApagar, type FormaDeMuralha } from './MenuDaCidade'
import { sortear } from './NovaCidade'
import { daCidade, daRegiao, naRegiao } from '../../../mapas/ligacao'
import { SeletorDeCor } from './SeletorDeCor'
import { useTelaLarga } from '../../useTelaLarga'
import { BotoesDoMapa, TopoDoMapa } from './TelaDoMapa'
import { ListaDeNumeros } from './ListaDeNumeros'
import { LupaDaCidade } from './LupaDaCidade'
import { useZoomDaFolha } from './usarZoomDaFolha'

const ATALHOS = [
  ['1 a 7', 'Trocar de ferramenta, na ordem do menu'],
  ['G', 'Ligar ou desligar o quadriculado'],
  ['R', 'Girar a prévia ou a construção escolhida'],
  ['Shift + R', 'Girar para o outro lado'],
  ['Setas', 'Mover a construção escolhida'],
  ['Ctrl + D', 'Duplicar a construção escolhida'],
  ['Delete', 'Tirar a construção do mapa'],
  ['Esc', 'Soltar a construção'],
  ['Ctrl + Z', 'Desfazer'],
  ['Ctrl + Y', 'Refazer'],
  ['Espaço + arrastar', 'Mover o mapa com qualquer ferramenta'],
] as const

const OCUPADO = 'Não cabe aí: já tem algo nesses quadrados.'
const NA_MURALHA = 'Não cabe aí: tem muralha.'
const NO_MAR = 'Não cabe aí: é mar.'
const NA_CASA = 'Não cabe aí: tem uma construção.'
const RUA_REPETIDA = 'Já tem uma rua aí.'

const semCor = ({ telhado: _t, parede: _p, ...resto }: Peca) => JSON.stringify(resto)
const soMudouACor = (a: Peca, b: Peca) => semCor(a) === semCor(b)

const NOMES = [
  { valor: undefined, nome: 'Arrumados' },
  { valor: 'numeros', nome: 'Números' },
  { valor: 'zoom', nome: 'Ao aproximar' },
  { valor: 'ocultos', nome: 'Ocultos' },
] as const

export function EditorDeCidade({
  c,
  salva,
  mapas,
  regioes,
}: {
  c: MinhaCampanha
  salva: CidadeSalva
  mapas: Record<string, Mapa>
  regioes: RegiaoSalva[]
}) {
  const [interiores, setInteriores] = useState(mapas)
  const interioresAgora = useRef(interiores)
  interioresAgora.current = interiores
  const [criando, setCriando] = useState(false)
  const [perguntando, setPerguntando] = useState(false)
  const larga = useTelaLarga()
  const [ajustes, setAjustes] = useState(false)
  const [cidade, setCidade] = useState(salva.dados)
  const [nome, setNome] = useState(salva.nome)
  const [ferramenta, setFerramenta] = useState<FerramentaDeCidade>(salva.dados.pecas.length ? 'mover' : 'peca')
  const [tipo, setTipo] = useState<TipoDePeca>('casa')
  const risco = useTraco<Ponto>()
  const { traco } = risco
  // Onde a construção entraria, para a prévia.
  const [sobre, setSobre] = useState<Ponto | null>(null)
  /** O giro com que a próxima peça vai entrar. */
  const [giroDaPrevia, setGiroDaPrevia] = useState(0)
  /** Muda quando chega a imagem em 3D da prévia, para ela se redesenhar. */
  const [, setImagensDaPrevia] = useState(0)
  const [larguraDaRua, setLarguraDaRua] = useState<number>(GROSSURAS.ruas[1].largura)
  const [larguraDoRio, setLarguraDoRio] = useState<number>(GROSSURAS.rios[1].largura)
  const [formaDaMuralha, setFormaDaMuralha] = useState<FormaDeMuralha>('tracar')
  const [apagar, setApagar] = useState<FormaDeApagar>('unidade')
  const [quantidade, setQuantidade] = useState<Quantidade>('muitas')
  const [modelo, setModelo] = useState<ModeloDeArvore>('simples')
  // No celular a ficha só abre quando pedida: o mapa fica livre para mover e girar.
  const [editando, setEditando] = useState(false)
  const [aba, setAba] = useState<'forma' | 'cores' | 'sobre'>('forma')
  const [verAtalhos, setVerAtalhos] = useState(false)
  const [montando, setMontando] = useState<'telhado' | 'parede' | null>(null)
  const [passado, setPassado] = useState<Cidade[]>([])
  const [futuro, setFuturo] = useState<Cidade[]>([])
  // Espaço segurado: o mouse leva o mapa, com qualquer ferramenta.
  const [espaco, setEspaco] = useState(false)
  const [marcada, setMarcada] = useState<Peca | null>(null)
  const [zoom, setZoom] = useState(1)
  const [estado, setEstado] = useState<'' | 'Salvando…' | 'Salvo' | 'Não salvou'>('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [apagando, setApagando] = useState(false)
  const [pronto, setPronto] = useState(false)
  /** Só para ver como fica: não é guardado no mapa, e os jogadores continuam vendo de dia. */
  const [noite, setNoite] = useState(false)
  const deNoite = noite && cidade.visao !== 'mao'
  const tela = useRef<HTMLCanvasElement>(null)
  const quadro = useRef<HTMLDivElement>(null)
  const folha = useRef<HTMLDivElement>(null)
  // A peça que o dedo está levando, e se já saiu do lugar.
  const levando = useRef<{ de: Peca; peca: Peca; antes: Cidade; dx: number; dy: number; andou: boolean } | null>(null)
  // O que mudou e o mapa da tela ainda não mostra (ver ArrastoNaCidade).
  const [arrasto, setArrasto] = useState<{ de: Peca | null; peca: Peca | null } | null>(null)
  const solta = useRef<HTMLCanvasElement>(null)
  const quadroDoArrasto = useRef(0)
  /** O que o mapa da tela está mostrando, e o último desenho pedido. */
  const desenhado = useRef<Desenho | null>(null)
  const pedido = useRef(0)
  const remendo = useRef<{ mapa: Desenho; de: Peca; imagem: Promise<Remendo | null> } | null>(null)
  // A borracha arrastada: como a cidade era antes e por onde o dedo passou.
  const borracha = useRef<{ antes: Cidade; onde: Ponto; inicio: Ponto; andou: boolean } | null>(null)
  // Cidade maior aproxima mais, para o detalhe chegar ao mesmo tamanho.
  const zoomMaximo = 3 * Math.max(1, larguraDa(cidade) / 1000, alturaDa(cidade) / 1300)
  const { mouse, pincou, toque, aproximar } = useZoomDaFolha(
    quadro,
    folha,
    zoom,
    setZoom,
    ferramenta === 'mover' || espaco,
    () => cancelou(),
    (x, y) => !!pegavel(x, y),
    zoomMaximo,
  )

  useEffect(() => {
    let vivo = true
    void document.fonts.load('700 22px Alegreya').then(() => vivo && setPronto(true))
    return () => {
      vivo = false
    }
  }, [])
  const escolhida = marcada && cidade.pecas.includes(marcada) ? marcada : null
  // "Ao aproximar": de perto o desenho recebe a cidade sem o modo, e escreve todos os nomes.
  const perto = cidade.nomes === 'zoom' && zoom >= 1.5
  const desenhada = useMemo(() => (perto ? { ...cidade, nomes: undefined } : cidade), [cidade, perto])
  const ultimaPedida = useRef(desenhada)
  ultimaPedida.current = desenhada
  /** O mapa da tela sem uma peça. Guardado: o mesmo serve para arrastar, girar e tirar. */
  const pedirRemendo = (de: Peca): Promise<Remendo | null> => {
    const mapa = desenhado.current
    if (!mapa || !folha.current) return Promise.resolve(null)
    const guardado = remendo.current
    if (guardado && guardado.mapa === mapa && guardado.de === de) return guardado.imagem
    const { meio: _, ...janela } = janelaDoRemendo(folha.current, mapa.cidade, de)
    const semNada = { ...mapa, marcada: null }
    const sozinho = () => {
      const c = document.createElement('canvas')
      desenharCidade(c, mapa.cidade, null, mapa.comGrade, mapa.semDesenho, false, mapa.deNoite, janela, de)
      return { imagem: c, janela }
    }
    const imagem: Promise<Remendo | null> = haDesenhista()
      ? pedirDesenho('remendo', semNada, tela.current!, janela, de).then(
          (imagem) => ({ imagem, janela }),
          (e: Error) => (e.message === TROCADO ? null : sozinho()),
        )
      : Promise.resolve().then(sozinho)
    remendo.current = { mapa, de, imagem }
    return imagem
  }

  /** A lupa ainda mostra o mapa de antes: o que está por cima fica até ela se refazer, para a cor não voltar. */
  const lupaAtrasada = useRef(false)
  const tirarSobra = () => {
    const l = levando.current
    setArrasto(l?.andou ? { de: l.de, peca: l.de } : null)
  }
  const lupaPintou = () => {
    if (desenhado.current?.cidade === ultimaPedida.current) tirarSobra()
  }

  /** O mapa novo está na tela. O que estava por cima dele sai, menos a peça que o dedo ainda leva. */
  const chegou = (agora: Desenho) => {
    desenhado.current = agora
    risco.desenhado()
    if (!lupaAtrasada.current) tirarSobra()
    // Já deixa pronto o remendo da escolhida: girar de novo aparece na hora.
    if (agora.marcada && haDesenhista()) void pedirRemendo(agora.marcada)
  }

  useLayoutEffect(() => {
    if (!pronto) return
    const agora: Desenho = { cidade: desenhada, marcada: escolhida, comGrade: !!cidade.grade, semDesenho: semTeto(interiores), interiores, deNoite }
    const antes = desenhado.current
    const sozinho = () => {
      if (!antes || !repintarCidade(tela.current!, antes, agora))
        desenharCidade(tela.current!, desenhada, escolhida, agora.comGrade, agora.semDesenho, false, deNoite)
      chegou(agora)
    }
    const este = ++pedido.current
    if (!antes || !haDesenhista()) {
      let vivo = true
      const q = requestAnimationFrame(async () => {
        // Numa mudança, o mapa de antes fica na tela até as imagens em 3D chegarem. No primeiro, aparece o que houver.
        if (antes && cidade.visao === 'escuro') await carregarModelos(cidade)
        if (!vivo) return
        sozinho()
        // O desenhista já guarda o mapa: a primeira mudança sai mais depressa.
        if (!antes && haDesenhista())
          pedirDesenho('mapa', agora, tela.current!).then(
            (i) => i.close(),
            () => undefined,
          )
      })
      return () => {
        vivo = false
        cancelAnimationFrame(q)
      }
    }
    // Aparece já o que mudou; o mapa inteiro, com sombra e luz, vem do desenhista.
    const troca = pecasTrocadas(antes, agora)
    if (troca && troca.sairam.length <= 1 && troca.entraram.length <= 1) {
      const [de, peca] = [troca.sairam[0] ?? null, troca.entraram[0] ?? null]
      // Só a cor mudou no Realista: nada por cima. O quadro de antes fica inteiro, com a luz no chão, até o novo chegar.
      if (de && peca && cidade.visao === 'escuro' && soMudouACor(de, peca)) setArrasto(null)
      else if (de || peca) setArrasto({ de, peca })
      else setArrasto(escolhida && escolhida !== antes.marcada ? { de: escolhida, peca: escolhida } : null)
    } else setArrasto(null)
    pedirDesenho('mapa', agora, tela.current!).then(
      (imagem) => {
        if (este !== pedido.current) return imagem.close()
        colar(tela.current!, imagem)
        chegou(agora)
      },
      (e: Error) => {
        if (e.message !== TROCADO && este === pedido.current) sozinho()
      },
    )
  }, [desenhada, pronto, escolhida, interiores, deNoite])
  useEffect(() => desligar, [])
  // As imagens em 3D também ficam à mão aqui, nas duas vistas: trocar de cor ou de vista não passa por outro desenho.
  useEffect(() => {
    if (cidade.visao !== 'escuro') return
    void carregarModelos(cidade)
    adiantarOutraVista(cidade)
  }, [cidade.pecas, cidade.deCima, cidade.visao])
  // O desenhista tem as texturas dele; o que a tela põe por cima do mapa (a praça que muda) precisa delas aqui.
  useEffect(() => {
    if (cidade.visao === 'escuro') carregarTexturas().catch(() => undefined)
  }, [cidade.visao])

  // No quadriculado o giro vai em passos: os quatro lados, ou oito em quem tem imagem em 3D.
  const passoDaPrevia = passoNaGrade({ tipo, formato: 'simples' })
  const giroNovo = cidade.grade ? (Math.round(giroDaPrevia / passoDaPrevia) * passoDaPrevia) % 360 : giroDaPrevia
  // As imagens da prévia e dos giros vizinhos vêm antes de o mouse chegar ao mapa.
  useEffect(() => {
    const nova: Peca = { x: 0, y: 0, tipo, giro: giroNovo, formato: 'simples', tamanho: 'm', nome: '', semente: 7 }
    if (ferramenta !== 'peca' || cidade.visao !== 'escuro' || !temModelo(nova)) return
    const chegou = () => setImagensDaPrevia((n) => n + 1)
    carregarPeca(nova, !!cidade.deCima).then(chegou, chegou)
  }, [ferramenta, tipo, giroNovo, cidade.visao, cidade.deCima])

  /** Guarda o passo para o Desfazer; uma mudança nova apaga o que se podia refazer. */
  const guardar = (antes: Cidade) => {
    setPassado((p) => [...p, antes].slice(-30))
    setFuturo([])
  }
  const mudar = (nova: Cidade) => {
    if (nova === cidade) return false
    setAviso('')
    guardar(cidade)
    setCidade(nova)
    return true
  }

  // Salva sozinho um instante depois da última mudança, e na hora ao sair da tela.
  const atual = useRef({ nome: salva.nome, cidade: salva.dados })
  const gravado = useRef(atual.current)
  atual.current = { nome, cidade }
  const fila = useRef(Promise.resolve())
  /** As regiões que têm esta cidade num lugar: o rio, a estrada e o mar daqui vão para lá. */
  const ligadas = useRef(regioes)
  const levarARegiao = async (antes: Cidade, depois: Cidade) => {
    for (const regiao of ligadas.current) {
      const lugar = regiao.dados.lugares.find((l) => l.cidadeId === salva.id)
      if (!lugar) continue
      const nova = naRegiao(regiao.dados, lugar, daCidade(antes), daCidade(depois), depois)
      if (nova === regiao.dados) continue
      await salvarMapa(regiao.id, regiao.nome, nova)
      if (nova.jogadores) await publicarRegiao(salva.campanha_id, regiao.id, regiao.nome, nova)
      ligadas.current = ligadas.current.map((r) => (r === regiao ? { ...r, dados: nova } : r))
    }
  }
  /** O que a região tem em volta desta cidade, para gerar de novo sem perder o rio e as estradas dela. */
  const daDona = () => {
    for (const regiao of ligadas.current) {
      const lugar = regiao.dados.lugares.find((l) => l.cidadeId === salva.id)
      if (lugar) return daRegiao(regiao.dados, lugar, cidade)
    }
  }
  const gravar = useRef(() => {
    fila.current = fila.current.then(async () => {
      const v = atual.current
      if (v.nome === gravado.current.nome && v.cidade === gravado.current.cidade) return
      setEstado('Salvando…')
      try {
        await salvarMapa(salva.id, v.nome, v.cidade)
        // Os jogadores recebem a mudança, ou perdem o mapa se o mestre desmarcou.
        if (v.cidade.jogadores || gravado.current.cidade.jogadores)
          await publicarRegiao(salva.campanha_id, salva.id, v.nome, v.cidade, interioresAgora.current)
        await levarARegiao(gravado.current.cidade, v.cidade)
        gravado.current = v
        setEstado('Salvo')
        setErro('')
      } catch (e) {
        setEstado('Não salvou')
        setErro(e instanceof Error ? e.message : 'Não foi possível salvar o mapa.')
      }
    })
    gravacao.ultima = fila.current
    return fila.current
  }).current
  useEffect(() => {
    const t = setTimeout(() => void gravar(), 700)
    return () => clearTimeout(t)
  }, [nome, cidade, gravar])
  useEffect(() => () => void gravar(), [gravar])

  const ponto = (e: PointerEvent): Ponto => {
    const q = tela.current!.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(larguraDa(cidade), ((e.clientX - q.left) / q.width) * larguraDa(cidade))),
      y: Math.max(0, Math.min(alturaDa(cidade), ((e.clientY - q.top) / q.height) * alturaDa(cidade))),
    }
  }
  const noPortao = ferramenta === 'muralhas' && (formaDaMuralha === 'portao' || formaDaMuralha === 'coberto')
  const naTorre = ferramenta === 'muralhas' && formaDaMuralha === 'torre'
  const tracando = ferramenta === 'ruas' || ferramenta === 'rios' || ferramenta === 'mata' || (ferramenta === 'muralhas' && !noPortao && !naTorre)

  /** A peça que o dedo levaria, na ferramenta Mover. A praça é o chão: só sai do lugar depois de escolhida. */
  function pegavel(x: number, y: number) {
    if (ferramenta !== 'mover' || espaco) return null
    const q = tela.current!.getBoundingClientRect()
    const tocada = pecaEm(cidade, { x: ((x - q.left) / q.width) * larguraDa(cidade), y: ((y - q.top) / q.height) * alturaDa(cidade) })
    return tocada && (tocada.tipo !== 'praca' || tocada === escolhida) ? tocada : null
  }
  const pega = useRef(pegavel)
  pega.current = pegavel
  // No dedo, começar em cima de uma construção leva a construção, e não rola o mapa.
  useEffect(() => {
    const el = tela.current!
    const comecar = (e: TouchEvent) => {
      if (e.touches.length === 1 && pega.current(e.touches[0]!.clientX, e.touches[0]!.clientY)) e.preventDefault()
    }
    el.addEventListener('touchstart', comecar, { passive: false })
    return () => el.removeEventListener('touchstart', comecar)
  }, [])

  const levar = (tocada: Peca | null, p: Ponto) => {
    levando.current = tocada ? { de: tocada, peca: tocada, antes: cidade, dx: p.x - tocada.x, dy: p.y - tocada.y, andou: false } : null
    // Enquanto o dedo não anda, o desenhista adianta o mapa sem ela.
    if (tocada && haDesenhista() && desenhado.current?.cidade === cidade) void pedirRemendo(tocada)
  }
  const baixou = (e: PointerEvent) => {
    if (e.isPrimary) pincou.current = false
    if (!e.isPrimary || e.button !== 0 || espaco) return
    const p = ponto(e)
    setSobre(p)
    if (ferramenta === 'mover') {
      levar(pegavel(e.clientX, e.clientY), p)
      if (levando.current) e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    if (tracando) risco.comecar(p)
    else if (ferramenta === 'apagar') borracha.current = { antes: cidade, onde: p, inicio: p, andou: false }
    else if (ferramenta === 'peca') {
      const tocada = pecaEm(cidade, p, tipo === 'poste')
      // A praça é chão: tocar nela põe uma construção em cima.
      levar(tocada && (tocada.tipo !== 'praca' || tipo === 'praca') ? tocada : null, p)
    }
  }
  const andou = (e: PointerEvent) => {
    // Levando uma peça não há prévia, e mudar o estado redesenharia o editor a cada movimento.
    if (!levando.current && e.isPrimary && (e.pointerType !== 'touch' || e.currentTarget.hasPointerCapture(e.pointerId))) setSobre(ponto(e))
    if (!e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const p = ponto(e)
    if (tracando) return risco.seguir(p)
    const b = borracha.current
    if (b) {
      // Por unidade vale o toque: arrastar longe não apaga nada.
      if (!b.andou && Math.hypot(p.x - b.inicio.x, p.y - b.inicio.y) < (apagar === 'traco' ? 14 : 30)) return
      if (apagar !== 'traco') {
        b.andou = true
        return
      }
      const de = b.onde
      setCidade((c) => apagarCaminho(c, [de, p]))
      b.onde = p
      b.andou = true
      return
    }
    const l = levando.current
    if (!l || (!l.andou && Math.hypot(p.x - l.peca.x - l.dx, p.y - l.peca.y - l.dy) < 14)) return
    const solto = { x: Math.round(p.x - l.dx), y: Math.round(p.y - l.dy) }
    l.peca = { ...l.de, ...(cidade.grade ? encaixar(solto, l.de, cidade) : solto) }
    if (!l.andou) {
      l.andou = true
      // Se o mapa ainda mostra a versão anterior dela, é essa que o remendo tira.
      setArrasto({ de: arrasto && arrasto.peca === l.de ? arrasto.de : l.de, peca: l.de })
    }
    // Uma vez por quadro da tela, por mais que o ponteiro ande.
    quadroDoArrasto.current ||= requestAnimationFrame(() => {
      quadroDoArrasto.current = 0
      if (levando.current) deslocar(solta.current, levando.current.de, levando.current.peca)
    })
  }
  /** Depois de arrastar uma peça: guarda, ou devolve ao lugar se caiu em cima de outra. */
  const largar = (l: NonNullable<typeof levando.current>) => {
    const muro = sobreAMuralha(cidade, l.peca)
    const mar = dentroDoMar(cidade, l.peca)
    const casa = sobreConstrucao(cidade, l.peca)
    if (muro || mar || casa || (cidade.grade && ocupadoAoMover(cidade, l.peca, l.de))) {
      setArrasto(null)
      setMarcada(null)
      setAviso(muro ? NA_MURALHA : mar ? NO_MAR : casa ? NA_CASA : OCUPADO)
      return
    }
    setAviso('')
    guardar(l.antes)
    setCidade({ ...l.antes, pecas: l.antes.pecas.map((x) => (x === l.de ? l.peca : x)) })
    setMarcada(l.peca)
    deslocar(solta.current, l.de, l.peca)
  }
  const soltou = (e: PointerEvent) => {
    if (e.pointerType === 'touch') setSobre(null)
    if (!e.isPrimary) return
    // Solto com o espaço ou outro botão, o traço não vale, mas também não fica na tela.
    if (e.button !== 0 || espaco) return risco.limpar()
    risco.soltar()
    const l = levando.current
    levando.current = null
    const b = borracha.current
    borracha.current = null
    if (mouse.arrastou() || pincou.current) {
      risco.limpar()
      return setArrasto(null)
    }
    const p = ponto(e)
    if (ferramenta === 'mover') {
      if (l?.andou) return largar(l)
      // Dois toques seguidos aproximam, e mais dois voltam.
      const a = toque.current
      if (a && e.timeStamp - a.t < 300 && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 48) {
        toque.current = null
        aproximar(zoom > 1 ? 1 / zoom : 2.5, e.clientX, e.clientY, e.pointerType === 'touch')
      } else toque.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }
      return escolher(pecaEm(cidade, p))
    }
    if (tracando) {
      if (!traco.length) return
      if (ferramenta === 'mata' && quantidade === 'uma') {
        const nova = porPeca(cidade, { ...p, tipo: 'arvore', formato: modelo, semente: sortear() })
        if (!mudar(nova)) {
          risco.limpar()
          setAviso(
            sobreConstrucao(cidade, { ...nova0(p), tipo: 'arvore', ...(cidade.grade && encaixar(p, { tipo: 'arvore', tamanho: 'm' }, cidade)) })
              ? NA_CASA
              : 'Não cabe aí.',
          )
        }
        return
      }
      if (ferramenta === 'mata') {
        if (!mudar(porMata(cidade, [...traco, p], quantidade, modelo))) risco.limpar()
        return
      }
      const nova =
        ferramenta === 'muralhas' && formaDaMuralha === 'retangulo'
          ? retanguloDeMuralha(cidade, traco[0]!, p)
          : tracarNaCidade(cidade, ferramenta, [...traco, p], ferramenta === 'ruas' ? larguraDaRua : ferramenta === 'rios' ? larguraDoRio : undefined)
      if (!mudar(nova)) {
        risco.limpar()
        // Riscar em cima de uma rua não muda nada: o aviso diz por quê.
        if (ferramenta === 'ruas' && Math.hypot(p.x - traco[0]!.x, p.y - traco[0]!.y) >= 30) setAviso(RUA_REPETIDA)
      }
    } else if (noPortao) {
      if (!mudar(porPortao(cidade, p, formaDaMuralha === 'coberto'))) setAviso('Toque em cima de uma muralha.')
    } else if (naTorre) {
      if (!mudar(porTorre(cidade, p))) setAviso('Toque em cima de uma muralha, longe do portão.')
    } else if (ferramenta === 'apagar') {
      if (b?.andou) {
        if (cidade !== b.antes) guardar(b.antes)
      } else mudar(apagarNaCidade(cidade, p, apagar === 'inteiro'))
      setMarcada(null)
    } else if (l?.andou) largar(l)
    else if (l) escolher(l.peca)
    else {
      // Cada banca nova vende uma coisa, na ordem da lista.
      const vende = tipo === 'banca' ? formatosDe(tipo)[cidade.pecas.filter((x) => x.tipo === tipo).length % formatosDe(tipo).length] : undefined
      const nova = porPeca(cidade, { ...p, tipo, giro: giroNovo, semente: sortear(), ...(vende && { formato: vende.tipo }) })
      if (mudar(nova)) {
        // Posta a peça, a prévia sai do mouse: para outra, escolhe-se de novo no menu.
        escolher(nova.pecas[nova.pecas.length - 1]!)
        setFerramenta('mover')
        setSobre(null)
      } else {
        const tentada = { ...nova0(p), ...(cidade.grade && encaixar(p, nova0(p), cidade)) }
        setAviso(
          sobreAMuralha(cidade, tentada)
            ? NA_MURALHA
            : dentroDoMar(cidade, tentada)
              ? NO_MAR
              : sobreConstrucao(cidade, tentada)
                ? NA_CASA
                : cidade.grade
                  ? OCUPADO
                  : '',
        )
      }
    }
  }
  /** A peça que se tentou pôr, para saber por que não coube. */
  const nova0 = (p: Ponto): Peca => ({ ...p, tipo, giro: giroNovo, formato: 'simples', tamanho: 'm', nome: '', semente: 0 })
  /** Em cima de outra construção o toque a escolhe, em vez de pôr uma nova. */
  const pecaEmCima = (p: Ponto) => {
    const tocada = pecaEm(cidade, p, tipo === 'poste')
    return !!tocada && tocada.tipo !== 'praca'
  }
  const escolher = (p: Peca | null) => {
    setMarcada(p)
    if (!p) setEditando(false)
  }
  const cancelou = () => {
    risco.limpar()
    setArrasto(null)
    if (borracha.current) setCidade(borracha.current.antes)
    levando.current = null
    borracha.current = null
  }

  const trocar = (mudanca: Partial<Peca>) => {
    if (!escolhida) return
    const nova = { ...escolhida, ...mudanca }
    // Outro tamanho ocupa outros quadrados.
    if (cidade.grade && (mudanca.tamanho || mudanca.tipo)) Object.assign(nova, encaixar(nova, nova, cidade))
    // Sem valor, a chave sai: o banco guarda o mesmo que a tela.
    for (const k of Object.keys(mudanca) as (keyof Peca)[]) if (nova[k] === undefined) delete nova[k]
    mudar({ ...cidade, pecas: cidade.pecas.map((x) => (x === escolhida ? nova : x)) })
    setMarcada(nova)
  }

  /** Opções em grade, cada uma com o desenho em cima do nome. */
  const opcoes = <T extends string>(
    rotulo: string,
    lista: readonly { valor: T; nome: string; desenho: ReactNode }[],
    atual: T,
    escolher: (v: T) => void,
  ) => (
    <div className={`cidade__opcoes${cidade.visao === 'mao' ? ' cidade__opcoes--mao' : ''}`} role="group" aria-label={rotulo}>
      <span aria-hidden="true">{rotulo}</span>
      {lista.map((o) => (
        <button key={o.valor} type="button" aria-pressed={atual === o.valor} onClick={() => escolher(o.valor)}>
          {o.desenho}
          {o.nome}
        </button>
      ))}
    </div>
  )
  /** O mapa em miniatura, com a água do lado escolhido. */
  const desenhoDoMar = (lado: LadoDoMar | '') => (
    <svg className="mapa__amostra" viewBox="0 0 30 30" aria-hidden="true">
      {lado && (
        <path
          d={
            {
              cima: 'M0 0H30V9Q22 13 15 10T0 11Z',
              baixo: 'M0 30H30V21Q22 17 15 20T0 19Z',
              esquerda: 'M0 0H9Q13 8 10 15T11 30H0Z',
              direita: 'M30 0H21Q17 8 20 15T19 30H30Z',
            }[lado]
          }
          fill={cidade.visao === 'mao' ? '#a9bcae' : '#46798a'}
        />
      )}
    </svg>
  )
  /** Sol ou lua, para a hora. No Realista, como no céu; nos outros, o sinal chapado. */
  const desenhoDaHora = (lua: boolean) =>
    cidade.visao === 'escuro' ? (
      <CeuDaHora lua={lua} />
    ) : (
      <svg className="mapa__amostra" viewBox="0 0 30 30" aria-hidden="true">
        {lua ? <path d="M18 5a10 10 0 1 0 7 16A9 9 0 0 1 18 5Z" fill="#c9d2ee" /> : <circle cx="15" cy="15" r="8" fill="#d9a752" />}
      </svg>
    )
  /** A construção escolhida como ficaria com essa mudança. */
  const comoFica = (mudanca: Partial<Peca>) => (
    <DesenhoDaPeca {...escolhida!} {...mudanca} visao={anguloDa(cidade)} realista={cidade.visao === 'escuro'} />
  )

  const cores = (parte: 'telhado' | 'parede', rotulo: string, lista: readonly { cor: string; nome: string }[]) => {
    const atual = escolhida![parte]
    const propria = typeof atual === 'string'
    const escolherCor = (v?: CorDaPeca) => trocar({ [parte]: v })
    return (
      <>
        <div className="cidade__cores" role="group" aria-label={rotulo}>
          <span aria-hidden="true">{rotulo}</span>
          {lista.map((x, i) => (
            <button
              key={x.cor}
              type="button"
              aria-label={x.nome}
              title={x.nome}
              aria-pressed={atual === i}
              style={{ background: x.cor }}
              onClick={() => escolherCor(atual === i ? undefined : i)}
            />
          ))}
          <button
            type="button"
            className="cidade__outra"
            aria-label={`Outra cor: ${rotulo}`}
            title="Outra cor"
            aria-pressed={propria}
            aria-expanded={montando === parte}
            style={propria ? { background: atual } : undefined}
            onClick={() => setMontando(montando === parte ? null : parte)}
          >
            <Icone nome="mais" />
          </button>
        </div>
        {montando === parte && (
          <SeletorDeCor
            key={`${escolhida!.semente} ${escolhida!.x} ${escolhida!.y} ${parte}`}
            cor={hexDaPeca(lista, atual) ?? lista[0]!.cor}
            aoEscolher={(c) => escolherCor(c as `#${string}`)}
          />
        )}
      </>
    )
  }

  const passoDoGiro = (p: Pick<Peca, 'tipo' | 'formato'>) => (cidade.grade ? passoNaGrade(p) : cidade.visao === 'escuro' ? passoSolto(p) : 15)
  /** A praça é um círculo no chão: não há o que girar antes de pôr. */
  const giraAPrevia = ferramenta === 'peca' && tipo !== 'praca'
  /** O girar vale para a prévia quando ela está à vista ou quando não há peça escolhida. */
  const girar = (sentido: 1 | -1) => {
    if (giraAPrevia && (!escolhida || (!!sobre && !espaco && !pecaEmCima(sobre))))
      return setGiroDaPrevia(girarPeca(giroNovo, sentido, passoDoGiro({ tipo, formato: 'simples' })))
    if (escolhida) trocar({ giro: girarPeca(escolhida.giro, sentido, passoDoGiro(escolhida)) })
  }
  const tirar = () => {
    mudar({ ...cidade, pecas: cidade.pecas.filter((x) => x !== escolhida) })
    escolher(null)
  }

  const desfazer = () => {
    if (!passado.length) return
    setFuturo((f) => [cidade, ...f])
    setCidade(passado[passado.length - 1]!)
    setPassado((p) => p.slice(0, -1))
    escolher(null)
  }
  const refazer = () => {
    if (!futuro.length) return
    setPassado((p) => [...p, cidade])
    setCidade(futuro[0]!)
    setFuturo((f) => f.slice(1))
    escolher(null)
  }
  const usar = (f: FerramentaDeCidade) => {
    setFerramenta(f)
    setAjustes(false)
    setAviso('')
    // Trocar de ferramenta fecha a ficha: o mapa volta a ficar grande.
    if (f !== 'mover') escolher(null)
  }
  const quadricular = () => mudar({ ...cidade, grade: !cidade.grade || undefined })
  /** Põe a peça em outro lugar, se couber. */
  const mover = (dx: number, dy: number) => {
    if (!escolhida) return
    const passo = !cidade.grade ? 5 : escolhida.tipo === 'poste' ? PASSO_DO_POSTE : QUADRADO
    const em = { x: escolhida.x + dx * passo, y: escolhida.y + dy * passo }
    const nova = { ...escolhida, ...(cidade.grade ? encaixar(em, escolhida, cidade) : em) }
    if (nova.x < 0 || nova.y < 0 || nova.x > larguraDa(cidade) || nova.y > alturaDa(cidade)) return
    if (nova.x === escolhida.x && nova.y === escolhida.y) return
    if (sobreAMuralha(cidade, nova)) return setAviso(NA_MURALHA)
    if (dentroDoMar(cidade, nova)) return setAviso(NO_MAR)
    if (sobreConstrucao(cidade, nova)) return setAviso(NA_CASA)
    if (cidade.grade && ocupadoAoMover(cidade, nova, escolhida)) return setAviso(OCUPADO)
    mudar({ ...cidade, pecas: cidade.pecas.map((x) => (x === escolhida ? nova : x)) })
    setMarcada(nova)
  }
  /** A cópia fica ao lado, no primeiro lugar livre. */
  const duplicar = () => {
    if (!escolhida) return
    const lado = quadradosDaPeca(escolhida) * QUADRADO
    const passo = cidade.grade ? lado : raioDaPeca(escolhida) * 2.2
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      // A cópia nasce sem interior: cada casa tem o seu.
      const nova = porPeca(cidade, {
        ...escolhida,
        interior: undefined,
        semTeto: undefined,
        x: escolhida.x + dx * passo,
        y: escolhida.y + dy * passo,
      })
      if (mudar(nova)) return setMarcada(nova.pecas[nova.pecas.length - 1]!)
    }
    setAviso('Não há espaço ao lado para a cópia.')
  }

  /** Gera o mapa do interior e liga na construção; ela continua com teto. */
  const criarInterior = async (vazio: boolean) => {
    setPerguntando(false)
    if (!escolhida || criando) return
    const peca = escolhida
    setCriando(true)
    try {
      const nomeDaCasa = peca.nome || TIPOS_DE_PECA.find((t) => t.tipo === peca.tipo)!.nome
      const m = await criarMapa(c.id, `${nomeDaCasa} · ${nome}`.slice(0, 80), gerarInterior(peca, vazio))
      setInteriores((i) => ({ ...i, [m.id]: m.dados }))
      const nova = { ...peca, interior: m.id }
      mudar({ ...atual.current.cidade, pecas: atual.current.cidade.pecas.map((x) => (x === peca ? nova : x)) })
      setMarcada(nova)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível criar o interior.')
    } finally {
      setCriando(false)
    }
  }
  const entrar = async () => {
    const id = escolhida?.interior
    await gravar()
    if (id) location.hash = caminho.campanha(c.id, 'mapas', id)
  }
  // O mapa do interior pode ter sido apagado na lista: aí a construção volta a não ter.
  const comInterior = !!escolhida?.interior && !!interiores[escolhida.interior]

  // Atalhos do computador. Escrevendo num campo (o nome da casa), a letra é só letra.
  const atalho = useRef((_: KeyboardEvent) => {})
  atalho.current = (e) => {
    // Com uma peça no dedo, as teclas esperam.
    if (levando.current?.andou || e.altKey || (e.target as Element).closest?.('input, textarea, select, dialog')) return
    const tecla = e.key.toLowerCase()
    const feito = () => e.preventDefault()
    if (e.ctrlKey || e.metaKey) {
      if (tecla === 'z' && !e.shiftKey) return (feito(), desfazer())
      if (tecla === 'y' || (tecla === 'z' && e.shiftKey)) return (feito(), refazer())
      if (tecla === 'd') return (feito(), duplicar())
      return
    }
    if (tecla === ' ') return (feito(), setEspaco(true))
    const n = Number(tecla)
    if (n >= 1 && n <= ORDEM_DAS_FERRAMENTAS.length) return usar(ORDEM_DAS_FERRAMENTAS[n - 1]!)
    if (tecla === 'g') return void quadricular()
    if (tecla === 'r') return (feito(), girar(e.shiftKey ? -1 : 1))
    if (!escolhida) return
    const seta = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[tecla]
    if (seta) return (feito(), mover(seta[0]!, seta[1]!))
    if (tecla === 'delete' || tecla === 'backspace') return (feito(), tirar())
    if (tecla === 'escape') return (feito(), escolher(null))
  }
  useEffect(() => {
    const desceu = (e: KeyboardEvent) => atalho.current(e)
    const subiu = (e: KeyboardEvent) => {
      if (e.key !== ' ') return
      // Sem isto, o espaço aperta o botão que estiver com o foco.
      if (!(e.target as Element).closest?.('input, textarea, select, dialog')) e.preventDefault()
      setEspaco(false)
    }
    const largou = () => setEspaco(false)
    window.addEventListener('keydown', desceu)
    window.addEventListener('keyup', subiu)
    window.addEventListener('blur', largou)
    return () => {
      window.removeEventListener('keydown', desceu)
      window.removeEventListener('keyup', subiu)
      window.removeEventListener('blur', largou)
    }
  }, [])

  const construcao = escolhida && CONSTRUCOES.includes(escolhida.tipo)
  const nomeDoTipo = escolhida && TIPOS_DE_PECA.find((t) => t.tipo === escolhida.tipo)!.nome
  const ficha = escolhida && (larga || editando) && (
    <div className="regiao__ficha" role="region" aria-label={escolhida.nome || nomeDoTipo!}>
      <div className="regiao__titulo">
        <h3>{escolhida.nome || nomeDoTipo}</h3>
        <button
          type="button"
          className="botao botao--fantasma botao--icone"
          aria-label="Fechar a construção"
          onClick={() => (larga ? escolher(null) : setEditando(false))}
        >
          <Icone nome="fechar" />
        </button>
      </div>
      {construcao && (
        <div className="segmentos segmentos--iguais cidade__abas" role="group" aria-label="O que editar">
          {(
            [
              ['forma', 'Forma', 'casa'],
              ['cores', 'Cores', 'paleta'],
              ['sobre', 'Nome e texto', 'editar'],
            ] as const
          ).map(([v, n, i]) => (
            <button key={v} type="button" aria-pressed={aba === v} onClick={() => setAba(v)}>
              <Icone nome={i} />
              {n}
            </button>
          ))}
        </div>
      )}
      <div className="regiao__campos">
        {(!construcao || aba === 'forma') && (
          <>
            {construcao &&
              opcoes(
                'O que é',
                TIPOS_DE_PECA.filter((t) => CONSTRUCOES.includes(t.tipo)).map((t) => ({
                  valor: t.tipo,
                  nome: t.nome,
                  desenho: <DesenhoDaPeca tipo={t.tipo} visao={anguloDa(cidade)} />,
                })),
                escolhida.tipo,
                (tipo) => trocar({ tipo }),
              )}
            {formatosDe(escolhida.tipo).length > 0 &&
              opcoes(
                escolhida.tipo === 'banca'
                  ? 'Mercadoria'
                  : escolhida.tipo === 'arvore' || escolhida.tipo === 'templo'
                    ? 'Modelo'
                    : escolhida.tipo === 'horta'
                      ? 'Plantação'
                      : 'Formato',
                formatosDe(escolhida.tipo).map((f) => ({ valor: f.tipo, nome: f.nome, desenho: comoFica({ formato: f.tipo, tamanho: undefined }) })),
                escolhida.formato,
                (formato) => trocar({ formato }),
              )}
            {opcoes(
              'Tamanho',
              TAMANHOS.map((t) => ({ valor: t.tipo, nome: t.nome, desenho: comoFica({ tamanho: t.tipo }) })),
              escolhida.tamanho,
              (tamanho) => trocar({ tamanho }),
            )}
            {escolhida.tipo === 'poste' && (
              <label className="mapa__marca">
                <input type="checkbox" checked={!escolhida.apagado} onChange={(e) => trocar({ apagado: !e.target.checked || undefined })} />
                Luz acesa
              </label>
            )}
            {escolhida.tipo === 'banca' && cores('telhado', 'Toldo', TELHADOS)}
            <button type="button" className="botao" onClick={() => trocar({ semente: sortear() })}>
              <Icone nome="dados" />
              Outro desenho
            </button>
            {construcao && comInterior && (
              <button type="button" className="botao botao--fantasma" onClick={() => trocar({ interior: undefined, semTeto: undefined })}>
                Desligar o interior
              </button>
            )}
          </>
        )}
        {construcao && aba === 'cores' && (
          <>
            {cores('telhado', 'Telhado', TELHADOS)}
            {cores('parede', 'Paredes', PAREDES)}
          </>
        )}
        {construcao && aba === 'sobre' && (
          <>
            <label>
              Nome
              <input value={escolhida.nome} maxLength={40} onChange={(e) => trocar({ nome: e.target.value })} />
            </label>
            <label className="mapa__marca">
              <input type="checkbox" checked={!escolhida.semNome} onChange={(e) => trocar({ semNome: !e.target.checked || undefined })} />
              Mostrar o nome no mapa
            </label>
            <label>
              Descrição
              <textarea
                rows={3}
                maxLength={300}
                value={escolhida.descricao ?? ''}
                onChange={(e) => trocar({ descricao: e.target.value || undefined })}
              />
            </label>
            <label className="mapa__marca">
              <input type="checkbox" checked={!!escolhida.revelado} onChange={(e) => trocar({ revelado: e.target.checked || undefined })} />
              <Icone nome="olho" />
              Nome e descrição revelados aos jogadores
            </label>
          </>
        )}
      </div>
    </div>
  )

  // No quadriculado, o que se vê riscado é o que vai ficar.
  const riscado =
    ferramenta === 'muralhas' && formaDaMuralha === 'retangulo' && traco.length
      ? (() => {
          const [a, b] = [traco[0]!, traco[traco.length - 1]!]
          return [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }, a]
        })()
      : cidade.grade
        ? tracoNaGrade(traco, cidade)
        : traco

  return (
    <section data-ajustes={ajustes || undefined} className="bloco mapas regiao editor-mapa" aria-label={`Editor do mapa ${nome}`}>
      <TopoDoMapa
        voltar={caminho.campanha(c.id, 'mapas')}
        nome={nome}
        aoRenomear={setNome}
        estado={estado}
        ajustes={ajustes}
        aoAjustar={() => setAjustes((v) => !v)}
      >
        <BotoesDoMapa
          podeDesfazer={!!passado.length}
          aoDesfazer={desfazer}
          podeDiminuir={zoom > 1}
          aoDiminuir={() => setZoom((z) => Math.max(1, z - 0.5))}
          podeAumentar={zoom < zoomMaximo}
          aoAumentar={() => setZoom((z) => Math.min(zoomMaximo, z + 0.5))}
        />
        <button type="button" className="botao cidade__atalhos" onClick={() => setVerAtalhos(true)}>
          Atalhos
        </button>
      </TopoDoMapa>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      <div className="editor-mapa__corpo">
        <div className="editor-mapa__area">
          <div className={`regiao__quadro${ferramenta === 'mover' || espaco ? ' regiao__quadro--mao' : ''}`} ref={quadro}>
            <div
              className="regiao__folha"
              ref={folha}
              style={{ '--proporcao': larguraDa(cidade) / alturaDa(cidade), '--zoom': zoom } as CSSProperties}
            >
              <canvas
                ref={tela}
                className={`regiao__tela${ferramenta === 'mover' || espaco ? '' : ' regiao__tela--desenhando'}`}
                width={larguraDa(cidade)}
                height={alturaDa(cidade)}
                role="img"
                aria-label={`Mapa ${nome}`}
                onPointerDown={baixou}
                onPointerMove={andou}
                onPointerUp={soltou}
                onPointerCancel={cancelou}
                onLostPointerCapture={risco.perdeu}
                onPointerLeave={() => setSobre(null)}
              />
              <LupaDaCidade
                quadro={quadro}
                folha={folha}
                cidade={desenhada}
                marcada={escolhida}
                comGrade={cidade.grade}
                semDesenho={semTeto(interiores)}
                interiores={interiores}
                deNoite={deNoite}
                zoom={zoom}
                atrasada={lupaAtrasada}
                aoPintar={lupaPintou}
              />
              {arrasto && (
                <ArrastoNaCidade
                  folha={folha}
                  cidade={desenhada}
                  de={arrasto.de}
                  peca={arrasto.peca}
                  onde={levando.current?.peca ?? arrasto.peca}
                  solta={solta}
                  pedirRemendo={pedirRemendo}
                  semDesenho={semTeto(interiores)}
                  deNoite={deNoite}
                />
              )}
              {ferramenta === 'peca' && !espaco && sobre && !levando.current && !pecaEmCima(sobre) && (
                <FantasmaNoMapa
                  {...(cidade.grade ? encaixar(sobre, nova0(sobre), cidade) : sobre)}
                  lado={tipo === 'praca' ? 260 : CONSTRUCOES.includes(tipo) ? 300 : 160}
                  largura={larguraDa(cidade)}
                  altura={alturaDa(cidade)}
                  classe="cidade__previa"
                  chave={chaveDaPrevia(cidade, { ...nova0({ x: 0, y: 0 }), semente: 7 }, deNoite)}
                  desenhar={(g) => {
                    const nova = { ...nova0({ x: 0, y: 0 }), semente: 7 }
                    // No Realista, quem tem modelo em 3D aparece com ele já na prévia.
                    if (cidade.visao === 'escuro' && esperandoModelo(nova, !!cidade.deCima)) return
                    const meio = g.canvas.width / 4
                    const noMapa = () => g.setTransform(2, 0, 0, 2, meio * 2, meio * 2)
                    desenharSolta(g, cidade, nova, 2, noMapa, { deNoite, forcaDoAnel: 0.55 })
                  }}
                />
              )}
              <InterioresDaCidade
                cidade={arrasto?.de ? { ...cidade, pecas: cidade.pecas.filter((p) => p !== arrasto.de) } : cidade}
                interiores={interiores}
              />
              {traco.length > 0 && tracando && (
                <svg
                  className={`regiao__risco${ferramenta === 'mata' ? ' regiao__risco--mata' : ''}`}
                  viewBox={`0 0 ${larguraDa(cidade)} ${alturaDa(cidade)}`}
                  aria-hidden="true"
                >
                  <polyline
                    points={[...riscado, ...riscado.slice(-1)].map((p) => `${p.x},${p.y}`).join(' ')}
                    style={{
                      strokeWidth:
                        ferramenta === 'ruas'
                          ? larguraDaRua
                          : ferramenta === 'rios'
                            ? larguraDoRio
                            : ferramenta === 'mata'
                              ? quantidade === 'uma'
                                ? 24
                                : RAIO_DO_PINCEL * 2
                              : 12,
                    }}
                  />
                </svg>
              )}
            </div>
          </div>
          <ListaDeNumeros lugares={cidade.nomes === 'numeros' ? numeradasDa(cidade) : []} marcado={escolhida} aoTocar={escolher} />
          <MenuDaCidade
            ferramenta={ferramenta}
            tipo={tipo}
            visao={anguloDa(cidade)}
            realista={cidade.visao === 'escuro'}
            larguraDaRua={larguraDaRua}
            larguraDoRio={larguraDoRio}
            muralha={formaDaMuralha}
            apagar={apagar}
            quantidade={quantidade}
            modelo={modelo}
            grade={!!cidade.grade}
            aoEscolher={usar}
            aoEscolherTipo={setTipo}
            aoEscolherRua={setLarguraDaRua}
            aoEscolherRio={setLarguraDoRio}
            aoEscolherMuralha={setFormaDaMuralha}
            aoEscolherApagar={setApagar}
            aoEscolherQuantidade={setQuantidade}
            aoEscolherModelo={setModelo}
            aoQuadricular={quadricular}
          />
          <div className="cidade__acoes">
            {aviso && (
              <p role="status" className="suave">
                {aviso}
              </p>
            )}
            {!escolhida && giraAPrevia && (
              <>
                <button type="button" className="botao" title="Girar a próxima para a esquerda (Shift + R)" onClick={() => girar(-1)}>
                  Girar ↺
                </button>
                <button type="button" className="botao" title="Girar a próxima para a direita (R)" onClick={() => girar(1)}>
                  Girar ↻
                </button>
                {giroNovo !== 0 && (
                  <p role="status" className="suave">
                    A próxima entra girada em {giroNovo}°
                  </p>
                )}
              </>
            )}
            {escolhida && (
              <>
                {construcao &&
                  (comInterior ? (
                    <>
                      <button type="button" className="botao botao--primario" onClick={() => void entrar()}>
                        <Icone nome="mapa" />
                        Entrar
                      </button>
                      <button
                        type="button"
                        className="botao"
                        aria-pressed={!!escolhida.semTeto}
                        onClick={() => trocar({ semTeto: !escolhida.semTeto || undefined })}
                      >
                        <Icone nome="olho" />
                        Sem teto
                      </button>
                    </>
                  ) : (
                    <button type="button" className="botao" disabled={criando} onClick={() => setPerguntando(true)}>
                      <Icone nome="mais" />
                      {criando ? 'Criando…' : 'Criar interior'}
                    </button>
                  ))}
                <button type="button" className="botao" title="Girar para a esquerda (Shift + R)" onClick={() => girar(-1)}>
                  Girar ↺
                </button>
                <button type="button" className="botao" title="Girar para a direita (R)" onClick={() => girar(1)}>
                  Girar ↻
                </button>
                {!larga && !editando && (
                  <button type="button" className="botao" onClick={() => setEditando(true)}>
                    Editar
                  </button>
                )}
                <button type="button" className="botao" aria-label="Tirar do mapa" title="Tirar do mapa (Delete)" onClick={tirar}>
                  <Icone nome="lixo" />
                  Tirar
                </button>
              </>
            )}
          </div>
        </div>
        <div className="mapa__controles">
          {ficha}
          <div className="editor-mapa__ajustes">
            {opcoes(
              'Visual',
              VISOES.map((v) => {
                const desenho = <DesenhoDaPeca tipo="casa" visao={anguloDa({ visao: v.tipo, deCima: cidade.deCima })} />
                return {
                  valor: v.tipo,
                  nome: v.nome,
                  desenho: v.tipo === 'escuro' ? <span className="cidade__amostra-escura">{desenho}</span> : desenho,
                }
              }),
              cidade.visao,
              (visao) => mudar(visao === cidade.visao ? cidade : { ...cidade, visao }),
            )}
            {cidade.visao !== 'mao' &&
              opcoes(
                'Hora',
                [
                  { valor: 'dia', nome: 'Dia', desenho: desenhoDaHora(false) },
                  { valor: 'noite', nome: 'Noite', desenho: desenhoDaHora(true) },
                ],
                deNoite ? 'noite' : 'dia',
                (h) => setNoite(h === 'noite'),
              )}
            {opcoes(
              'Vista',
              VISTAS.map((v) => ({
                valor: v.tipo,
                nome: v.nome,
                desenho: <DesenhoDaPeca tipo="casa" visao={anguloDa({ visao: cidade.visao, deCima: v.tipo === 'cima' })} />,
              })),
              cidade.deCima ? 'cima' : 'frente',
              (a) => mudar((a === 'cima') === !!cidade.deCima ? cidade : { ...cidade, deCima: a === 'cima' }),
            )}
            {opcoes(
              'Mar',
              [{ valor: '' as const, nome: 'Sem mar' }, ...LADOS_DO_MAR.map((l) => ({ valor: l.tipo, nome: l.nome }))].map((o) => ({
                ...o,
                desenho: desenhoDoMar(o.valor),
              })),
              cidade.mar ?? '',
              (lado) => {
                const mar = lado || undefined
                if (mar !== cidade.mar) mudar({ ...cidade, mar, ...(cidade.gerada && { gerada: { ...cidade.gerada, mar } }) })
              },
            )}
            {cidade.gerada && (
              <button
                type="button"
                className="botao"
                onClick={() => {
                  // A cidade nova nasce no tamanho de sempre e depois ganha o deste mapa, crescendo para longe do mar.
                  const gerada = gerarCidade({ ...cidade.gerada!, visao: cidade.visao, deCima: cidade.deCima, da: daDona() }, sortear())
                  const mar = gerada.mar
                  mudar({
                    ...redimensionarCidade(
                      gerada,
                      tamanhoDaCidade(cidade),
                      mar === 'direita' ? 'esquerda' : 'direita',
                      mar === 'baixo' ? 'cima' : 'baixo',
                    ).cidade,
                    jogadores: cidade.jogadores,
                    grade: cidade.grade,
                    mapaTodo: cidade.mapaTodo,
                  })
                  escolher(null)
                }}
              >
                <Icone nome="dados" />
                Gerar de novo
              </button>
            )}
            <div className="editor-mapa__grupo">
              <span aria-hidden="true">Nomes</span>
              <div className="segmentos regiao__opcoes" role="group" aria-label="Nomes">
                {NOMES.map((o) => (
                  <button
                    key={o.nome}
                    type="button"
                    aria-pressed={cidade.nomes === o.valor}
                    onClick={() => mudar(cidade.nomes === o.valor ? cidade : { ...cidade, nomes: o.valor })}
                  >
                    {o.nome}
                  </button>
                ))}
              </div>
            </div>
            <TamanhoDoMapa
              tamanho={tamanhoDaCidade(cidade)}
              redimensionar={(para, x, y) => {
                const r = redimensionarCidade(cidade, para, x, y)
                return { novo: r.cidade, perdeu: r.perdeu }
              }}
              aoMudar={(nova) => {
                mudar(nova)
                escolher(null)
              }}
            />
            <label className="mapa__marca">
              <input type="checkbox" checked={!!cidade.jogadores} onChange={(e) => mudar({ ...cidade, jogadores: e.target.checked || undefined })} />
              <Icone nome="olho" />
              Os jogadores podem ver este mapa
            </label>
            {cidade.jogadores && (
              <label className="mapa__marca">
                <input type="checkbox" checked={!!cidade.mapaTodo} onChange={(e) => mudar({ ...cidade, mapaTodo: e.target.checked || undefined })} />
                <Icone nome="mapa" />
                Mostrar o mapa todo, com todos os nomes
              </label>
            )}
            <button type="button" className="botao botao--fantasma mapas__apagar" onClick={() => setApagando(true)}>
              <Icone nome="lixo" />
              Apagar mapa
            </button>
          </div>
        </div>
      </div>
      <Dialogo aberto={verAtalhos} titulo="Atalhos do teclado" aoFechar={() => setVerAtalhos(false)}>
        <dl className="cidade__teclas">
          {ATALHOS.map(([tecla, faz]) => (
            <Fragment key={tecla}>
              <dt>{tecla}</dt>
              <dd>{faz}</dd>
            </Fragment>
          ))}
        </dl>
      </Dialogo>
      <Dialogo
        aberto={apagando}
        titulo={`Apagar ${nome}?`}
        aoFechar={() => setApagando(false)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setApagando(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--primario"
              onClick={() =>
                void apagarMapa(salva.id).then(
                  () => {
                    gravado.current = atual.current
                    location.hash = caminho.campanha(c.id, 'mapas')
                  },
                  (e) => setErro(e.message),
                )
              }
            >
              Apagar
            </button>
          </>
        }
      >
        <p>O desenho não volta.</p>
      </Dialogo>
      <Dialogo
        aberto={perguntando}
        titulo="Como começa o interior?"
        aoFechar={() => setPerguntando(false)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => void criarInterior(true)}>
              Cômodo vazio
            </button>
            <button type="button" className="botao botao--primario" onClick={() => void criarInterior(false)}>
              Cômodos e móveis
            </button>
          </>
        }
      >
        <p>Os dois têm a porta e o formato da casa, e dá para mudar tudo depois.</p>
      </Dialogo>
    </section>
  )
}
