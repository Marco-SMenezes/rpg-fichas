import { useEffect, useMemo, useState } from 'react'
import { formaDoMonstro } from '../../../../bestiario/formaSelvagem'
import { carregarSRD } from '../../../../regras/dnd5e/dados/monstros/srd'
import { ndComoNumero } from '../../../../regras/dnd5e/dados/monstros/busca'
import type { Monstro } from '../../../../regras/dnd5e/dados/monstros/tipos'
import { modificador } from '../../../../regras/dnd5e/motor/calculos'
import {
  RECURSO_FORMA_SELVAGEM,
  assumirForma,
  curaNaForma,
  danoNaForma,
  motivoDaFeraNaoServir,
  sairDaForma,
  usosDaFormaSelvagem,
} from '../../../../regras/dnd5e/motor/formaSelvagem'
import { sinal } from '../../../../rolagem/rolagem'
import { Dialogo } from '../../../componentes/Dialogo'
import { useRolador } from '../../../componentes/Rolador'
import type { PropsBloco } from '../contexto'

export const temRecursoDeForma = (f: PropsBloco['f']): boolean => f.recursos.some((r) => r.id === RECURSO_FORMA_SELVAGEM)

const ROTULO: Record<'for' | 'des' | 'con', string> = { for: 'FOR', des: 'DES', con: 'CON' }

export function BlocoFormaSelvagem({ p, atualizar }: PropsBloco) {
  const [escolhendo, setEscolhendo] = useState(false)
  const forma = p.estado.forma
  const usos = usosDaFormaSelvagem(p)

  if (!forma) {
    return (
      <>
        <p className="numeros">{usos === null ? 'Sem limite de usos.' : `${usos} ${usos === 1 ? 'uso' : 'usos'} até o próximo descanso curto.`}</p>
        <button type="button" className="botao botao--primario" disabled={usos !== null && usos < 1} onClick={() => setEscolhendo(true)}>
          Assumir uma forma
        </button>
        <EscolherFera
          aberto={escolhendo}
          p={p}
          aoEscolher={(m) => {
            atualizar(assumirForma(p, formaDoMonstro(m)))
            setEscolhendo(false)
          }}
          aoFechar={() => setEscolhendo(false)}
        />
      </>
    )
  }
  return <FormaAtiva p={p} atualizar={atualizar} abrirTroca={() => setEscolhendo(true)} troca={escolhendo} fecharTroca={() => setEscolhendo(false)} />
}

function FormaAtiva({
  p,
  atualizar,
  abrirTroca,
  troca,
  fecharTroca,
}: Pick<PropsBloco, 'p' | 'atualizar'> & { abrirTroca: () => void; troca: boolean; fecharTroca: () => void }) {
  const forma = p.estado.forma!
  const { rolar } = useRolador()
  const [quanto, setQuanto] = useState(1)
  const valor = Math.max(1, Math.trunc(quanto) || 1)
  const pct = Math.max(0, Math.min(100, (forma.pv / forma.pvMaximo) * 100))
  return (
    <>
      <p className="numeros">
        <strong>{forma.nome}</strong> · ND {forma.nd}
      </p>
      <div className="pv">
        <div className="pv__linha">
          <span className="pv__valor numeros" role="status" aria-label={`Vida da fera ${forma.pv} de ${forma.pvMaximo}`}>
            {forma.pv}
            <span className="suave">/{forma.pvMaximo}</span>
          </span>
        </div>
        <span className="medidor" aria-hidden="true">
          <span style={{ inlineSize: `${pct}%` }} className={pct <= 25 ? 'medidor--perigo' : pct <= 50 ? 'medidor--alerta' : ''} />
        </span>
      </div>
      <div className="acoes acoes--duas">
        <label className="campo">
          <span className="rotulo">Quanto</span>
          <input type="number" inputMode="numeric" min={1} value={quanto} onChange={(e) => setQuanto(Number(e.target.value))} />
        </label>
      </div>
      <div className="acoes acoes--duas">
        <button type="button" className="botao" onClick={() => atualizar(danoNaForma(p, valor))}>
          Sofrer {valor} de dano
        </button>
        <button type="button" className="botao" disabled={forma.pv >= forma.pvMaximo} onClick={() => atualizar(curaNaForma(p, valor))}>
          Curar {valor}
        </button>
      </div>
      <p className="numeros">
        CA {forma.ca} · {forma.deslocamento}
        {forma.sentidos && ` · ${forma.sentidos}`}
      </p>
      <ul className="atributos">
        {(Object.keys(ROTULO) as (keyof typeof ROTULO)[]).map((a) => (
          <li key={a}>
            <span className="atributo">
              <span className="atributo__nome">{ROTULO[a]}</span>
              <span className="atributo__mod numeros">{sinal(modificador(forma.atributos[a]))}</span>
              <span className="atributo__valor numeros">{forma.atributos[a]}</span>
            </span>
          </li>
        ))}
      </ul>
      {forma.ataques.length > 0 && (
        <ul className="ataques">
          {forma.ataques.map((a) => (
            <li key={a.nome}>
              <button
                type="button"
                className="ataque"
                onClick={() => rolar(`1d20${a.bonus < 0 ? a.bonus : `+${a.bonus}`}`, { rotulo: `${a.nome} (${forma.nome})` })}
              >
                <span className="ataque__nome">{a.nome}</span>
                <span className="ataque__bonus numeros">{sinal(a.bonus)}</span>
                <span className="ataque__dano numeros">
                  {a.dano} {a.tipo}
                </span>
              </button>
              {a.dano && (
                <button type="button" className="botao botao--fantasma" onClick={() => rolar(a.dano, { rotulo: `Dano: ${a.nome}` })}>
                  Rolar dano
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {forma.tracos.length > 0 && (
        <ul className="nota">
          {forma.tracos.map((t) => (
            <li key={t.nome}>
              <strong>{t.nome}.</strong> {t.texto}
            </li>
          ))}
        </ul>
      )}
      <p className="nota">
        Você mantém Inteligência, Sabedoria e Carisma, as proficiências e a personalidade. Não conjura nem usa itens até voltar ao normal.
      </p>
      <div className="acoes acoes--duas">
        <button type="button" className="botao" onClick={abrirTroca}>
          Trocar de fera
        </button>
        <button type="button" className="botao botao--primario" onClick={() => atualizar(sairDaForma(p))}>
          Voltar à forma normal
        </button>
      </div>
      <EscolherFera
        aberto={troca}
        p={p}
        aoEscolher={(m) => {
          atualizar(assumirForma(p, formaDoMonstro(m)))
          fecharTroca()
        }}
        aoFechar={fecharTroca}
      />
    </>
  )
}

function EscolherFera({
  aberto,
  p,
  aoEscolher,
  aoFechar,
}: Pick<PropsBloco, 'p'> & { aberto: boolean; aoEscolher: (m: Monstro) => void; aoFechar: () => void }) {
  const [bestas, setBestas] = useState<Monstro[] | null>(null)
  const [busca, setBusca] = useState('')
  useEffect(() => {
    if (!aberto || bestas) return
    let vivo = true
    void carregarSRD().then((todos) => vivo && setBestas(todos.filter((m) => m.tipo === 'Besta' && !/^enxame/i.test(m.nome))))
    return () => {
      vivo = false
    }
  }, [aberto, bestas])
  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return (bestas ?? [])
      .filter((m) => !termo || m.nome.toLowerCase().includes(termo))
      .map((m) => ({ m, motivo: motivoDaFeraNaoServir(p, m) }))
      .sort(
        (a, b) => Number(!!a.motivo) - Number(!!b.motivo) || ndComoNumero(a.m.nd) - ndComoNumero(b.m.nd) || a.m.nome.localeCompare(b.m.nome, 'pt-BR'),
      )
  }, [bestas, busca, p])
  return (
    <Dialogo aberto={aberto} titulo="Escolher a fera" aoFechar={aoFechar}>
      <label className="campo">
        <span className="rotulo">Buscar</span>
        <input type="search" name="busca-fera" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      {!bestas ? (
        <p className="suave">Carregando as feras…</p>
      ) : (
        <ul className="ataques">
          {lista.map(({ m, motivo }) => (
            <li key={m.id}>
              <button type="button" className="ataque" disabled={!!motivo} onClick={() => aoEscolher(m)}>
                <span className="ataque__nome">{m.nome}</span>
                <span className="ataque__bonus numeros">ND {m.nd}</span>
                <span className="ataque__detalhe">{motivo ?? `CA ${m.ca} · ${m.pv} PV · ${m.deslocamento}`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialogo>
  )
}
