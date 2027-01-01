import { useState } from 'react'
import { NOME_ATRIBUTO } from '../../../../regras/dnd5e/dados/atributos'
import { efeitoDaMagia, planoDaMagia } from '../../../../regras/dnd5e/motor/efeitoDeMagia'
import { bonusNaMagia } from '../../../../regras/dnd5e/motor/bonusDeMagia'
import { chamaCriatura } from '../../../../regras/dnd5e/motor/invocacaoDeMagia'
import { gastarEspaco, iniciarConcentracao, usarRecurso } from '../../../../regras/dnd5e/motor/progressao'
import { ehDaArcana } from '../../../../regras/dnd5e/motor/travas'
import { comExtrasDeD20 } from '../../../../regras/dnd5e/motor/efeitosAtivos'
import { desvantagensPara, modoDeD20 } from '../../../../regras/dnd5e/motor/vantagens'
import type { Magia } from '../../../../regras/dnd5e/tipos'
import { expressaoTeste, sinal, type Modo } from '../../../../rolagem/rolagem'
import { Dialogo } from '../../../componentes/Dialogo'
import { useRolador } from '../../../componentes/Rolador'
import type { PropsBloco } from '../contexto'
import { ChamarCriatura } from './ChamarCriatura'

/** A magia tem números para rolar (ataque, resistência, dano ou cura) ou chama uma criatura. */
export const temEfeito = (m: Magia) => efeitoDaMagia(m) !== null || chamaCriatura(m)

/** Minúscula só na primeira letra: "PV afetados" e "CD 15" continuam como estão. */
const noMeioDaFrase = (rotulo: string) => (/^\p{Lu}{2}/u.test(rotulo) ? rotulo : rotulo.charAt(0).toLowerCase() + rotulo.slice(1))

/** Conjura uma magia com efeito: escolhe o espaço, gasta, e rola ataque, dano ou cura já com o aumento por nível. */
export function LancarMagia({
  magia,
  p,
  f,
  atualizar,
  aoFechar,
}: Pick<PropsBloco, 'p' | 'f' | 'atualizar'> & { magia: Magia | null; aoFechar: () => void }) {
  const { rolar, modo: modoGlobal } = useRolador()
  const [aberta, setAberta] = useState<string | null>(null)
  const [espaco, setEspaco] = useState(1)
  const [conjurada, setConjurada] = useState(false)
  const [modo, setModo] = useState<Modo>('normal')
  const [critico, setCritico] = useState(false)

  const c = f.conjuracao
  const livres = (n: number) => (c?.espacos[n - 1] ?? 0) - (p.estado.espacosGastos[n - 1] ?? 0)
  // Magia da Arcana Mística não usa espaço: gasta o uso dela, no nível da própria magia.
  const arcana = magia && ehDaArcana(p, magia) ? f.recursos.find((r) => r.id === `arcana-${magia.nivel}`) : undefined
  const niveis = arcana
    ? arcana.gastos < (arcana.maximo ?? 1)
      ? [magia!.nivel]
      : []
    : magia && c
      ? Array.from({ length: c.espacos.length - magia.nivel + 1 }, (_, i) => magia.nivel + i).filter((n) => livres(n) > 0)
      : []

  // Cada magia é uma situação nova: as opções voltam ao padrão sempre que a janela abre.
  if (magia && aberta !== magia.id) {
    setAberta(magia.id)
    setEspaco(niveis[0] ?? magia.nivel)
    setConjurada(magia.nivel === 0)
    setModo(modoGlobal)
    setCritico(false)
  }
  if (!magia && aberta) setAberta(null)

  const plano =
    magia && c && efeitoDaMagia(magia)
      ? planoDaMagia(magia, {
          espaco: magia.nivel === 0 ? 0 : espaco,
          nivelDoPersonagem: p.nivel,
          mod: f.atributos[c.atributo].modificador,
          cd: c.cd,
          ataque: c.ataque,
          ...bonusNaMagia(p, magia, f.atributos.car.modificador, magia.nivel === 0 ? 0 : espaco, f),
        })
      : null

  const desv = desvantagensPara(f.desvantagens, { em: 'ataque', atributo: c?.atributo })
  const modoFinal: Modo = modoDeD20(modo, f.vantagemNosAtaques.length > 0, desv.sempre.length > 0)
  const semEspaco = !!magia && magia.nivel > 0 && niveis.length === 0

  const conjurar = () => {
    if (!magia) return
    const gasto = arcana ? usarRecurso(p, arcana.id, 1) : gastarEspaco(p, espaco, 1)
    atualizar(magia.concentracao ? iniciarConcentracao(gasto, magia.id) : gasto)
    setConjurada(true)
  }

  return (
    <Dialogo aberto={!!magia} titulo={magia?.nome ?? ''} aoFechar={aoFechar}>
      {magia && c && (
        <>
          <p className="numeros">
            CD <strong>{c.cd}</strong> · Ataque <strong>{sinal(c.ataque)}</strong> · {NOME_ATRIBUTO[c.atributo]}
          </p>

          {arcana && (
            <div className="campo">
              <span className="rotulo">{arcana.nome}</span>
              {semEspaco && !conjurada && <span className="suave">Já usada; volta no descanso longo.</span>}
              <button type="button" className="botao botao--primario" onClick={conjurar} disabled={conjurada || semEspaco}>
                {conjurada ? 'Conjurada' : 'Conjurar'}
              </button>
            </div>
          )}

          {magia.nivel > 0 && !arcana && (
            <div className="campo">
              <label className="rotulo" htmlFor="espaco-da-magia">
                Espaço de magia
              </label>
              <select id="espaco-da-magia" value={espaco} disabled={conjurada || semEspaco} onChange={(e) => setEspaco(Number(e.target.value))}>
                {(niveis.length > 0 ? niveis : [magia.nivel]).map((n) => (
                  <option key={n} value={n}>
                    {n}º círculo ({livres(n)} {livres(n) === 1 ? 'livre' : 'livres'}){n > magia.nivel ? ' · mais forte' : ''}
                  </option>
                ))}
              </select>
              {semEspaco && <span className="suave">Sem espaço livre para esta magia.</span>}
              <button type="button" className="botao botao--primario" onClick={conjurar} disabled={conjurada || semEspaco}>
                {conjurada ? 'Conjurada' : 'Conjurar'}
              </button>
            </div>
          )}

          {chamaCriatura(magia) && (
            <ChamarCriatura magia={magia} espaco={Math.max(espaco, magia.nivel)} conjurada={conjurada} p={p} f={f} atualizar={atualizar} />
          )}

          {plano && (
            <>
              {plano.teste && (
                <p className="numeros">
                  Alvos fazem resistência de <strong>{NOME_ATRIBUTO[plano.teste.atributo]}</strong> contra CD <strong>{plano.teste.cd}</strong>
                  {plano.teste.metade ? ' (metade do dano se passar)' : ''}.
                </p>
              )}

              {plano.ataque !== null && (
                <div className="campo">
                  <span className="rotulo">Jogada de ataque de magia</span>
                  <div className="segmentos" role="group" aria-label="Vantagem">
                    {(['desvantagem', 'normal', 'vantagem'] as const).map((m) => (
                      <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)}>
                        {m === 'normal' ? 'Normal' : m === 'vantagem' ? 'Vantagem' : 'Desvantagem'}
                      </button>
                    ))}
                  </div>
                  {desv.sempre.length > 0 && <span className="suave">Desvantagem: {[...new Set(desv.sempre.map((d) => d.origem))].join(', ')}</span>}
                </div>
              )}

              {plano.dano && (
                <p className="numeros">
                  {plano.rotuloDano} <strong>{plano.dano}</strong> {plano.tipoDano}
                  {plano.projeteis > 1 ? ` (${plano.projeteis} ${magia.nome === 'Mísseis Mágicos' ? 'dardos' : 'projéteis'})` : ''}
                </p>
              )}
              {plano.segundo && (
                <p className="numeros">
                  {plano.segundo.rotulo}: <strong>{plano.segundo.dano}</strong> {plano.segundo.tipoDano}
                </p>
              )}
              {plano.limitePv !== null && (
                <p className="numeros">
                  Alvo com <strong>{plano.limitePv} PV</strong> ou menos morre; com mais, sofre o dano.
                </p>
              )}
              {plano.cura && (
                <p className="numeros">
                  {plano.rotuloCura} <strong>{plano.cura}</strong>
                </p>
              )}

              {plano.ataque !== null && (
                <label className="opcao">
                  <input type="checkbox" checked={critico} onChange={(e) => setCritico(e.target.checked)} />
                  <span className="opcao__texto">
                    <span className="opcao__titulo">Acerto crítico</span>
                    <span className="opcao__detalhe">Dobra os dados de dano. Marca sozinho se o d20 der 20.</span>
                  </span>
                </label>
              )}

              <div className="acoes acoes--duas">
                {plano.ataque !== null && (
                  <button
                    type="button"
                    className="botao botao--primario"
                    disabled={!conjurada}
                    onClick={() => {
                      const extra = comExtrasDeD20(expressaoTeste(plano.ataque!), f.dadosExtras, 'ataque')
                      const r = rolar(extra.expressao, {
                        rotulo: `Ataque: ${magia.nome}${extra.origens.length ? ` (+ ${extra.origens.join(', ')})` : ''}`,
                        modo: modoFinal,
                        sortudo: f.sortudo,
                      })
                      if (r?.d20 === 20) setCritico(true)
                    }}
                  >
                    Rolar ataque
                  </button>
                )}
                {plano.dano && (
                  <button
                    type="button"
                    className="botao"
                    disabled={!conjurada}
                    onClick={() => rolar(plano.dano!, { rotulo: `${plano.rotuloDano}: ${magia.nome}`, critico: plano.ataque !== null && critico })}
                  >
                    Rolar {noMeioDaFrase(plano.rotuloDano)}
                    {plano.ataque !== null && critico ? ' (crítico)' : ''}
                  </button>
                )}
                {plano.segundo && (
                  <button
                    type="button"
                    className="botao"
                    disabled={!conjurada}
                    onClick={() => rolar(plano.segundo!.dano, { rotulo: `${plano.segundo!.rotulo}: ${magia.nome}` })}
                  >
                    Rolar {noMeioDaFrase(plano.segundo.rotulo)}
                  </button>
                )}
                {plano.cura && (
                  <button
                    type="button"
                    className="botao"
                    disabled={!conjurada}
                    onClick={() => rolar(plano.cura!, { rotulo: `${plano.rotuloCura}: ${magia.nome}` })}
                  >
                    Rolar {noMeioDaFrase(plano.rotuloCura)}
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}
    </Dialogo>
  )
}
