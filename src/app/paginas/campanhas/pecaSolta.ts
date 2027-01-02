/** Uma peça sozinha num fundo transparente, na luz da hora e com o contorno: a prévia e a peça que o dedo leva. */
import { anguloDa, porteDaPeca, type Cidade, type Peca } from '../../../mapas/cidade'
import { desenharPeca } from '../../../mapas/casas'
import { brilho, calcamento, marcarPeca, pracasRealistas } from '../../../mapas/desenhoCidade'
import { ensolarar, escurecer, telhaEscura, texturasProntas } from '../../../mapas/escuro'
import { anoitecerSolta } from '../../../mapas/noiteDaCidade'
import { imagemDo, nivelPara, paredesDe, quadroDo, temModelo } from '../../../mapas/predios3d'

/** O que muda o desenho da prévia. A posição fica de fora: mover o mouse não redesenha. */
export function chaveDaPrevia(cidade: Cidade, p: Peca, deNoite: boolean) {
  const prontas = temModelo(p) ? (['dia', 'sombra', 'luz'] as const).map((passe) => !!imagemDo(p, !!cidade.deCima, passe)) : []
  return [p.tipo, p.giro, cidade.visao, !!cidade.deCima, deNoite, texturasProntas(), ...prontas].join(' ')
}

export function desenharSolta(
  g: CanvasRenderingContext2D,
  cidade: Cidade,
  de: Peca,
  /** Pixels da tela por unidade do mapa. */
  escala: number,
  /** Põe o pincel nas coordenadas do mapa. */
  noMapa: () => void,
  { deNoite, sombreada = false, forcaDoAnel = 1 }: { deNoite?: boolean; sombreada?: boolean; forcaDoAnel?: number },
) {
  const tela = g.canvas as HTMLCanvasElement
  const nova = () => {
    const c = document.createElement('canvas')
    ;[c.width, c.height] = [tela.width, tela.height]
    return c
  }
  const escuro = cidade.visao === 'escuro'
  const pronta = !sombreada && escuro && temModelo(de) ? imagemDo(de, !!cidade.deCima, 'dia') : undefined
  g.lineCap = g.lineJoin = 'round'
  noMapa()
  if (pronta) {
    const q = quadroDo(de)
    const sombra = !deNoite && imagemDo(de, !!cidade.deCima, 'sombra')
    if (sombra) g.drawImage(sombra, q.x, q.y, q.lado, q.lado)
    g.drawImage(nivelPara(pronta, q.lado * escala), q.x, q.y, q.lado, q.lado)
    if (de.tipo === 'poste' && !de.apagado && !deNoite) brilho(g, de, !!cidade.deCima)
  } else if (de.tipo === 'praca') {
    // A praça entra já com o calçamento: uma mancha lisa por cima do mapa parecia uma bola cinza.
    if (escuro && texturasProntas()) pracasRealistas(g, [de], !deNoite)
    else calcamento(g, [], [], [de], cidade.visao === 'mao')
  } else {
    const porte = porteDaPeca(de.tipo)
    const telhas = escuro && texturasProntas() ? telhaEscura : undefined
    g.save()
    g.translate(de.x, de.y)
    g.scale(porte, porte)
    desenharPeca(g, de, anguloDa(cidade), 0, 0, escala, telhas)
    g.restore()
    if (telhas) escurecer(g, new DOMMatrix(), !deNoite)
  }
  // O sol do Realista vale também para a peça solta, só nela: o resto da tela é transparente.
  if (escuro && !deNoite) {
    const forma = nova()
    forma.getContext('2d')!.drawImage(tela, 0, 0)
    ensolarar(g)
    g.save()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalCompositeOperation = 'destination-in'
    g.drawImage(forma, 0, 0)
    g.restore()
  }
  if (deNoite) {
    anoitecerSolta(g)
    // A cor escolhida das paredes volta por cima do luar, como no mapa.
    const cor = pronta ? paredesDe(de, !!cidade.deCima) : undefined
    if (cor) {
      const q = quadroDo(de)
      noMapa()
      g.globalAlpha = 0.85
      g.drawImage(cor, q.x, q.y, q.lado, q.lado)
      g.globalAlpha = 1
    }
    const luz = pronta && !de.apagado ? imagemDo(de, !!cidade.deCima, 'luz') : undefined
    if (luz) {
      // A imagem das luzes tem fundo preto: só vale dentro da silhueta da construção.
      const q = quadroDo(de)
      const so = nova()
      const s = so.getContext('2d')!
      noMapa()
      s.setTransform(g.getTransform())
      s.drawImage(luz, q.x, q.y, q.lado, q.lado)
      s.globalCompositeOperation = 'destination-in'
      s.drawImage(pronta!, q.x, q.y, q.lado, q.lado)
      g.save()
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.globalCompositeOperation = 'lighter'
      g.drawImage(so, 0, 0)
      g.restore()
      if (de.tipo === 'poste') brilho(g, de, !!cidade.deCima)
    }
  }
  // Por baixo do que já está desenhado, como no mapa.
  const marca = nova()
  const m = marca.getContext('2d')!
  noMapa()
  m.setTransform(g.getTransform())
  marcarPeca(m, de, tela, !!cidade.deCima || sombreada, forcaDoAnel)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalCompositeOperation = 'destination-over'
  g.drawImage(marca, 0, 0)
  g.restore()
}
