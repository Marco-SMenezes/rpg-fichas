import { useEffect, useMemo, useState } from 'react'
import { formaDoMonstro } from '../../../../bestiario/formaSelvagem'
import { carregarSRD } from '../../../../regras/dnd5e/dados/monstros/srd'
import { ndComoNumero } from '../../../../regras/dnd5e/dados/monstros/busca'
import type { Monstro } from '../../../../regras/dnd5e/dados/monstros/tipos'
import { novoId } from '../../../../regras/dnd5e/motor/criacao'
import { chamarInvocacao, dispensarInvocacao, invocacoesDe, mudarPvDaInvocacao } from '../../../../regras/dnd5e/motor/invocacoes'
import type { InvocacaoAtiva } from '../../../../regras/dnd5e/tipos'
import { sinal } from '../../../../rolagem/rolagem'
import { Dialogo } from '../../../componentes/Dialogo'
import { useRolador } from '../../../componentes/Rolador'
import type { PropsBloco } from '../contexto'

export const textoSemConcentracao = (i: InvocacaoAtiva) =>
  i.ficaHostil ? 'Sem concentração: não some e fica hostil.' : 'Sem concentração.'

/** Criaturas chamadas por magia (Invocar Animais, Invocar Elemental…): vida e ataques próprios, na aba Combate. */
export function Invocacoes({ p, f, atualizar }: Pick<PropsBloco, 'p' | 'f' | 'atualizar'>) {
  const { rolar } = useRolador()
  const [escolhendo, setEscolhendo] = useState(false)
  const lista = invocacoesDe(p)
  if (!f.conjuracao && lista.length === 0) return null
  return (
    <section className="invocacoes" aria-label="Invocações">
      <span className="rotulo">Invocações</span>
      {lista.length > 0 && (
        <ul className="invocacoes__lista">
          {lista.map((i) => (
            <li key={i.uid} className="invocacao">
              <p className="numeros">
                <strong>{i.nome}</strong> · CA {i.ca} · {i.deslocamento}
              </p>
              {i.concentracao && i.concentracao !== 'presa' && <p className="aviso">{textoSemConcentracao(i)}</p>}
              <div className="invocacao__vida">
                <button type="button" className="botao" aria-label={`Tirar 1 PV de ${i.nome}`} disabled={i.pv <= 0} onClick={() => atualizar(mudarPvDaInvocacao(p, i.uid, -1))}>
                  −
                </button>
                <span className="numeros" aria-live="polite">
                  {i.pv} / {i.pvMaximo} PV
                </span>
                <button type="button" className="botao" aria-label={`Dar 1 PV a ${i.nome}`} disabled={i.pv >= i.pvMaximo} onClick={() => atualizar(mudarPvDaInvocacao(p, i.uid, 1))}>
                  +
                </button>
                <button type="button" className="botao botao--fantasma" onClick={() => atualizar(dispensarInvocacao(p, i.uid))}>
                  Dispensar
                </button>
              </div>
              <ul className="ataques">
                {i.ataques.map((a) => (
                  <li key={a.nome}>
                    <button
                      type="button"
                      className="ataque"
                      onClick={() => rolar(`1d20${a.bonus < 0 ? a.bonus : `+${a.bonus}`}`, { rotulo: `${a.nome} (${i.nome})` })}
                    >
                      <span className="ataque__nome">{a.nome}</span>
                      <span className="ataque__bonus numeros">{sinal(a.bonus)}</span>
                      <span className="ataque__dano numeros">
                        {a.dano} {a.tipo}
                      </span>
                    </button>
                    {a.dano && (
                      <button type="button" className="botao botao--fantasma" onClick={() => rolar(a.dano, { rotulo: `Dano: ${a.nome} (${i.nome})` })}>
                        Rolar dano
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="botao" onClick={() => setEscolhendo(true)}>
        Chamar criatura
      </button>
      <EscolherCriatura
        aberto={escolhendo}
        aoEscolher={(m) => {
          atualizar(chamarInvocacao(p, formaDoMonstro(m), novoId()))
          setEscolhendo(false)
        }}
        aoFechar={() => setEscolhendo(false)}
      />
    </section>
  )
}

function EscolherCriatura({ aberto, aoEscolher, aoFechar }: { aberto: boolean; aoEscolher: (m: Monstro) => void; aoFechar: () => void }) {
  const [todos, setTodos] = useState<Monstro[] | null>(null)
  const [busca, setBusca] = useState('')
  useEffect(() => {
    if (!aberto || todos) return
    let vivo = true
    void carregarSRD().then((m) => vivo && setTodos(m))
    return () => {
      vivo = false
    }
  }, [aberto, todos])
  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return []
    return (todos ?? [])
      .filter((m) => m.nome.toLowerCase().includes(termo))
      .sort((a, b) => ndComoNumero(a.nd) - ndComoNumero(b.nd) || a.nome.localeCompare(b.nome, 'pt-BR'))
      .slice(0, 30)
  }, [todos, busca])
  return (
    <Dialogo aberto={aberto} titulo="Chamar criatura" aoFechar={aoFechar}>
      <label className="campo">
        <span className="rotulo">Buscar</span>
        <input type="search" name="busca-criatura" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      {!todos ? (
        <p className="suave">Carregando as criaturas…</p>
      ) : (
        <ul className="ataques">
          {lista.map((m) => (
            <li key={m.id}>
              <button type="button" className="ataque" onClick={() => aoEscolher(m)}>
                <span className="ataque__nome">{m.nome}</span>
                <span className="ataque__bonus numeros">ND {m.nd}</span>
                <span className="ataque__detalhe">
                  CA {m.ca} · {m.pv} PV · {m.deslocamento}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialogo>
  )
}
