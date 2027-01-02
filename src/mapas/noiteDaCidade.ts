/**
 * A noite da cidade, por cima do desenho já pronto de dia: escurecimento azulado, a luz dos postes no chão e nas
 * fachadas viradas para eles (com a sombra das construções) e as janelas e lampiões das construções em 3D.
 * Tudo se empilha de trás para a frente, para quem está na frente cobrir a luz de quem está atrás.
 */
import { alcanceDaPeca, desenharPeca } from './casas'
import { CONSTRUCOES, porteDaPeca, TAMANHOS, type Peca, PLANTAS } from './cidade'
import { esperandoModelo, imagemDo, lampiaoDo, nivelPara, paredesDe, quadroDo, temModelo } from './predios3d'
import { ehDeCima, type Visao } from './visao'

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

/** Até onde a luz de um poste chega, em unidades do mapa. */
const RAIO = 150
export const RAIO_DA_LUZ = RAIO
/** O halo no chão: núcleo claro e quente, esfriando para o laranja e sumindo sem borda. */
const HALO: [number, string][] = [
  [0, 'rgba(255,198,118,1)'],
  [0.12, 'rgba(255,178,90,.88)'],
  [0.28, 'rgba(255,154,66,.66)'],
  [0.45, 'rgba(255,138,52,.43)'],
  [0.62, 'rgba(255,128,46,.23)'],
  [0.8, 'rgba(255,120,40,.06)'],
  [1, 'rgba(255,120,40,0)'],
]
/** A luz quente que pega em paredes, lenha e barris. */
const BANHO: [number, string][] = [
  [0, 'rgba(255,178,92,1)'],
  [0.55, 'rgba(255,146,62,.8)'],
  [1, 'rgba(255,120,40,0)'],
]
/** O quanto a fachada avança para os lados da planta, para pegar a lenha, o alpendre e os beirais. */
const SOBRA = 1.18
/** O máximo que a soma dos postes chega a clarear: perto uns dos outros, o chão não estoura. */
const TETO = '#c47a32'
const COS = Math.cos((37 * Math.PI) / 180)
function tela(l: number, a: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(l))
  c.height = Math.max(1, Math.ceil(a))
  return c
}

interface Casa {
  p: Peca
  /** Os quatro cantos da planta, no chão do mapa sem o achatamento da vista. */
  cantos: XY[]
  altura: number
}

function planta(p: Peca): Casa | null {
  const medidas = PLANTAS[p.tipo]
  if (!medidas || !CONSTRUCOES.includes(p.tipo)) return null
  const [l, d, h] = medidas
  const k = porteDaPeca(p.tipo) * TAMANHOS.find((t) => t.tipo === p.tamanho)!.vezes
  const a = (p.giro * Math.PI) / 180
  const [co, si] = [Math.cos(a), Math.sin(a)]
  const cantos = (
    [
      [-l, -d],
      [l, -d],
      [l, d],
      [-l, d],
    ] as const
  ).map(([u, w]): XY => [u * co - w * si, u * si + w * co])
  return { p, cantos: cantos.map(([x, y]): XY => [x * k, y * k]), altura: h * k }
}

const cruza = (a: XY, b: XY, c: XY, d: XY) => {
  const lado = (p: XY, q: XY, r: XY) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
  return lado(a, b, c) * lado(a, b, d) < 0 && lado(c, d, a) * lado(c, d, b) < 0
}

export interface Noite {
  /** O desenho de dia, já pronto, onde a noite é pintada. */
  g: Ctx
  /** Só o que fica em pé, sobre fundo transparente. */
  emPe: HTMLCanvasElement
  escala: number
  /** No Realista as construções em 3D entram como imagem; nos outros visuais vale sempre o desenho. */
  modelos: boolean
  visao: Visao
  /** As peças em pé e desenhadas. */
  pecas: Peca[]
  /** A marca da escolhida, que a escuridão apagaria. */
  marca?: (g: Ctx) => void
  /** O canto do pedaço que está sendo desenhado, em unidades do mapa. */
  origem: XY
  aparece: (x: number, y: number, r: number) => boolean
}

/** O luar sobre uma peça solta, sozinha num fundo transparente: o mesmo tom que o mapa ganha de noite. */
export function anoitecerSolta(g: Ctx) {
  const { width: L, height: A } = g.canvas
  const forma = tela(L, A)
  forma.getContext('2d')!.drawImage(g.canvas, 0, 0)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalCompositeOperation = 'color'
  g.globalAlpha = 0.5
  g.fillStyle = '#3d5080'
  g.fillRect(0, 0, L, A)
  g.globalAlpha = 1
  g.globalCompositeOperation = 'multiply'
  g.fillStyle = '#98a4d6'
  g.fillRect(0, 0, L, A)
  g.globalCompositeOperation = 'destination-in'
  g.drawImage(forma, 0, 0)
  g.restore()
}

export function anoitecer({ g, emPe, escala, modelos, visao, pecas, marca, origem: [x0, y0], aparece }: Noite) {
  const { width: L, height: A } = g.canvas
  const deCima = ehDeCima(visao)
  const sen = deCima ? 1 : Math.sin((37 * Math.PI) / 180)
  const em3d = (p: Peca) => modelos && temModelo(p)
  const dia = tela(L, A)
  dia.getContext('2d')!.drawImage(g.canvas, 0, 0)

  /** O recorte de uma peça: a imagem em 3D ou o desenho dela numa tela à parte. */
  const recortes = new Map<Peca, { img: CanvasImageSource; x: number; y: number; lado: number }>()
  const recorte = (p: Peca) => {
    let r = recortes.get(p)
    if (r) return r
    const pronta = em3d(p) ? imagemDo(p, deCima, 'dia') : undefined
    if (pronta) r = { img: pronta, ...quadroDo(p) }
    else {
      const porte = porteDaPeca(p.tipo)
      const lado = 320 * porte * (p.tamanho === 'g' ? 1.32 : 1)
      const c = tela(lado * escala, lado * escala)
      const t = c.getContext('2d')!
      t.scale(escala, escala)
      t.translate(lado / 2, lado / 2)
      t.scale(porte, porte)
      t.lineCap = t.lineJoin = 'round'
      desenharPeca(t, p, visao, 0, 0, escala)
      r = { img: c, x: p.x - lado / 2, y: p.y - lado / 2, lado }
    }
    recortes.set(p, r)
    return r
  }
  const apagar = (t: Ctx, p: Peca) => {
    const r = recorte(p)
    t.globalCompositeOperation = 'destination-out'
    t.drawImage(r.img, r.x, r.y, r.lado, r.lado)
  }
  const emOrdem = pecas.filter((p) => aparece(p.x, p.y, alcanceDaPeca(p))).sort((a, b) => a.y - b.y)
  // A sombra vem de qualquer casa, mesmo das que ficaram fora do pedaço.
  const casas = pecas.map(planta).filter((c): c is Casa => !!c)
  const postes = pecas.filter((p) => p.tipo === 'poste' && !p.apagado && aparece(p.x, p.y, RAIO))

  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  // Primeiro a cor vira a do luar, sem mexer no claro e escuro; depois escurece. Nada é coberto por cima,
  // então a sombra continua preta e não fica névoa.
  g.globalCompositeOperation = 'color'
  g.globalAlpha = 0.5
  g.fillStyle = '#3d5080'
  g.fillRect(0, 0, L, A)
  g.globalAlpha = 1
  g.globalCompositeOperation = 'multiply'
  g.fillStyle = '#98a4d6'
  g.fillRect(0, 0, L, A)
  // Um resto de claridade nas paredes, para não virarem um borrão contra o chão.
  const paredes = tela(L, A)
  const pa = paredes.getContext('2d')!
  pa.drawImage(dia, 0, 0)
  pa.globalCompositeOperation = 'destination-in'
  pa.drawImage(emPe, 0, 0)
  g.globalCompositeOperation = 'lighter'
  g.globalAlpha = 0.1
  g.drawImage(paredes, 0, 0)
  g.globalAlpha = 1
  // A cor escolhida das paredes volta por cima do luar, antes da luz dos postes.
  if (pecas.some((p) => em3d(p) && paredesDe(p, deCima))) {
    const tintas = tela(L, A)
    const t = tintas.getContext('2d')!
    t.setTransform(escala, 0, 0, escala, -x0 * escala, -y0 * escala)
    t.imageSmoothingQuality = 'high'
    for (const p of emOrdem) {
      apagar(t, p)
      const cor = em3d(p) ? paredesDe(p, deCima) : undefined
      if (!cor) continue
      const q = quadroDo(p)
      t.globalCompositeOperation = 'source-over'
      t.drawImage(cor, q.x, q.y, q.lado, q.lado)
    }
    g.globalCompositeOperation = 'source-over'
    g.globalAlpha = 0.85
    g.drawImage(tintas, 0, 0)
    g.globalAlpha = 1
  }

  /** Onde a luz de todos os postes se junta antes de ir para o mapa. */
  const luz = tela(L, A)
  const lz = luz.getContext('2d')!
  lz.fillStyle = '#000'
  lz.fillRect(0, 0, L, A)
  const lado = 2 * RAIO * escala
  /** Uma tela só em volta do poste, com as coordenadas do mapa. */
  const emVolta = (x: number, y: number) => {
    const c = tela(lado, lado)
    const t = c.getContext('2d')!
    t.setTransform(escala, 0, 0, escala, (RAIO - x) * escala, (RAIO - y) * escala)
    return { c, t }
  }
  const clarao = (t: Ctx, x: number, y: number, raio: number, achatado: number, cores: [number, string][]) => {
    t.save()
    t.translate(x, y)
    t.scale(1, achatado)
    const v = t.createRadialGradient(0, 0, 0, 0, 0, raio)
    for (const [onde, cor] of cores) v.addColorStop(onde, cor)
    t.fillStyle = v
    t.fillRect(-raio, -raio, 2 * raio, 2 * raio)
    t.restore()
  }
  /** `screen` soma sem nunca passar do branco, ao contrário de `lighter`. */
  const somar = (para: Ctx, c: HTMLCanvasElement, x: number, y: number, alfa = 1) => {
    para.globalCompositeOperation = 'screen'
    para.globalAlpha = alfa
    para.drawImage(c, Math.round((x - x0 - RAIO) * escala), Math.round((y - y0 - RAIO) * escala))
    para.globalAlpha = 1
  }

  for (const poste of postes) {
    const { x, y } = lampiaoDo(poste, deCima).chao
    const achatado = deCima ? 1 : 0.72
    const { c, t } = emVolta(x, y)
    clarao(t, x, y, RAIO, achatado, HALO)
    const perto = casas.filter((k) => Math.hypot(k.p.x - x, k.p.y - y) < RAIO + 80)
    /** No chão sem achatamento, contado a partir do poste. */
    const doPoste = (k: Casa): XY[] => k.cantos.map(([u, w]) => [k.p.x - x + u, (k.p.y - y) / sen + w])
    const naTela = ([u, w]: XY): XY => [x + u, y + w * sen]

    // As sombras no chão: o que fica atrás de cada lado que dá as costas para o poste.
    t.globalCompositeOperation = 'destination-out'
    t.filter = `blur(${3 * escala}px)`
    t.fillStyle = '#000'
    for (const k of perto) {
      const q = doPoste(k)
      for (let i = 0; i < 4; i++) {
        const [a, b] = [q[i]!, q[(i + 1) % 4]!]
        const longe = ([u, w]: XY): XY => [u * 5, w * 5]
        t.beginPath()
        for (const [n, v] of [a, b, longe(b), longe(a)].entries()) t[n ? 'lineTo' : 'moveTo'](...naTela(v))
        t.closePath()
        t.fill()
      }
    }
    t.filter = 'none'

    const banhos: HTMLCanvasElement[] = []
    /** Os banhos das construções em 3D: neles a luz chapada é fraca, para não lavar a textura. */
    const emImagem = new Set<HTMLCanvasElement>()
    // As fachadas viradas para o poste, de trás para a frente.
    if (!deCima)
      for (const p of emOrdem) {
        // Quem está na frente cobre também o banho das fachadas de trás, que é somado de novo no fim.
        for (const banho of banhos) apagar(banho.getContext('2d')!, p)
        if (p === poste || Math.hypot(p.x - x, p.y - y) > RAIO + 100 || (modelos && esperandoModelo(p, deCima))) continue
        apagar(t, p)
        const k = perto.find((k) => k.p === p)
        if (!k) continue
        const q = doPoste(k)
        const banho = emVolta(x, y)
        let acesas = 0
        const emTres = em3d(p) && imagemDo(p, deCima, 'dia')
        if (emTres) {
          // O poste atrás da construção não alcança o que a câmera vê.
          const fundo = Math.max(...q.map((v) => v[1])) - Math.min(...q.map((v) => v[1]))
          const meio: XY = [(q[0]![0] + q[2]![0]) / 2, (q[0]![1] + q[2]![1]) / 2]
          const tapada = perto.some((o) => o !== k && doPoste(o).some((v, n, l) => cruza([0, 0], meio, v, l[(n + 1) % 4]!)))
          if (meio[1] < fundo * 0.35 && !tapada) {
            clarao(banho.t, x, y - 20, RAIO, 1, BANHO)
            // Paredes e o que está no chão: do beiral para cima a luz do poste não chega.
            const beiral = p.y + (Math.max(...q.map((v) => v[1])) - meio[1]) * sen - k.altura * COS
            const t0 = banho.t.createLinearGradient(0, beiral - 10, 0, beiral + 8)
            t0.addColorStop(0, 'rgba(0,0,0,.12)')
            t0.addColorStop(1, '#000')
            banho.t.globalCompositeOperation = 'destination-in'
            banho.t.fillStyle = t0
            banho.t.fillRect(x - RAIO, y - RAIO, 2 * RAIO, 2 * RAIO)
            // Do lado contrário ao poste a luz some aos poucos.
            const meiaLargura = (Math.max(...q.map((v) => v[0])) - Math.min(...q.map((v) => v[0]))) / 2
            const lado = Math.max(-1, Math.min(1, -meio[0] / meiaLargura))
            if (lado) {
              const de = p.x + Math.sign(lado) * meiaLargura
              const ate = p.x - Math.sign(lado) * meiaLargura
              const v = banho.t.createLinearGradient(de, 0, ate, 0)
              v.addColorStop(0, '#000')
              v.addColorStop(1, `rgba(0,0,0,${1 - 0.85 * Math.abs(lado)})`)
              banho.t.globalCompositeOperation = 'destination-in'
              banho.t.fillStyle = v
              banho.t.fillRect(x - RAIO, y - RAIO, 2 * RAIO, 2 * RAIO)
            }
            acesas++
          }
        }
        for (let i = 0; !emTres && i < 4; i++) {
          const [a, b] = [q[i]!, q[(i + 1) % 4]!]
          const meio: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
          const centro: XY = [(q[0]![0] + q[2]![0]) / 2, (q[0]![1] + q[2]![1]) / 2]
          const fora: XY = [meio[0] - centro[0], meio[1] - centro[1]]
          // A câmera vê. Parede quase de lado não conta: viraria um risco de luz em cima do telhado.
          const virada = fora[1] > 0.35 * Math.hypot(...fora)
          const clara = -(meio[0] * fora[0] + meio[1] * fora[1]) > 0 // o poste vê
          if (!virada || !clara) continue
          const tapada = perto.some((o) => o !== k && doPoste(o).some((v, n, l) => cruza([0, 0], meio, v, l[(n + 1) % 4]!)))
          if (tapada) continue
          const alargar = ([u, w]: XY): XY => [meio[0] + (u - meio[0]) * SOBRA, meio[1] + (w - meio[1]) * SOBRA]
          const [pa2, pb] = [naTela(alargar(a)), naTela(alargar(b))]
          const alto = k.altura * COS
          banho.t.beginPath()
          banho.t.moveTo(...pa2)
          banho.t.lineTo(...pb)
          banho.t.lineTo(pb[0], pb[1] - alto)
          // A empena: as pontas curtas da planta sobem em bico.
          if (i % 2) banho.t.lineTo((pa2[0] + pb[0]) / 2, (pa2[1] + pb[1]) / 2 - alto * 1.35)
          banho.t.lineTo(pa2[0], pa2[1] - alto)
          banho.t.closePath()
          banho.t.save()
          banho.t.clip()
          clarao(banho.t, x, y - 20, RAIO, 1, BANHO)
          banho.t.restore()
          acesas++
        }
        if (!acesas) continue
        // Só pega no que é da construção: a silhueta dela recorta o banho.
        const r = recorte(p)
        banho.t.globalCompositeOperation = 'destination-in'
        banho.t.drawImage(r.img, r.x, r.y, r.lado, r.lado)
        t.save()
        t.setTransform(1, 0, 0, 1, 0, 0)
        t.globalCompositeOperation = 'source-over'
        t.filter = `blur(${2 * escala}px)`
        t.drawImage(banho.c, 0, 0)
        t.restore()
        banhos.push(banho.c)
        if (emTres) emImagem.add(banho.c)
      }

    // A luz toma a cor do que ilumina: multiplicada pelo desenho de dia, sem pintar onde não há luz.
    const forma = tela(lado, lado)
    forma.getContext('2d')!.drawImage(c, 0, 0)
    t.setTransform(1, 0, 0, 1, 0, 0)
    t.globalCompositeOperation = 'multiply'
    t.drawImage(dia, -Math.round((x - x0 - RAIO) * escala), -Math.round((y - y0 - RAIO) * escala))
    t.globalCompositeOperation = 'destination-in'
    t.drawImage(forma, 0, 0)
    somar(lz, c, x, y)
    // Um banho quente por cima, bem fraco, para a luz aparecer também no que é escuro. Nas imagens em 3D ele
    // cobria a madeira (os barris pareciam sacos acesos): ali sai quase todo e fica a luz com a textura.
    const chapada = tela(lado, lado)
    const ch = chapada.getContext('2d')!
    ch.drawImage(forma, 0, 0)
    ch.globalCompositeOperation = 'destination-out'
    for (const banho of emImagem) ch.drawImage(banho, 0, 0)
    somar(lz, chapada, x, y, 0.28)
    for (const banho of banhos) somar(lz, banho, x, y, emImagem.has(banho) ? 0.08 : 0.34)
  }
  if (postes.length) {
    lz.globalCompositeOperation = 'darken'
    lz.fillStyle = TETO
    lz.fillRect(0, 0, L, A)
    g.globalCompositeOperation = 'screen'
    g.drawImage(luz, 0, 0)
  }

  // As janelas e lampiões das construções em 3D: de trás para a frente, quem está na frente cobre.
  if (pecas.some(em3d)) {
    const luzes = tela(L, A)
    const t = luzes.getContext('2d')!
    t.setTransform(escala, 0, 0, escala, -x0 * escala, -y0 * escala)
    t.imageSmoothingQuality = 'high'
    for (const p of emOrdem) {
      apagar(t, p)
      const luz = em3d(p) && !p.apagado ? imagemDo(p, deCima, 'luz') : undefined
      if (!luz) continue
      const q = quadroDo(p)
      t.globalCompositeOperation = 'lighter'
      t.drawImage(nivelPara(luz, q.lado * escala), q.x, q.y, q.lado, q.lado)
    }
    g.globalCompositeOperation = 'lighter'
    g.drawImage(luzes, 0, 0)
  }

  // A chama de cada lampião, escondida atrás do que está na frente do poste.
  for (const poste of postes) {
    const { x, y } = lampiaoDo(poste, deCima).chama
    const { c, t } = emVolta(x, y)
    clarao(t, x, y, 16, 1, [
      [0, 'rgba(255,230,170,.9)'],
      [0.25, 'rgba(255,165,65,.5)'],
      [1, 'rgba(255,120,40,0)'],
    ])
    for (const p of emOrdem) if (p.y > poste.y) apagar(t, p)
    somar(g, c, x, y)
  }

  if (marca) {
    const c = tela(L, A)
    const t = c.getContext('2d')!
    t.setTransform(escala, 0, 0, escala, -x0 * escala, -y0 * escala)
    marca(t)
    for (const p of emOrdem) apagar(t, p)
    g.globalCompositeOperation = 'source-over'
    g.drawImage(c, 0, 0)
  }
  g.restore()
}
