/** Desenha o mapa de cidade: chão, rio, ruas e, de cima para baixo, muralha e construções. */
import { assentar, camadaDe, corDoChao, enterrar, granular, patio } from './assentar'
import { desenharPeca, pincel } from './casas'
import {
  ALTURA_DA_CIDADE,
  CONSTRUCOES,
  LARGURA_DA_CIDADE,
  porteDaPeca,
  QUADRADO,
  raioDaPeca,
  type Cidade,
  type Peca,
  type VisaoDaCidade,
} from './cidade'
import { fbm, mistura, papel, porPixel, suave, texto } from './desenhoRegiao'
import { distanciaAoTraco, type Ponto } from './regiao'

/** Pixels do canvas por unidade do desenho. */
export const ESCALA_DA_CIDADE = 1.6

type Ctx = CanvasRenderingContext2D
type XY = [number, number]

const chaos = new Map<VisaoDaCidade, HTMLCanvasElement>()
function chao(visao: VisaoDaCidade) {
  let tela = chaos.get(visao)
  if (tela) return tela
  tela = porPixel(0.6, (X, Y) => {
    if (visao === 'mao') return papel(X, Y, [224, 206, 164])
    let c = mistura([100, 120, 66], [142, 146, 84], (fbm(X / 110 + 3, Y / 110 + 7) - 0.3) * 2.4)
    c = mistura(c, [156, 138, 92], (fbm(X / 240 + 20, Y / 240) - 0.52) * 3)
    const grao = (fbm(X / 5, Y / 5, 2) - 0.37) * 34
    return [c[0]! + grao, c[1]! + grao, c[2]! + grao * 0.7]
  })
  chaos.set(visao, tela)
  return tela
}

const curva = (l: Ponto[]) => suave(l.map((p) => [p.x, p.y] as XY))
function caminho(g: Ctx, p: XY[]) {
  g.beginPath()
  p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]))
}
function riscar(g: Ctx, p: XY[], cor: string, largura: number) {
  caminho(g, p)
  g.strokeStyle = cor
  g.lineWidth = largura
  g.stroke()
}

/** O quadriculado é ferramenta de quem constrói: só o editor pede. */
export function desenharCidade(canvas: HTMLCanvasElement, c: Cidade, marcada?: Peca | null, comGrade = false) {
  canvas.width = LARGURA_DA_CIDADE * ESCALA_DA_CIDADE
  canvas.height = ALTURA_DA_CIDADE * ESCALA_DA_CIDADE
  const g = canvas.getContext('2d')
  if (!g) return
  const mao = c.visao === 'mao'
  g.setTransform(ESCALA_DA_CIDADE, 0, 0, ESCALA_DA_CIDADE, 0, 0)
  g.imageSmoothingQuality = 'high'
  g.drawImage(chao(c.visao), 0, 0, LARGURA_DA_CIDADE, ALTURA_DA_CIDADE)
  g.lineCap = g.lineJoin = 'round'
  // Capim solto no chão.
  for (let i = 0; i < 900; i++) {
    const x = (i * 379.7) % LARGURA_DA_CIDADE
    const y = (i * 911.3) % ALTURA_DA_CIDADE
    riscar(
      g,
      [
        [x - 3, y - 4],
        [x, y],
        [x + 1, y - 6],
      ],
      mao ? 'rgba(90,70,36,.45)' : 'rgba(52,80,28,.55)',
      1,
    )
  }

  const ruas = c.ruas.map(curva)
  const rios = c.rios.map(curva)
  for (const l of rios) {
    riscar(g, l, mao ? '#3b2a1a' : '#a99a6a', 84)
    riscar(g, l, mao ? '#a9bcae' : '#46798a', mao ? 80 : 70)
    for (let i = 2; i < l.length - 2; i += 2) {
      const [x, y] = l[i]!
      const dy = ((i * 37) % 44) - 22
      g.strokeStyle = mao ? 'rgba(59,42,26,.5)' : 'rgba(220,240,235,.35)'
      g.lineWidth = 1.4
      g.beginPath()
      g.moveTo(x - 9, y + dy)
      g.quadraticCurveTo(x, y + dy - 5, x + 9, y + dy)
      g.stroke()
    }
  }
  for (const l of ruas) riscar(g, l, mao ? 'rgba(59,42,26,.55)' : 'rgba(70,52,30,.45)', 40)
  for (const l of ruas) riscar(g, l, mao ? '#d4bd8c' : '#bfa67a', 35)
  ruas.forEach((l, n) => {
    for (let i = 0; i < l.length; i++)
      for (let k = 0; k < 4; k++) {
        const s = (i * 53 + k * 97 + n * 31) % 101
        g.fillStyle = s % 2 ? 'rgba(240,224,184,.6)' : 'rgba(96,76,48,.3)'
        g.beginPath()
        g.ellipse(l[i]![0] + ((s * 7) % 29) - 14, l[i]![1] + ((s * 13) % 29) - 14, 3.2, 2.2, s, 0, 7)
        g.fill()
      }
  })

  const obra = pincel(g, c.visao, 99)
  // Onde a rua passa sobre o rio, uma ponte.
  for (const rua of ruas) {
    let entrou: XY | null = null
    for (const p of rua) {
      const naAgua = c.rios.some((r) => distanciaAoTraco({ x: p[0], y: p[1] }, r) < 46)
      if (naAgua && !entrou) entrou = p
      else if (!naAgua && entrou) {
        obra.tabuado(entrou[0], entrou[1], p[0], p[1], 36)
        entrou = null
      }
    }
  }

  for (const p of c.pecas) if (p.tipo === 'praca') desenharPeca(g, p, c.visao, p.x, p.y, ESCALA_DA_CIDADE)

  // No chão, por baixo do que fica em pé.
  if (comGrade) {
    const linhas = (cor: string, largura: number, desvio: number) => {
      g.beginPath()
      for (let x = QUADRADO; x < LARGURA_DA_CIDADE; x += QUADRADO) {
        g.moveTo(x + desvio, 0)
        g.lineTo(x + desvio, ALTURA_DA_CIDADE)
      }
      for (let y = QUADRADO; y < ALTURA_DA_CIDADE; y += QUADRADO) {
        g.moveTo(0, y + desvio)
        g.lineTo(LARGURA_DA_CIDADE, y + desvio)
      }
      g.strokeStyle = cor
      g.lineWidth = largura
      g.stroke()
    }
    // Um risco claro ao lado do escuro, para aparecer na grama, na água e no papel.
    linhas('rgba(255,248,224,.28)', 1.2, 1.4)
    linhas('rgba(30,24,12,.42)', 1.4, 0)
  }

  // Fora do desenho à mão, o que fica em pé se assenta no chão: pátio embaixo e a cor dele por cima.
  const base = chao(c.visao)
  const cor = mao ? null : corDoChao(base, LARGURA_DA_CIDADE)
  const camada = cor ? camadaDe(g) : g
  const emPe = pincel(camada, c.visao, 99)
  if (cor)
    for (const p of c.pecas) {
      if (p.tipo === 'praca' || p.tipo === 'horta') continue
      const raio = raioDaPeca(p) * (p.tipo === 'arvore' ? 0.8 : 1.05)
      patio(g, cor, p.x, p.y + raio * 0.3, raio, raio * 0.62)
    }

  // A marca da escolhida vai no chão, antes de tudo o que fica em pé: a casa passa por cima dela.
  if (marcada) {
    const r = Math.max(26, raioDaPeca(marcada)) * 1.3 + 6
    g.strokeStyle = '#d0783f'
    g.lineWidth = 5
    g.beginPath()
    g.ellipse(marcada.x, marcada.y + r * 0.2, r, r * 0.6, 0, 0, 7)
    g.stroke()
  }

  // O que fica em pé, de trás para a frente.
  const fila: [number, () => void][] = c.pecas
    .filter((p) => p.tipo !== 'praca')
    .map((p) => [
      p.y,
      () => {
        const porte = porteDaPeca(p.tipo)
        camada.save()
        camada.translate(p.x, p.y)
        camada.scale(porte, porte)
        desenharPeca(camada, p, c.visao, 0, 0, ESCALA_DA_CIDADE)
        camada.restore()
        if (cor && (p.tipo === 'arvore' || p.tipo === 'poco' || p.tipo === 'banca'))
          enterrar(camada, cor, p.x, p.y + raioDaPeca(p) * 0.35, raioDaPeca(p) * 0.8, 9)
      },
    ])
  const telhaDaTorre = mao ? '#8d8a7c' : '#66707c'
  for (const l of c.muralhas) {
    for (let i = 0; i < l.length - 1; i++) {
      const a = l[i]!
      const b = l[i + 1]!
      fila.push([(a.y + b.y) / 2, () => emPe.muro(a.x, a.y, b.x, b.y, 30)])
    }
    // Torres nas pontas (os portões) e a cada tantos panos.
    l.forEach((p, i) => {
      if (i === 0 || i === l.length - 1 || i % 5 === 0)
        fila.push([
          p.y + 1,
          () => {
            emPe.torre(p.x, p.y, 17, 48, telhaDaTorre, 8)
            if (cor) enterrar(camada, cor, p.x, p.y + 9, 20, 14)
          },
        ])
    })
  }
  fila.sort((a, b) => a[0] - b[0]).forEach(([, desenhar]) => desenhar())
  if (cor) {
    assentar(g, camada, base, 0.2)
    granular(g, 0.14)
  }

  // Nome que cairia em cima de outro desce uma linha.
  const escritos: XY[] = []
  for (const p of [...c.pecas].sort((a, b) => a.y - b.y)) {
    if (!p.nome || !CONSTRUCOES.includes(p.tipo)) continue
    let y = p.y + raioDaPeca(p) * 0.75 + 20
    while (escritos.some(([ox, oy]) => Math.abs(ox - p.x) < 170 && Math.abs(oy - y) < 24)) y += 24
    y = Math.min(ALTURA_DA_CIDADE - 8, y)
    escritos.push([p.x, y])
    texto(g, p.nome, p.x, y, 22, mao ? {} : { cor: '#f6f0de', halo: 'rgba(14,16,12,.85)', largura: 6 })
  }
}
