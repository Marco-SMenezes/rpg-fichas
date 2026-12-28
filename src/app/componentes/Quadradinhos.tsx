import type { CSSProperties } from 'react'

/** Até este total (vida máxima mais temporários), um quadradinho por ponto; acima dele, cada um vale vários. */
const UM_POR_PONTO_ATE = 30
const PONTOS_NA_VIDA_ALTA = 5
/** Teto de quadradinhos: um número enorme digitado ou importado não pode travar a tela. */
const MAXIMO_DE_QUADRADINHOS = 200

/** Verde com a vida alta, amarelo abaixo da metade, vermelho abaixo de um quarto. */
function nivel(atual: number, maximo: number) {
  if (atual < maximo / 4) return ' quadradinhos--critico'
  return atual < maximo / 2 ? ' quadradinhos--baixo' : ''
}

/** Divide os pontos em quadradinhos de `valor` cada e diz quanto de cada um está cheio, de 0 a 1. */
function partes(pontos: number, cheios: number, valor: number) {
  return Array.from({ length: Math.ceil(pontos / valor) }, (_, i) => {
    const cabe = Math.min(valor, pontos - i * valor)
    return Math.max(0, Math.min(1, (cheios - i * valor) / cabe))
  })
}

/**
 * A vida em quadradinhos, com os pontos temporários em seguida. Até 30 pontos (vida máxima mais temporários) é um por
 * ponto (20 por linha); acima disso cada um vale 5 (14 por linha) e o último cheio esvazia aos poucos, de 1 em 1.
 */
export function Quadradinhos({ atual, maximo, temporario = 0 }: { atual: number; maximo: number; temporario?: number }) {
  const normais = Math.max(0, Math.floor(maximo))
  const extras = Math.max(0, Math.floor(temporario))
  const alta = normais + extras > UM_POR_PONTO_ATE
  const valor = alta ? Math.max(PONTOS_NA_VIDA_ALTA, Math.ceil((normais + extras) / MAXIMO_DE_QUADRADINHOS)) : 1
  const vida = partes(normais, atual, valor)
  const temp = partes(Math.ceil(extras / valor) * valor, extras, valor)
  const porLinha = alta ? 14 : 20
  return (
    <span
      className={`quadradinhos${alta ? ' quadradinhos--grupos' : ''}${nivel(atual, maximo)}`}
      style={{ '--colunas': Math.max(1, Math.min(vida.length + temp.length, porLinha)) } as CSSProperties}
      aria-hidden="true"
    >
      {[...vida, ...temp].map((parte, i) => (
        <i
          key={i}
          className={i >= vida.length ? 'temporario' : parte > 0 ? 'cheio' : undefined}
          style={parte > 0 && parte < 1 ? ({ '--parte': `${parte * 100}%` } as CSSProperties) : undefined}
        />
      ))}
    </span>
  )
}
