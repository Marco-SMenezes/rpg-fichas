import type { Personagem } from '../../../../regras/dnd5e/tipos'
import { progressoDeNivel, xpEfetivo, xpMinimoDoNivel } from '../../../../regras/dnd5e/motor/xp'

const numero = (n: number) => n.toLocaleString('pt-BR')

/** Quanto falta de XP para o próximo nível (nunca negativo; 0 no nível máximo). */
export function xpQueFalta(p: Personagem): number {
  const { atual, meta } = progressoDeNivel(p)
  return meta === null ? 0 : Math.max(meta - atual, 0)
}

/** Barra de progresso do nível. Marcação e estilo isolados aqui (estilos/barra-de-nivel.css). */
export function BarraDeNivel({ p }: { p: Personagem }) {
  const { nivel, atual, meta, fracao } = progressoDeNivel(p)
  const maximo = meta === null
  // O texto mostra os totais (como a Mesa); a barra e os atributos de acessibilidade medem dentro do nível.
  const total = xpEfetivo(p)
  const proximo = xpMinimoDoNivel(nivel + 1)
  return (
    <div className={`barra-nivel${maximo ? ' barra-nivel--maximo' : ''}`}>
      <span className="barra-nivel__selo numeros" aria-hidden="true">
        {nivel}
      </span>
      <div className="barra-nivel__corpo">
        <div
          className="barra-nivel__trilho"
          role="progressbar"
          aria-label={`Progresso para o nível ${maximo ? nivel : nivel + 1}`}
          aria-valuemin={0}
          aria-valuemax={maximo ? 1 : meta}
          aria-valuenow={maximo ? 1 : atual}
          aria-valuetext={maximo ? 'Nível máximo' : `${numero(total)} de ${numero(proximo)} XP`}
        >
          <span className="barra-nivel__preenchimento" style={{ inlineSize: `${Math.round(fracao * 100)}%` }} />
        </div>
        <p className="barra-nivel__texto numeros">{maximo ? 'Nível máximo' : `${numero(total)} / ${numero(proximo)} XP`}</p>
      </div>
    </div>
  )
}
