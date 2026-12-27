import { useEffect, useMemo, useState } from 'react'
import { formaDoMonstro } from '../../../../bestiario/formaSelvagem'
import { carregarSRD } from '../../../../regras/dnd5e/dados/monstros/srd'
import { ndComoNumero } from '../../../../regras/dnd5e/dados/monstros/busca'
import type { Monstro } from '../../../../regras/dnd5e/dados/monstros/tipos'
import { modificador } from '../../../../regras/dnd5e/motor/calculos'
import {
  caNaForma,
  RECURSO_FORMA_SELVAGEM,
  RECURSO_FORMA_SELVAGEM_2024,
  alternarFormaConhecida,
  assumirForma,
  curaNaForma,
  danoNaForma,
  eDruida2024,
  formasConhecidasMaximo,
  motivoDaFeraNaoServir,
  sairDaForma,
  usosDaFormaSelvagem,
} from '../../../../regras/dnd5e/motor/formaSelvagem'
import { expressaoTeste, sinal } from '../../../../rolagem/rolagem'
import { Dialogo } from '../../../componentes/Dialogo'
import { Quadradinhos } from '../../../componentes/Quadradinhos'
import { usePiscarVida } from '../../../componentes/usePiscarVida'
import { useRolador } from '../../../componentes/Rolador'
import type { FormaSelvagemAtiva } from '../../../../regras/dnd5e/tipos'
import type { PropsBloco } from '../contexto'

export const temRecursoDeForma = (f: PropsBloco['f']): boolean =>
  f.recursos.some((r) => r.id === RECURSO_FORMA_SELVAGEM || r.id === RECURSO_FORMA_SELVAGEM_2024)

const ROTULO: Record<'for' | 'des' | 'con', string> = { for: 'FOR', des: 'DES', con: 'CON' }

export function BlocoFormaSelvagem({ p, atualizar }: PropsBloco) {
  const [escolhendo, setEscolhendo] = useState(false)
  const [conhecendo, setConhecendo] = useState(false)
  const forma = p.estado.forma
  const usos = usosDaFormaSelvagem(p)

  if (!forma) {
    const de2024 = eDruida2024(p)
    const conhecidas = p.estado.formasConhecidas ?? []
    return (
      <>
        <p className="numeros">
          {usos === null ? 'Sem limite de usos.' : `${usos} ${usos === 1 ? 'uso' : 'usos'} ${de2024 ? 'restantes' : 'até o próximo descanso curto'}.`}
        </p>
        {de2024 && (
          <p className="numeros">
            Formas conhecidas: {conhecidas.length} de {formasConhecidasMaximo(p.nivel)}
          </p>
        )}
        <div className="acoes acoes--duas">
          <button
            type="button"
            className="botao botao--primario"
            disabled={(usos !== null && usos < 1) || (de2024 && conhecidas.length === 0)}
            onClick={() => setEscolhendo(true)}
          >
            Assumir uma forma
          </button>
          {de2024 && (
            <button type="button" className="botao" onClick={() => setConhecendo(true)}>
              Escolher formas conhecidas
            </button>
          )}
        </div>
        <EscolherFera
          aberto={escolhendo}
          p={p}
          conhecidas={de2024 ? conhecidas : null}
          aoEscolher={(m) => {
            atualizar(assumirForma(p, formaDoMonstro(m)))
            setEscolhendo(false)
          }}
          aoFechar={() => setEscolhendo(false)}
        />
        {de2024 && (
          <EscolherFera
            aberto={conhecendo}
            p={p}
            conhecidas={conhecidas}
            aoAlternar={(m) => atualizar(alternarFormaConhecida(p, m.id))}
            aoFechar={() => setConhecendo(false)}
          />
        )}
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
  const [quanto, setQuanto] = useState(1)
  const piscar = usePiscarVida(forma.pv)
  const valor = Math.max(1, Math.trunc(quanto) || 1)
  const de2024 = forma.edicao === '2024'
  const conhecidas = p.estado.formasConhecidas ?? []
  return (
    <>
      <p className="numeros">
        <strong>{forma.nome}</strong> · ND {forma.nd}
      </p>
      {de2024 ? (
        <p className="numeros">PV temporários: {p.estado.pvTemporario} (sua vida segue a mesma, no bloco de pontos de vida).</p>
      ) : (
        <>
          <div className="pv">
            <div className="pv__linha">
              <span key={piscar.chave} className={`pv__valor numeros${piscar.classe}`} onAnimationEnd={piscar.parar} role="status" aria-label={`Vida da fera ${forma.pv} de ${forma.pvMaximo}`}>
                {forma.pv}
                <span className="suave">/{forma.pvMaximo}</span>
              </span>
            </div>
            <Quadradinhos atual={forma.pv} maximo={forma.pvMaximo} />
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
        </>
      )}
      <p className="numeros">
        CA {caNaForma(p)} · {forma.deslocamento}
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
        {de2024
          ? 'Você mantém a sua vida, Inteligência, Sabedoria e Carisma, as proficiências e a personalidade. Não conjura (no Círculo da Lua, só as magias do círculo). Acaba ao ficar Incapacitado, e a qualquer hora como ação bônus.'
          : 'Você mantém Inteligência, Sabedoria e Carisma, as proficiências e a personalidade. Não conjura nem usa itens até voltar ao normal.'}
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
        conhecidas={de2024 ? conhecidas : null}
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
  conhecidas,
  aoEscolher,
  aoAlternar,
  aoFechar,
}: Pick<PropsBloco, 'p'> & {
  aberto: boolean
  /** 2024: ids das formas conhecidas. Com `aoEscolher`, só elas aparecem; com `aoAlternar`, é a lista para marcar. */
  conhecidas: string[] | null
  aoEscolher?: (m: Monstro) => void
  aoAlternar?: (m: Monstro) => void
  aoFechar: () => void
}) {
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
      .filter((m) => aoAlternar || conhecidas === null || conhecidas.includes(m.id))
      .map((m) => ({ m, motivo: motivoDaFeraNaoServir(p, m) }))
      .sort(
        (a, b) => Number(!!a.motivo) - Number(!!b.motivo) || ndComoNumero(a.m.nd) - ndComoNumero(b.m.nd) || a.m.nome.localeCompare(b.m.nome, 'pt-BR'),
      )
  }, [bestas, busca, p, conhecidas, aoAlternar])
  return (
    <Dialogo aberto={aberto} titulo={aoAlternar ? 'Formas conhecidas' : 'Escolher a fera'} aoFechar={aoFechar}>
      {aoAlternar && (
        <p className="numeros">
          {conhecidas?.length ?? 0} de {formasConhecidasMaximo(p.nivel)} formas. Ao completar um descanso longo você pode trocar uma.
        </p>
      )}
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
              <button
                type="button"
                className="ataque"
                disabled={
                  aoAlternar ? !!motivo || (!conhecidas?.includes(m.id) && (conhecidas?.length ?? 0) >= formasConhecidasMaximo(p.nivel)) : !!motivo
                }
                aria-pressed={aoAlternar ? !!conhecidas?.includes(m.id) : undefined}
                onClick={() => (aoAlternar ?? aoEscolher)?.(m)}
              >
                <span className="ataque__nome">{m.nome}</span>
                <span className="ataque__bonus numeros">
                  {aoAlternar && conhecidas?.includes(m.id) ? '✓ ' : ''}ND {m.nd}
                </span>
                <span className="ataque__detalhe">{motivo ?? `CA ${m.ca} · ${m.pv} PV · ${m.deslocamento}`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialogo>
  )
}

/** Os ataques da fera, que tomam o lugar dos da ficha no bloco Ataques enquanto a Forma Selvagem durar. */
export function AtaquesDaFera({ forma, f, desativado }: { forma: FormaSelvagemAtiva; f: PropsBloco['f']; desativado: boolean }) {
  const { rolar, rolarTeste } = useRolador()
  // Exaustão de 2024 desconta de todo Teste de d20; a de 2014 entra como desvantagem, pela ficha.
  const penalidade = f.regraDaExaustao === '2024' ? 2 * f.exaustao : 0
  // O que vale no ataque da fera: os efeitos ligados (Bênção…) e as condições; a armadura do druida não.
  const fonte = { ...f, vantagens: f.vantagemNosAtaques.map((origem) => ({ em: 'ataque' as const, origem })) }
  return (
    <>
      <p className="nota" role="status">
        Na Forma Selvagem ({forma.nome}) seus ataques são os da fera. As armas ficam de lado, e você não conjura, até voltar à forma normal.
      </p>
      {forma.ataques.length === 0 ? (
        <p className="suave">Esta fera não tem ataque com acerto.</p>
      ) : (
        <ul className="ataques">
          {forma.ataques.map((a) => {
            const bonus = a.bonus - penalidade
            return (
              <li key={a.nome}>
                <button
                  type="button"
                  className="ataque"
                  disabled={desativado}
                  onClick={() => rolarTeste(fonte, { em: 'ataque' }, expressaoTeste(bonus), `${a.nome} (${forma.nome})`)}
                >
                  <span className="ataque__nome">{a.nome}</span>
                  <span className="ataque__bonus numeros">{sinal(bonus)}</span>
                  <span className="ataque__dano numeros">
                    {a.dano} {a.tipo}
                  </span>
                </button>
                {a.dano && (
                  <button
                    type="button"
                    className="botao botao--fantasma"
                    disabled={desativado}
                    onClick={() => rolar(a.dano, { rotulo: `Dano: ${a.nome}` })}
                  >
                    Rolar dano
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
