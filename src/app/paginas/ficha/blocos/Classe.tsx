import { useState } from 'react'
import { alternarFuria, usarRecurso } from '../../../../regras/dnd5e/motor/progressao'
import { Confirmar } from '../../../componentes/Confirmar'
import { Contador } from '../../../componentes/Contador'
import type { PropsBloco } from '../contexto'

/** Recursos de classe (com quanto sobra) e valores de classe. */
export function BlocoClasse({ p, f, atualizar }: PropsBloco) {
  /** Recurso cujo uso se quer devolver (pede confirmação), ou null. */
  const [devolver, setDevolver] = useState<string | null>(null)
  const linhas = [
    ...(f.ataquesPorAcao > 1 ? [{ nome: 'Ataques por ação', valor: String(f.ataquesPorAcao) }] : []),
    ...(f.margemCritico < 20 ? [{ nome: 'Crítico', valor: `${f.margemCritico}–20` }] : []),
    ...f.extras,
  ]
  if (f.recursos.length === 0 && linhas.length === 0) return <p className="suave">Nada a controlar neste nível.</p>
  return (
    <>
      <Confirmar
        aberto={devolver !== null}
        titulo="Devolver o uso?"
        acao="Devolver"
        aoConfirmar={() => atualizar(usarRecurso(p, devolver!, -1))}
        aoFechar={() => setDevolver(null)}
      />
      {f.recursos.length > 0 && (
        <ul className="recursos">
          {f.recursos.map((r) => {
            const restantes = r.maximo === null ? null : r.maximo - r.gastos
            return (
              <li key={r.id} className="recurso">
                <div className="recurso__texto">
                  <span className="recurso__nome">{r.nome}</span>
                  <span className="suave">
                    {r.detalhe} · volta no descanso {r.recarga}
                  </span>
                </div>
                {f.furia && /^furia(24)?$/.test(r.id) && (
                  <div className="segmentos" role="group" aria-label="Fúria">
                    <button type="button" aria-pressed={!p.estado.furia} onClick={() => atualizar(alternarFuria(p, false))}>
                      Fora
                    </button>
                    <button type="button" aria-pressed={!!p.estado.furia} onClick={() => atualizar(alternarFuria(p, true))}>
                      Em fúria
                    </button>
                  </div>
                )}
                {restantes === null ? (
                  <span className="recurso__ilimitado">ilimitado</span>
                ) : (
                  <div className="recurso__contador">
                    <Contador
                      rotulo={`${r.nome} restantes`}
                      valor={restantes}
                      min={0}
                      max={r.maximo!}
                      aoMudar={(v) => (v < restantes ? atualizar(usarRecurso(p, r.id, 1)) : setDevolver(r.id))}
                    />
                    <span className="suave numeros">de {r.maximo}</span>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {linhas.length > 0 && (
        <dl className="definicoes">
          {linhas.map((l) => (
            <div key={l.nome} className="definicoes__linha">
              <dt>{l.nome}</dt>
              <dd className="numeros">{l.valor}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}
