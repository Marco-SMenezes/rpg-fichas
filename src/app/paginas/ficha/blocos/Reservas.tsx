import { useState } from 'react'
import {
  CUSTO_DO_ESPACO,
  RESERVAS_DE_CURA,
  converterEspacoEmPontos,
  criarEspacoComPontos,
  curarComReserva,
  gastarDaReserva,
  restanteDaReserva,
} from '../../../../regras/dnd5e/motor/progressao'
import { Dialogo } from '../../../componentes/Dialogo'
import type { PropsBloco } from '../contexto'

/** Gasta uma quantidade da reserva de Cura pelas Mãos (ou Mãos Consagradas), com atalhos para curar a si e remover doença ou veneno. */
export function GastarDaReserva({ p, atualizar, id, aoFechar }: Pick<PropsBloco, 'p' | 'atualizar'> & { id: string | null; aoFechar: () => void }) {
  const [quantidade, setQuantidade] = useState(5)
  const restante = id ? (restanteDaReserva(p, id) ?? 0) : 0
  const q = Math.min(Math.max(1, Math.trunc(quantidade) || 1), Math.max(1, restante))
  const cura = id !== null && RESERVAS_DE_CURA.includes(id)
  const fechar = (novo: typeof p | null) => {
    if (novo) atualizar(novo)
    aoFechar()
  }
  return (
    <Dialogo aberto={id !== null} titulo="Gastar da reserva" aoFechar={aoFechar}>
      {id && (
        <>
          <p className="numeros">
            Sobram <strong>{restante}</strong> pontos.
          </p>
          <label className="campo">
            <span className="rotulo">Quantos pontos</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={restante}
              value={quantidade}
              onChange={(e) => setQuantidade(Number(e.target.value))}
            />
          </label>
          <div className="acoes acoes--duas">
            <button type="button" className="botao botao--primario" disabled={restante < 1} onClick={() => fechar(gastarDaReserva(p, id, q))}>
              Gastar {q}
            </button>
            {cura && (
              <button type="button" className="botao" disabled={restante < 1} onClick={() => fechar(curarComReserva(p, id, q))}>
                Gastar {q} e curar a mim
              </button>
            )}
          </div>
          {cura && (
            <button type="button" className="botao botao--fantasma" disabled={restante < 5} onClick={() => fechar(gastarDaReserva(p, id, 5))}>
              Remover uma doença ou um veneno (5 pontos)
            </button>
          )}
        </>
      )}
    </Dialogo>
  )
}

/** Fonte de Magia: troca pontos de feitiçaria por espaço de magia e espaço por pontos. */
export function FonteDeMagia({
  p,
  f,
  atualizar,
  aberto,
  aoFechar,
}: Pick<PropsBloco, 'p' | 'f' | 'atualizar'> & { aberto: boolean; aoFechar: () => void }) {
  const espacos = f.conjuracao?.espacos ?? []
  return (
    <Dialogo aberto={aberto} titulo="Fonte de Magia" aoFechar={aoFechar}>
      <ul className="espacos">
        {espacos.map((total, i) => {
          const nivel = i + 1
          if (total === 0) return null
          const gastos = p.estado.espacosGastos[i] ?? 0
          const criar = criarEspacoComPontos(p, nivel)
          const converter = converterEspacoEmPontos(p, nivel)
          return (
            <li key={nivel}>
              <span className="rotulo">{nivel}º nível</span>
              <span className="numeros suave">
                {total - gastos} de {total} {total - gastos === 1 ? 'livre' : 'livres'}
              </span>
              {CUSTO_DO_ESPACO[nivel] !== undefined && (
                <button
                  type="button"
                  className="botao"
                  disabled={!criar}
                  title={gastos < 1 ? 'Só devolve um espaço que você já gastou' : undefined}
                  onClick={() => criar && atualizar(criar)}
                >
                  Criar (−{CUSTO_DO_ESPACO[nivel]} pontos)
                </button>
              )}
              <button type="button" className="botao" disabled={!converter} onClick={() => converter && atualizar(converter)}>
                Converter (+{nivel} pontos)
              </button>
            </li>
          )
        })}
      </ul>
    </Dialogo>
  )
}
