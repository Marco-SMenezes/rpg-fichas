/**
 * A cor escolhida numa construção em 3D. A máscara (`masc`) diz onde pintar: vermelho no telhado, verde na parede.
 * Cada ponto vira a cor escolhida, tão mais clara ou escura quanto era em relação à média da sua parte: as sombras,
 * as juntas e a textura do render continuam ali, e o branco e o carvão funcionam igual.
 */
type Rgb = readonly [number, number, number]

const rgbDe = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const claridade = (d: Uint8ClampedArray, i: number) => 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!
/** Perto do branco a claridade se comprime em vez de estourar, para a textura não sumir. */
const JOELHO = 220
const conter = (v: number) => (v <= JOELHO ? v : 255 - (255 - JOELHO) * Math.exp((JOELHO - v) / (255 - JOELHO)))

/** Pinta `dia` no lugar. Os dois são os bytes RGBA de imagens do mesmo tamanho. */
export function tingir(dia: Uint8ClampedArray, masc: Uint8ClampedArray, telhado?: string, parede?: string) {
  const partes = [telhado, parede].flatMap((hex, canal) => (hex ? [{ canal, cor: rgbDe(hex), media: 0 }] : []))
  for (const parte of partes) {
    let soma = 0
    let quantos = 0
    for (let i = 0; i < dia.length; i += 4)
      if (masc[i + parte.canal]! >= 128 && dia[i + 3]!) {
        soma += claridade(dia, i)
        quantos++
      }
    parte.media = quantos ? soma / quantos : 0
  }
  for (let i = 0; i < dia.length; i += 4) {
    if (!masc[i] && !masc[i + 1]) continue
    const y = claridade(dia, i)
    const antes = [dia[i]!, dia[i + 1]!, dia[i + 2]!]
    const novo = [...antes]
    for (const { canal, cor, media } of partes) {
      const peso = masc[i + canal]! / 255
      if (!peso || !media) continue
      for (let k = 0; k < 3; k++) novo[k]! += peso * (conter((cor[k]! * y) / media) - antes[k]!)
    }
    for (let k = 0; k < 3; k++) dia[i + k] = novo[k]!
  }
}
