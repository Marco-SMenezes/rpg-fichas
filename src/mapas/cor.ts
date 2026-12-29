/** Conversão entre "#rrggbb" e tom (0 a 359), força e claridade (0 a 100). */
export type Hsl = [number, number, number]

/** A cor de destaque do tema, para o que é desenhado num canvas. */
export const destaque = (el: Element) => getComputedStyle(el).getPropertyValue('--acento').trim() || '#d0783f'

export function paraHex([h, s, l]: Hsl): `#${string}` {
  const [sf, lf] = [s / 100, l / 100]
  const a = sf * Math.min(lf, 1 - lf)
  const canal = (n: number) => {
    const k = (n + h / 30) % 12
    const v = lf - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${canal(0)}${canal(8)}${canal(4)}`
}

export function deHex(hex: string): Hsl {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]
  const [maior, menor] = [Math.max(r, g, b), Math.min(r, g, b)]
  const d = maior - menor
  const l = (maior + menor) / 2
  const h = !d ? 0 : maior === r ? ((g - b) / d + 6) % 6 : maior === g ? (b - r) / d + 2 : (r - g) / d + 4
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0
  return [Math.round(h * 60) % 360, Math.round(s * 100), Math.round(l * 100)]
}
