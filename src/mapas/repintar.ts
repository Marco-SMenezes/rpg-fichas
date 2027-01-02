/**
 * Quando só uma ou duas construções mudaram (soltar uma que se arrastou), não é preciso refazer o mapa inteiro:
 * cada lugar que mudou é desenhado à parte e colado por cima do que já está na tela.
 */
import { alcanceDaPeca } from './casas'
import { alturaDa, CONSTRUCOES, larguraDa, raioDaPeca, type Chao, type Cidade, type Peca } from './cidade'
import { desenharCidade, escalaDa, lembrarDesenho, nomesDa } from './desenhoCidade'
import { texturasProntas } from './escuro'
import { RAIO_DA_LUZ } from './noiteDaCidade'
import { carregarModelos, quadroDo, temModelo } from './predios3d'

export interface Desenho {
  cidade: Cidade
  marcada: Peca | null
  comGrade: boolean
  /** As casas sem teto, desenhadas pela tela por cima. Muda quando `interiores` muda. */
  semDesenho?: (p: Peca) => boolean
  interiores?: unknown
  deNoite: boolean
}

/** Em volta de cada pedaço, o que se desenha a mais para a sombra e a luz de fora chegarem certas. */
const FOLGA = 40
/** Acima desta parte do mapa, desenhar tudo de uma vez sai mais em conta. */
const DEMAIS = 0.6

const juntam = (a: Chao, b: Chao) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
const volta = (x: number, y: number, r: number): Chao => ({ x0: x - r, x1: x + r, y0: y - r, y1: y + r })

/** Junta os pedaços que se encostam. */
function unir(pedacos: Chao[]) {
  const soltos: Chao[] = []
  for (let novo of pedacos) {
    for (let i = soltos.findIndex((s) => juntam(s, novo)); i >= 0; i = soltos.findIndex((s) => juntam(s, novo))) {
      const [s] = soltos.splice(i, 1)
      novo = { x0: Math.min(s!.x0, novo.x0), x1: Math.max(s!.x1, novo.x1), y0: Math.min(s!.y0, novo.y0), y1: Math.max(s!.y1, novo.y1) }
    }
    soltos.push(novo)
  }
  return soltos
}

/** Se entre os dois só mudaram peças (e não rua, visual, tamanho, quadriculado ou hora), quais saíram e quais entraram. */
export function pecasTrocadas(antes: Desenho, depois: Desenho): { sairam: Peca[]; entraram: Peca[] } | null {
  const [a, d] = [antes.cidade, depois.cidade]
  const chaves = new Set([...Object.keys(a), ...Object.keys(d)]) as Set<keyof Cidade>
  // Rua, rio, muralha, visual e tamanho mudam o mapa todo. Nome de jogadores e companhia não aparecem no desenho.
  for (const k of chaves) if (k !== 'pecas' && k !== 'jogadores' && k !== 'mapaTodo' && a[k] !== d[k]) return null
  if (antes.comGrade !== depois.comGrade || antes.deNoite !== depois.deNoite || antes.interiores !== depois.interiores) return null
  const [eram, sao] = [new Set(a.pecas), new Set(d.pecas)]
  return { sairam: a.pecas.filter((p) => !sao.has(p)), entraram: d.pecas.filter((p) => !eram.has(p)) }
}

/** Os lugares do mapa que ficaram diferentes, ou nada quando é preciso desenhar tudo. */
export function oQueMudou(g: CanvasRenderingContext2D, antes: Desenho, depois: Desenho): Chao[] | null {
  const troca = pecasTrocadas(antes, depois)
  if (!troca) return null
  const [a, d] = [antes.cidade, depois.cidade]
  const mexidas = [...troca.sairam, ...troca.entraram]
  if (mexidas.length > 2) return null
  // A praça é chão e muda por onde passam as pontes e o calçamento.
  if (mexidas.some((p) => p.tipo === 'praca')) return null

  const marcas = antes.marcada === depois.marcada ? [] : [antes.marcada, depois.marcada].filter((p): p is Peca => !!p)
  const pedacos = [...mexidas, ...marcas].map((p) => {
    const anel = Math.max(26, raioDaPeca(p)) * 1.9 + 24
    return volta(p.x, p.y, Math.max(alcanceDaPeca(p), temModelo(p) ? quadroDo(p).lado / 2 : 0, anel) + 30)
  })
  // De noite, a construção que mudou de lugar muda a luz e a sombra dos postes perto dela.
  if (depois.deNoite)
    for (const poste of [...a.pecas, ...d.pecas]) {
      if (poste.tipo !== 'poste' || poste.apagado) continue
      const muda = mexidas.some((p) => p === poste || (CONSTRUCOES.includes(p.tipo) && Math.hypot(p.x - poste.x, p.y - poste.y) < RAIO_DA_LUZ + 100))
      if (muda) pedacos.push(volta(poste.x, poste.y, RAIO_DA_LUZ + 30))
    }
  // Um nome pode ter trocado de canto por causa da vizinha.
  const [nomesDeAntes, nomesDeAgora] = [nomesDa(g, a, false, undefined, antes.marcada), nomesDa(g, d, false, undefined, depois.marcada)]
  const chaveDo = (n: { nome: string; x: number; y: number }) => `${n.nome} ${n.x} ${n.y}`
  const [eramNomes, saoNomes] = [new Set(nomesDeAntes.map(chaveDo)), new Set(nomesDeAgora.map(chaveDo))]
  for (const n of [...nomesDeAntes.filter((n) => !saoNomes.has(chaveDo(n))), ...nomesDeAgora.filter((n) => !eramNomes.has(chaveDo(n)))])
    pedacos.push({ x0: n.caixa.x0 - 10, x1: n.caixa.x1 + 10, y0: n.caixa.y0 - 10, y1: n.caixa.y1 + 10 })

  const juntos = unir(pedacos)
  const area = juntos.reduce((s, p) => s + (p.x1 - p.x0) * (p.y1 - p.y0), 0)
  return area > DEMAIS * larguraDa(d) * alturaDa(d) ? null : juntos
}

/** Atualiza na tela só o que mudou de `antes` para `depois`. Devolve falso quando não dá, e nada é tocado. */
export function repintarCidade(tela: HTMLCanvasElement, antes: Desenho, depois: Desenho): boolean {
  const c = depois.cidade
  const g = tela.getContext('2d')
  const [largura, escala] = [larguraDa(c), escalaDa(c)]
  if (!g || tela.width !== Math.round(largura * escala)) return false
  // Faltando textura ou imagem em 3D, o desenho inteiro sabe esperar por elas.
  if (c.visao === 'escuro' && (!texturasProntas() || carregarModelos(c))) return false
  g.save()
  const pedacos = oQueMudou(g, antes, depois)
  g.restore()
  if (!pedacos) return false

  const parte = document.createElement('canvas')
  // Dentro da página (escondida), para a cor do tema valer no contorno da escolhida.
  parte.hidden = true
  const naPagina = tela.parentElement
  naPagina?.append(parte)
  // Em pixels inteiros do mapa, para não ficar emenda.
  const pixel = (v: number, teto: number) => Math.max(0, Math.min(teto, Math.round(v * escala)))
  for (const p of pedacos) {
    const [px, py] = [pixel(p.x0, tela.width), pixel(p.y0, tela.height)]
    const [pl, pa] = [pixel(p.x1, tela.width) - px, pixel(p.y1, tela.height) - py]
    if (pl <= 0 || pa <= 0) continue
    // A janela começa e termina de 4 em 4 pixels: a sombra longa é somada a um quarto do tamanho.
    const folga = Math.round(FOLGA * escala)
    const de4 = (v: number) => Math.floor(v / 4) * 4
    const [x, y] = [de4(Math.max(0, px - folga)), de4(Math.max(0, py - folga))]
    const janela = {
      x: x / escala,
      y: y / escala,
      largura: Math.min(tela.width - x, de4(px + pl + folga - x + 3)) / escala,
      altura: Math.min(tela.height - y, de4(py + pa + folga - y + 3)) / escala,
      escala,
    }
    desenharCidade(parte, c, depois.marcada, depois.comGrade, depois.semDesenho, false, depois.deNoite, janela)
    g.save()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
    g.drawImage(parte, px - x, py - y, pl, pa, px, py, pl, pa)
    g.restore()
  }
  if (naPagina) parte.remove()
  lembrarDesenho(tela, () => desenharCidade(tela, c, depois.marcada, depois.comGrade, depois.semDesenho, false, depois.deNoite))
  return true
}
