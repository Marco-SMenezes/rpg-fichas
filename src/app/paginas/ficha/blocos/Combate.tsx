import { useState } from 'react'
import type { Ataque } from '../../../../regras/dnd5e/motor/ficha'
import { type DesvantagemAtiva } from '../../../../regras/dnd5e/motor/vantagens'
import { NOME_ATRIBUTO } from '../../../../regras/dnd5e/dados/atributos'
import { sinal } from '../../../../rolagem/rolagem'
import { BonusDeAcerto, DanoDoCartao } from './CartaoDeAtaque'
import type { ExtraDeD20 } from '../../../../regras/dnd5e/motor/efeitosAtivos'
import { Dialogo } from '../../../componentes/Dialogo'
import { useRolador } from '../../../componentes/Rolador'
import { curar, motivoParaNaoAtacar, usarRecurso } from '../../../../regras/dnd5e/motor/progressao'
import type { AcaoRolavel, DanoExtra } from '../../../../regras/dnd5e/motor/habilidadesDeCombate'
import type { DicaDeAtaque, Personagem } from '../../../../regras/dnd5e/tipos'
import { AtaquesDaFera } from './FormaSelvagem'
import { useOpcoesDoAtaque } from './opcoesDoAtaque'
import { Invocacoes } from './Invocacoes'
import type { PropsBloco } from '../contexto'

export function BlocoAtaques({ p, f, atualizar }: PropsBloco) {
  const [ataque, setAtaque] = useState<Ataque | null>(null)
  const assassino = p.subclasseId === 'assassino' && p.nivel >= 3
  const semAtaque = motivoParaNaoAtacar(p)

  if (p.estado.forma) {
    return (
      <>
        {semAtaque && (
          <p className="aviso" role="status">
            {semAtaque}
          </p>
        )}
        <AtaquesDaFera forma={p.estado.forma} f={f} desativado={!!semAtaque} />
      </>
    )
  }

  return (
    <>
      {semAtaque && (
        <p className="aviso" role="status">
          {semAtaque}
        </p>
      )}
      {f.ataqueFurtivo && <span className="etiqueta etiqueta--acento numeros bloco-ficha__etiqueta">Ataque Furtivo {f.ataqueFurtivo}</span>}
      {f.ataques.length === 0 ? (
        <p className="suave">Nenhuma arma no inventário.</p>
      ) : (
        <ul className="ataques">
          {/* O ataque da outra mão não tem cartão próprio: é o botão Segunda arma dentro do cartão da arma. */}
          {f.ataques
            .filter((a) => !a.uid.endsWith('-segunda'))
            .map((a) => {
              const segunda = f.ataques.find((x) => x.uid === `${a.uid}-segunda`)
              return (
                <li key={a.uid} className={segunda && 'ataques__com-segunda'}>
                  <button type="button" className="ataque" disabled={!!semAtaque} onClick={() => setAtaque(a)}>
                    <span className="ataque__nome">{a.nome}</span>
                    <BonusDeAcerto bonus={a.bonusAtaque} />
                    <DanoDoCartao dano={a.dano} tipo={a.tipoDano} />
                    <span className="ataque__detalhe">
                      {a.alcance}
                      {a.propriedades.length > 0 && ` · ${a.propriedades.join(', ')}`}
                      {!a.proficiente && ' · sem proficiência'}
                    </span>
                  </button>
                  {segunda && (
                    <button
                      type="button"
                      className="botao ataques__segunda numeros"
                      aria-label={`Segunda arma · ${segunda.dano}: ${a.nome}`}
                      disabled={!!semAtaque}
                      onClick={() => setAtaque(segunda)}
                    >
                      Segunda arma · {segunda.dano}
                    </button>
                  )}
                </li>
              )
            })}
        </ul>
      )}
      {f.sopro && <Sopro sopro={f.sopro} desativado={!!semAtaque} />}
      {assassino && (
        <p className="nota">
          <strong>Assassinar.</strong> Vantagem contra quem ainda não agiu no combate; acerto em criatura surpresa é crítico (LdJ p. 92). As opções
          aparecem ao tocar no ataque.
        </p>
      )}
      <AcoesRolaveis p={p} f={f} atualizar={atualizar} desativado={!!semAtaque} />
      {f.lembretes.length > 0 && (
        <section className="lembretes" aria-label="Reações">
          <span className="rotulo">Reações</span>
          <ul>
            {f.lembretes.map((l) => (
              <li key={l.nome}>
                <strong>{l.nome}.</strong> {l.texto}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Invocacoes p={p} f={f} atualizar={atualizar} />
      <DialogoAtaque
        ataque={ataque}
        furtivo={f.ataqueFurtivo}
        assassino={assassino}
        desvantagens={f.desvantagens}
        extras={f.dadosExtras}
        danosExtras={f.danosExtras}
        dicas={f.dicasDeAtaque}
        vantagemDe={f.vantagemNosAtaques}
        p={p}
        espacos={f.conjuracao?.espacos ?? []}
        sortudo={f.sortudo}
        atualizar={atualizar}
        aoFechar={() => setAtaque(null)}
      />
    </>
  )
}

function Sopro({ sopro, desativado }: { sopro: NonNullable<PropsBloco['f']['sopro']>; desativado: boolean }) {
  const { rolar } = useRolador()
  return (
    <button type="button" className="ataque" disabled={desativado} onClick={() => rolar(sopro.dano, { rotulo: `Sopro (${sopro.tipo})` })}>
      <span className="ataque__nome">Arma de sopro</span>
      <span className="ataque__bonus numeros">CD {sopro.cd}</span>
      <DanoDoCartao dano={sopro.dano} tipo={sopro.tipo} />
      <span className="ataque__detalhe">
        {sopro.area} · resistência de {NOME_ATRIBUTO[sopro.teste]}, metade se passar · recarrega em descanso · tocar rola o dano
      </span>
    </button>
  )
}

function DialogoAtaque(props: {
  ataque: Ataque | null
  furtivo: string | null
  assassino: boolean
  desvantagens: DesvantagemAtiva[]
  extras: ExtraDeD20[]
  danosExtras: DanoExtra[]
  dicas: DicaDeAtaque[]
  vantagemDe: string[]
  p: Personagem
  espacos: number[]
  sortudo: boolean
  atualizar: (novo: Personagem) => void
  aoFechar: () => void
}) {
  const { ataque, aoFechar } = props
  const { rolar } = useRolador()
  const o = useOpcoesDoAtaque(props)

  return (
    <Dialogo aberto={!!ataque} titulo={ataque?.nome ?? ''} aoFechar={aoFechar}>
      {ataque && (
        <>
          <p className="numeros">
            Ataque <strong>{sinal(ataque.bonusAtaque)}</strong> · Dano{' '}
            <strong>{o.duasMaos && ataque.danoVersatil ? ataque.danoVersatil : ataque.dano}</strong> {ataque.tipoDano}
          </p>

          {o.lista('tudo')}

          <div className="acoes acoes--duas">
            <button
              type="button"
              className="botao botao--primario"
              onClick={() => {
                const j = o.jogada()!
                rolar(j.expressao, { rotulo: `Ataque: ${ataque.nome}${j.sufixo}`, modo: j.modo, sortudo: j.sortudo })
                aoFechar()
              }}
            >
              Rolar ataque
            </button>
            <button
              type="button"
              className="botao"
              onClick={() => {
                const d = o.dano()!
                rolar(d.expressao, { rotulo: `Dano: ${ataque.nome}${d.sufixo}`, critico: d.critico, extraNoCritico: d.extraNoCritico, dadosDaArma: d.dadosDaArma })
                d.gastar()
                aoFechar()
              }}
            >
              Rolar dano{o.ehCritico ? ' (crítico)' : ''}
            </button>
          </div>
        </>
      )}
    </Dialogo>
  )
}

/** Habilidades que rolam um dado: cura (Retomar o Fôlego), redução (Defletir Projéteis), inspiração do bardo. */
function AcoesRolaveis({ p, f, atualizar, desativado }: Pick<PropsBloco, 'p' | 'f' | 'atualizar'> & { desativado: boolean }) {
  const { rolar } = useRolador()
  if (f.acoesRolaveis.length === 0) return null
  const usar = (a: AcaoRolavel) => {
    const r = rolar(a.expressao, { rotulo: a.nome })
    if (!r) return
    let novo = p
    if (a.recursoId) novo = usarRecurso(novo, a.recursoId, 1)
    if (a.cura) novo = curar(novo, r.total)
    if (novo !== p) atualizar(novo)
  }
  return (
    <ul className="ataques">
      {f.acoesRolaveis.map((a) => {
        const r = a.recursoId ? f.recursos.find((x) => x.id === a.recursoId) : undefined
        const esgotado = !!r && r.maximo !== null && r.gastos >= r.maximo
        return (
          <li key={a.id}>
            <button type="button" className="ataque" disabled={esgotado || desativado} onClick={() => usar(a)}>
              <span className="ataque__nome">{a.nome}</span>
              <span className="ataque__bonus numeros">{a.expressao}</span>
              <span className="ataque__detalhe">{esgotado ? 'Sem usos restantes.' : a.detalhe}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
