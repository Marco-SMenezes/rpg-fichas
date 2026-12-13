/**
 * Recorte de imagem: a conta de qual pedaço da foto aparece na moldura, dado o formato (proporção), o zoom e o ponto
 * central. Puro, para testar; a tela de recorte só desenha o que sai daqui.
 */

export interface Regiao {
  x: number
  y: number
  w: number
  h: number
}

export const ZOOM_MAXIMO = 4

/** Formatos que a pessoa escolhe (largura / altura). */
export const FORMATOS = [
  { id: 'quadrado', nome: 'Quadrado', proporcao: 1 },
  { id: 'retrato', nome: 'Capa (em pé)', proporcao: 3 / 4 },
  { id: 'paisagem', nome: 'Largo', proporcao: 4 / 3 },
] as const

/**
 * A região da imagem original que aparece na moldura. Com zoom 1 é o maior retângulo desse formato que cabe na imagem;
 * mais zoom, menor. O centro é puxado para dentro para a região nunca sair da imagem.
 */
export function regiaoDoRecorte(largura: number, altura: number, proporcao: number, zoom: number, cx: number, cy: number): Regiao {
  if (largura <= 0 || altura <= 0 || proporcao <= 0) return { x: 0, y: 0, w: 0, h: 0 }
  const z = Math.min(ZOOM_MAXIMO, Math.max(1, zoom))
  const wBase = Math.min(largura, altura * proporcao)
  const hBase = wBase / proporcao
  const w = wBase / z
  const h = hBase / z
  const x = Math.min(largura - w, Math.max(0, cx - w / 2))
  const y = Math.min(altura - h, Math.max(0, cy - h / 2))
  return { x, y, w, h }
}

/** Centro da região (para guardar depois de arrastar ou dar zoom). */
export const centroDaRegiao = (r: Regiao) => ({ cx: r.x + r.w / 2, cy: r.y + r.h / 2 })
