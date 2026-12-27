import { useState } from 'react'
import { buscarItem } from '../../../../regras/dnd5e/dados/equipamento'
import { maestriaDaArma } from '../../../../regras/dnd5e/maestrias'
import { RESERVAS_DE_FEITICARIA, alternarFuria, ehReserva, usarRecurso } from '../../../../regras/dnd5e/motor/progressao'
import { Confirmar } from '../../../componentes/Confirmar'
import { Contador } from '../../../componentes/Contador'
import type { PropsBloco } from '../contexto'
import { EntrarEmFuria } from './EntrarEmFuria'
import { FonteDeMagia, GastarDaReserva } from './Reservas'

/** Recursos de classe (com quanto sobra) e valores de classe. */
export function BlocoClasse({ p, f, atualizar }: PropsBloco) {
  /** Recurso cujo uso se quer devolver (pede confirmação), ou null. */
  const [devolver, setDevolver] = useState<string | null>(null)
  /** Reserva de pontos aberta para gastar uma quantidade, ou null. */
  const [reserva, setReserva] = useState<string | null>(null)
  const [fonte, setFonte] = useState(false)
  const [entrando, setEntrando] = useState(false)
  /** Escolhas que se fazem a cada Fúria (ex.: o animal que a guia). */
  const escolhasDaFuria = f.trocas.filter((t) => t.quando === 'furia')
  const linhas = [
    ...(f.ataquesPorAcao > 1 ? [{ nome: 'Ataques por ação', valor: String(f.ataquesPorAcao) }] : []),
    ...(f.margemCritico < 20 ? [{ nome: 'Crítico', valor: `${f.margemCritico}–20` }] : []),
    ...f.extras,
  ]
  // Armas escolhidas para a Maestria em Arma (2024): o número sozinho não diz quais são.
  const armasComMaestria = [
    ...new Set([
      ...Object.entries(p.escolhasDeClasse ?? {}).flatMap(([chave, arma]) => (chave.startsWith('maestria') ? [arma] : [])),
      ...(p.maestriasEscolhidas ?? []),
    ]),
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
      <EntrarEmFuria p={p} atualizar={atualizar} trocas={escolhasDaFuria} aberto={entrando} aoFechar={() => setEntrando(false)} />
      <GastarDaReserva p={p} atualizar={atualizar} id={reserva} aoFechar={() => setReserva(null)} />
      <FonteDeMagia p={p} f={f} atualizar={atualizar} aberto={fonte} aoFechar={() => setFonte(false)} />
      {f.recursos.length > 0 && (
        <ul className="recursos">
          {f.recursos.map((r) => {
            const restantes = r.maximo === null ? null : r.maximo - r.gastos
            return (
              <li key={r.id} className="recurso">
                <div className="recurso__texto">
                  <span className="recurso__nome">{r.nome}</span>
                  <span className="suave">
                    {r.naoRecarrega || r.aposDescansoLongo !== undefined ? r.detalhe : `${r.detalhe} · volta no descanso ${r.recarga}`}
                  </span>
                </div>
                {f.furia && /^furia(24)?$/.test(r.id) && (
                  <div className="segmentos" role="group" aria-label="Fúria">
                    <button type="button" aria-pressed={!p.estado.furia} onClick={() => atualizar(alternarFuria(p, false))}>
                      Fora
                    </button>
                    <button
                      type="button"
                      aria-pressed={!!p.estado.furia}
                      onClick={() => {
                        if (p.estado.furia) return
                        if (escolhasDaFuria.length) setEntrando(true)
                        else atualizar(alternarFuria(p, true))
                      }}
                    >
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
                    {ehReserva(r.id) && (
                      <button type="button" className="botao botao--fantasma" onClick={() => setReserva(r.id)}>
                        Gastar…
                      </button>
                    )}
                    {RESERVAS_DE_FEITICARIA.includes(r.id) && (
                      <button type="button" className="botao botao--fantasma" onClick={() => setFonte(true)}>
                        Espaços
                      </button>
                    )}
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
              <dd className="numeros">
                {/^maestria em armas?$/i.test(l.nome) && armasComMaestria.length > 0
                  ? armasComMaestria.map((arma) => {
                      const maestria = maestriaDaArma(arma)
                      return (
                        <span key={arma} className="definicoes__item">
                          <strong>{buscarItem(arma)?.nome ?? arma}</strong>
                          {maestria && (
                            <>
                              : {maestria.nome}. <span className="suave">{maestria.resumo}</span>
                            </>
                          )}
                        </span>
                      )
                    })
                  : l.valor}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}
