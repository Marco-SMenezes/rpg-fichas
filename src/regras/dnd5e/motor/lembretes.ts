/**
 * Lembretes curtos de reação: tira da descrição das habilidades a frase que começa com "Reação",
 * para a ficha lembrar na hora do combate o que dá para fazer fora do turno. Puro, para testar.
 */
export interface Lembrete {
  nome: string
  origem: string
  texto: string
}

const LIMITE = 130

/** A primeira frase que menciona "Reação" no começo, sem o "Reação:" da frente; ou null. */
export function fraseDeReacao(resumo: string): string | null {
  const frases = resumo.split(/(?<=[.!?])\s+/)
  const achada = frases.find((f) => /^Reação\b/.test(f))
  if (!achada) return null
  // Só tira o "Reação:" da frente; "Reação ao sofrer dano: …" e "Reação e 2 pontos: …" ficam inteiros para a frase fazer sentido.
  const limpa = achada.replace(/^Reação:\s*/, '').trim()
  if (!limpa) return null
  const comPonto = limpa.length > LIMITE ? `${limpa.slice(0, LIMITE - 1).trimEnd()}…` : limpa
  return comPonto.charAt(0).toUpperCase() + comPonto.slice(1)
}

export function lembretesDeReacao(habilidades: { nome: string; origem: string; resumo: string }[]): Lembrete[] {
  const vistos = new Set<string>()
  return habilidades.flatMap((h) => {
    const texto = fraseDeReacao(h.resumo)
    if (!texto || vistos.has(h.nome)) return []
    vistos.add(h.nome)
    return [{ nome: h.nome, origem: h.origem, texto }]
  })
}
