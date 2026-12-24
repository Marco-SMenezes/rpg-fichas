import { useState } from 'react'
import type { Ataque } from '../../../../regras/dnd5e/motor/ficha'
import { desvantagensPara, modoDeD20, type DesvantagemAtiva } from '../../../../regras/dnd5e/motor/vantagens'
import { NOME_ATRIBUTO } from '../../../../regras/dnd5e/dados/atributos'
import { expressaoTeste, sinal, type Modo } from '../../../../rolagem/rolagem'
import { comExtrasDeD20, type ExtraDeD20 } from '../../../../regras/dnd5e/motor/efeitosAtivos'
import { Dialogo } from '../../../componentes/Dialogo'
import { useRolador } from '../../../componentes/Rolador'
import { curar, gastarEspaco, motivoParaNaoAtacar, usarRecurso } from '../../../../regras/dnd5e/motor/progressao'
import { dadosDaDestruicao, dicasDoAtaque, efeitoServeAoAtaque, type AcaoRolavel, type DanoExtra } from '../../../../regras/dnd5e/motor/habilidadesDeCombate'
import type { DicaDeAtaque, Personagem } from '../../../../regras/dnd5e/tipos'
import { AtaquesDaFera } from './FormaSelvagem'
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
          {f.ataques.map((a) => (
            <li key={a.uid}>
              <button type="button" className="ataque" disabled={!!semAtaque} onClick={() => setAtaque(a)}>
                <span className="ataque__nome">{a.nome}</span>
                <span className="ataque__bonus numeros">{sinal(a.bonusAtaque)}</span>
                <span className="ataque__dano numeros">
                  {a.dano} {a.tipoDano}
                </span>
                <span className="ataque__detalhe">
                  {a.alcance}
                  {a.propriedades.length > 0 && ` · ${a.propriedades.join(', ')}`}
                  {!a.proficiente && ' · sem proficiência'}
                </span>
              </button>
            </li>
          ))}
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
      <span className="ataque__dano numeros">
        {sopro.dano} {sopro.tipo}
      </span>
      <span className="ataque__detalhe">
        {sopro.area} · resistência de {NOME_ATRIBUTO[sopro.teste]}, metade se passar · recarrega em descanso · tocar rola o dano
      </span>
    </button>
  )
}

const chaveDe = (d: DesvantagemAtiva) => `${d.origem}|${d.contra}`

function DialogoAtaque({
  ataque,
  furtivo,
  assassino,
  desvantagens,
  extras,
  danosExtras: todosOsDanosExtras,
  dicas,
  vantagemDe,
  p,
  espacos,
  atualizar,
  aoFechar,
}: {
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
  atualizar: (novo: Personagem) => void
  aoFechar: () => void
}) {
  const { rolar, modo: modoGlobal } = useRolador()
  const [modo, setModo] = useState<Modo>('normal')
  const [comFurtivo, setComFurtivo] = useState(false)
  const [naoAgiu, setNaoAgiu] = useState(false)
  const [surpreso, setSurpreso] = useState(false)
  const [critico, setCritico] = useState(false)
  const [duasMaos, setDuasMaos] = useState(false)
  const [aberto, setAberto] = useState<string | null>(null)
  const [condMarcadas, setCondMarcadas] = useState<string[]>([])
  const [extrasMarcados, setExtrasMarcados] = useState<string[]>([])
  const [espacoDaDestruicao, setEspacoDaDestruicao] = useState(1)
  const [contraEspecial, setContraEspecial] = useState(false)
  // Só os efeitos que cabem na arma deste ataque (Pesada, à distância…).
  const danosExtras = ataque ? todosOsDanosExtras.filter((d) => efeitoServeAoAtaque(ataque, d)) : []
  const dicasDoLivro = ataque ? dicasDoAtaque(ataque, dicas) : []

  // Cada ataque é uma situação nova: as opções voltam ao padrão sempre que a janela abre.
  if (ataque && aberto !== ataque.uid) {
    setAberto(ataque.uid)
    setModo(modoGlobal)
    setComFurtivo(false)
    setNaoAgiu(false)
    setSurpreso(false)
    setCritico(false)
    setDuasMaos(false)
    setCondMarcadas([])
    setExtrasMarcados(todosOsDanosExtras.filter((d) => d.marcado).map((d) => d.id))
    setEspacoDaDestruicao(1)
    setContraEspecial(false)
  }
  if (!ataque && aberto) setAberto(null)

  const doAtaque = desvantagensPara(desvantagens, { em: 'ataque', atributo: ataque?.atributo })
  const desvAplicadas = [...doAtaque.sempre, ...doAtaque.condicionais.filter((d) => condMarcadas.includes(chaveDe(d)))]
  const modoFinal: Modo = modoDeD20(modo, naoAgiu || vantagemDe.length > 0, desvAplicadas.length > 0)
  const ehCritico = critico || surpreso
  const podeFurtivo = !!furtivo && !!ataque?.furtivo

  return (
    <Dialogo aberto={!!ataque} titulo={ataque?.nome ?? ''} aoFechar={aoFechar}>
      {ataque && (
        <>
          <p className="numeros">
            Ataque <strong>{sinal(ataque.bonusAtaque)}</strong> · Dano{' '}
            <strong>{duasMaos && ataque.danoVersatil ? ataque.danoVersatil : ataque.dano}</strong> {ataque.tipoDano}
          </p>

          <div className="campo">
            <span className="rotulo">Jogada de ataque</span>
            <div className="segmentos" role="group" aria-label="Vantagem">
              {(['desvantagem', 'normal', 'vantagem'] as const).map((m) => (
                <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)}>
                  {m === 'normal' ? 'Normal' : m === 'vantagem' ? 'Vantagem' : 'Desvantagem'}
                </button>
              ))}
            </div>
            {vantagemDe.length > 0 && <span className="suave">Vantagem: {vantagemDe.join(', ')}</span>}
            {doAtaque.sempre.length > 0 && (
              <span className="suave">Desvantagem: {[...new Set(doAtaque.sempre.map((d) => d.origem))].join(', ')}</span>
            )}
          </div>

          <div className="lista-opcoes">
            {doAtaque.condicionais.map((d) => (
              <label key={chaveDe(d)} className="opcao">
                <input
                  type="checkbox"
                  checked={condMarcadas.includes(chaveDe(d))}
                  onChange={(e) => setCondMarcadas((m) => (e.target.checked ? [...m, chaveDe(d)] : m.filter((x) => x !== chaveDe(d))))}
                />
                <span className="opcao__texto">
                  <span className="opcao__titulo">Desvantagem: {d.contra}</span>
                  <span className="opcao__detalhe">{d.origem}</span>
                </span>
              </label>
            ))}
            {assassino && (
              <>
                <label className="opcao">
                  <input type="checkbox" checked={naoAgiu} onChange={(e) => setNaoAgiu(e.target.checked)} />
                  <span className="opcao__texto">
                    <span className="opcao__titulo">Alvo ainda não agiu</span>
                    <span className="opcao__detalhe">Assassinar: vantagem no ataque.</span>
                  </span>
                </label>
                <label className="opcao">
                  <input type="checkbox" checked={surpreso} onChange={(e) => setSurpreso(e.target.checked)} />
                  <span className="opcao__texto">
                    <span className="opcao__titulo">Alvo surpreso</span>
                    <span className="opcao__detalhe">Assassinar: se acertar, é crítico.</span>
                  </span>
                </label>
              </>
            )}
            {podeFurtivo && (
              <label className="opcao">
                <input type="checkbox" checked={comFurtivo} onChange={(e) => setComFurtivo(e.target.checked)} />
                <span className="opcao__texto">
                  <span className="opcao__titulo numeros">Ataque Furtivo (+{furtivo})</span>
                  <span className="opcao__detalhe">Uma vez por turno, com vantagem ou com aliado a 1,5 m do alvo.</span>
                </span>
              </label>
            )}
            {ataque.danoVersatil && (
              <label className="opcao">
                <input type="checkbox" checked={duasMaos} onChange={(e) => setDuasMaos(e.target.checked)} />
                <span className="opcao__texto">
                  <span className="opcao__titulo">Usar com duas mãos ({ataque.danoVersatil})</span>
                </span>
              </label>
            )}
            {danosExtras.map((d) => {
              const marcado = extrasMarcados.includes(d.id)
              const livres = (n: number) => (espacos[n - 1] ?? 0) - (p.estado.espacosGastos[n - 1] ?? 0)
              const niveis = d.porEspaco
                ? espacos.map((_, i) => i + 1).filter((n) => n >= d.porEspaco!.minimo && n <= d.porEspaco!.maximo && livres(n) > 0)
                : []
              const semEspaco = !!d.porEspaco && niveis.length === 0
              return (
                <div key={d.id}>
                  <label className="opcao">
                    <input
                      type="checkbox"
                      checked={marcado}
                      disabled={semEspaco}
                      onChange={(e) => setExtrasMarcados((m) => (e.target.checked ? [...m, d.id] : m.filter((x) => x !== d.id)))}
                    />
                    <span className="opcao__texto">
                      <span className="opcao__titulo numeros">
                        {d.nome} (
                        {d.ataque ? `${sinal(d.ataque)} no ataque, ` : ''}+
                        {d.porEspaco
                          ? `${dadosDaDestruicao(niveis.includes(espacoDaDestruicao) ? espacoDaDestruicao : (niveis[0] ?? 1), d.porEspaco)}d8`
                          : d.expressao}
                        )
                      </span>
                      <span className="opcao__detalhe">{semEspaco ? 'Sem espaço de magia livre.' : d.detalhe}</span>
                    </span>
                  </label>
                  {marcado && d.porEspaco && niveis.length > 0 && (
                    <label className="campo">
                      <span className="rotulo">Espaço de magia gasto</span>
                      <select
                        value={niveis.includes(espacoDaDestruicao) ? espacoDaDestruicao : niveis[0]}
                        onChange={(e) => setEspacoDaDestruicao(Number(e.target.value))}
                      >
                        {niveis.map((n) => (
                          <option key={n} value={n}>
                            {n}º nível
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {marcado && d.contra && (
                    <label className="opcao">
                      <input type="checkbox" checked={contraEspecial} onChange={(e) => setContraEspecial(e.target.checked)} />
                      <span className="opcao__texto">
                        <span className="opcao__titulo">
                          {d.contra.rotulo} (+{d.contra.expressao})
                        </span>
                      </span>
                    </label>
                  )}
                </div>
              )
            })}
            {dicasDoLivro.map((d) => (
              <p key={d.nome} className="suave dica-de-ataque">
                <strong>{d.nome}.</strong> {d.detalhe}
              </p>
            ))}
            {!surpreso && (
              <label className="opcao">
                <input type="checkbox" checked={critico} onChange={(e) => setCritico(e.target.checked)} />
                <span className="opcao__texto">
                  <span className="opcao__titulo">Acerto crítico</span>
                  <span className="opcao__detalhe">Dobra os dados de dano (LdJ p. 198).</span>
                </span>
              </label>
            )}
          </div>

          <div className="acoes acoes--duas">
            <button
              type="button"
              className="botao botao--primario"
              onClick={() => {
                const trocas = danosExtras.filter((d) => d.ataque && extrasMarcados.includes(d.id))
                const redutor = trocas.reduce((n, d) => n + d.ataque!, 0)
                const extra = comExtrasDeD20(expressaoTeste(ataque.bonusAtaque + redutor), extras, 'ataque')
                rolar(extra.expressao, {
                  rotulo: `Ataque: ${ataque.nome}${trocas.length ? ` (${sinal(redutor)} ${trocas.map((d) => d.nome).join(', ')})` : ''}${extra.origens.length ? ` (+ ${extra.origens.join(', ')})` : ''}${desvAplicadas.length ? ` (${[...new Set(desvAplicadas.map((d) => d.origem))].join(', ')})` : ''}`,
                  modo: modoFinal,
                })
                aoFechar()
              }}
            >
              Rolar ataque
            </button>
            <button
              type="button"
              className="botao"
              onClick={() => {
                const base = duasMaos && ataque.danoVersatil ? ataque.danoVersatil : ataque.dano
                const usados = danosExtras.filter((d) => extrasMarcados.includes(d.id))
                const partes = usados.map((d) => {
                  if (!d.porEspaco) return d.expressao
                  const nivelGasto = d.porEspaco && espacos.length ? espacoDaDestruicao : 1
                  return `${dadosDaDestruicao(nivelGasto, d.porEspaco)}d8${contraEspecial && d.contra ? `+${d.contra.expressao}` : ''}`
                })
                const dano = [comFurtivo && podeFurtivo ? `${base}+${furtivo}` : base, ...partes].join('+')
                rolar(dano, {
                  rotulo: `Dano: ${ataque.nome}${comFurtivo && podeFurtivo ? ' + furtivo' : ''}${usados.length ? ` + ${usados.map((d) => d.nome).join(', ')}` : ''}`,
                  critico: ehCritico,
                })
                const gasta = usados.find((d) => d.porEspaco)
                if (gasta) atualizar(gastarEspaco(p, espacoDaDestruicao, 1))
                aoFechar()
              }}
            >
              Rolar dano{ehCritico ? ' (crítico)' : ''}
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
