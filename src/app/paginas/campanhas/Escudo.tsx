import { useEffect, useRef, useState, type ReactNode } from 'react'
import { alternarOculta, moverSecao, normalizarOrganizacao, SECOES, type IdDaSecao, type OrganizacaoDaMesa } from '../../../escudo/mesa'
import { acrescentarNovosPadroes, blocosFiltrados, cartoesPadrao, moverCartao, normalizarCartoes, novoCartao, type Bloco, type Cartao } from '../../../escudo/cartoes'
import { lerEscudo, salvarCartoes, salvarNotasDoMestre, type MinhaCampanha } from '../../../nuvem/campanhas'
import { DetalheDados, useRolador } from '../../componentes/Rolador'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { CampoNotas, CombateAgora } from './Campanha'
import { useCarga } from './usarCarga'

type Parte = 'mesa' | 'consulta'

/** Preferências só deste aparelho (parte aberta, cartões fixos): se o armazenamento falhar, o escudo funciona igual. */
function lerLocal<T>(chave: string, padrao: T): T {
  try {
    const bruto = localStorage.getItem(chave)
    return bruto === null ? padrao : (JSON.parse(bruto) as T)
  } catch {
    return padrao
  }
}
function gravarLocal(chave: string, valor: unknown) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor))
  } catch {
    // Sem armazenamento: vale só até recarregar.
  }
}

/** Escudo do mestre: duas partes. "Mesa" (rolagens secretas e anotações) e "Consulta" (cartões de regras, com busca). */
export function Escudo({ c }: { c: MinhaCampanha }) {
  const escudo = useCarga(() => lerEscudo(c.id), [c.id])
  const { historico, secretaPorPadrao, definirSecretaPorPadrao } = useRolador()
  const [mostrar, setMostrar] = useState(false)
  const [todas, setTodas] = useState(false)
  const [parte, setParte] = useState<Parte>(() => (lerLocal<string>('tomo:escudo-parte', 'mesa') === 'consulta' ? 'consulta' : 'mesa'))
  const escolherParte = (p: Parte) => {
    setParte(p)
    gravarLocal('tomo:escudo-parte', p)
  }

  // No escudo, as rolagens do mestre são secretas; ao sair, voltam a ir para a mesa.
  useEffect(() => {
    definirSecretaPorPadrao(!mostrar)
    return () => definirSecretaPorPadrao(false)
  }, [mostrar, definirSecretaPorPadrao])

  const secretas = historico.filter((r) => r.secreta).slice(0, 12)
  const visiveis = todas ? secretas : secretas.slice(0, 3)

  // Os três blocos da Mesa. A organização (ordem e o que fica escondido) é uma preferência deste aparelho.
  const chaveOrganizacao = `tomo:escudo-mesa:${c.id}`
  const [organizacao, setOrganizacao] = useState<OrganizacaoDaMesa>(() => normalizarOrganizacao(lerLocal<unknown>(chaveOrganizacao, null)))
  const [personalizando, setPersonalizando] = useState(false)
  const mudarOrganizacao = (o: OrganizacaoDaMesa) => {
    setOrganizacao(o)
    gravarLocal(chaveOrganizacao, o)
  }
  const secoes: Record<IdDaSecao, ReactNode> = {
    combate: personalizando ? <p className="suave escudo__aviso-secao">Aparece aqui, no alto da Mesa, quando houver um combate em andamento.</p> : <CombateAgora c={c} />,
    rolagens: (
<section className="bloco escudo__rolagens" aria-labelledby="t-secretas">
        <h2 id="t-secretas">Rolagens secretas</h2>
        <label className="alternar">
          <input type="checkbox" checked={mostrar} onChange={(e) => setMostrar(e.target.checked)} />
          Mostrar para a mesa
        </label>
        <p className="campo__ajuda">
          {secretaPorPadrao ? 'Use o botão Dados: suas rolagens ficam só com você.' : 'Ligado: as próximas rolagens vão para a mesa.'}
        </p>
        {secretas.length === 0 ? (
          <p className="suave">Nenhuma rolagem secreta ainda.</p>
        ) : (
          <>
            <ol className="historico__lista escudo__secretas">
              {visiveis.map((r, i) => (
                <li key={i} className="historico__item">
                  <span className="historico__texto">
                    <strong>{r.rotulo || r.expressao}</strong>
                    <DetalheDados r={r} />
                  </span>
                  <span className="historico__total numeros">{r.total}</span>
                </li>
              ))}
            </ol>
            {secretas.length > 3 && (
              <button type="button" className="botao botao--fantasma escudo__ver-todas" aria-expanded={todas} onClick={() => setTodas(!todas)}>
                {todas ? 'Ver menos' : `Ver todas (${secretas.length})`}
              </button>
            )}
          </>
        )}
      </section>
    ),
    notas: (
<section className="bloco" aria-labelledby="t-notas-mestre">
        <h2 id="t-notas-mestre">Anotações</h2>
        {escudo.dados ? (
          <CampoNotas
            titulo="Só do mestre"
            ajuda="Ninguém mais vê. Salva ao sair do campo."
            inicial={escudo.dados.texto}
            salvar={(t) => salvarNotasDoMestre(c.id, t)}
          />
        ) : (
          <p className="suave">{escudo.erro || 'Carregando…'}</p>
        )}
      </section>
    ),
  }

  // As duas partes ficam montadas (a que não está à vista só se esconde): trocar de parte não perde o que foi digitado.
  return (
    <div className="escudo">
      <div className="segmentos escudo__partes" role="group" aria-label="Parte do escudo">
        <button type="button" aria-pressed={parte === 'mesa'} onClick={() => escolherParte('mesa')}>
          Mesa
        </button>
        <button type="button" aria-pressed={parte === 'consulta'} onClick={() => escolherParte('consulta')}>
          Consulta
        </button>
      </div>

      <div className="escudo__parte" hidden={parte !== 'mesa'}>
        <div className="escudo__personalizar">
          <button type="button" className="botao botao--fantasma" aria-pressed={personalizando} onClick={() => setPersonalizando(!personalizando)}>
            <Icone nome="ajustes" />
            {personalizando ? 'Pronto' : 'Personalizar'}
          </button>
          {personalizando && <span className="campo__ajuda">Esconda o que não usa e mude a ordem. Vale só neste aparelho.</span>}
        </div>
        {organizacao.ordem.map((id, posicao) => {
          const oculta = organizacao.ocultos.includes(id)
          if (oculta && !personalizando) return null
          const titulo = SECOES.find((x) => x.id === id)!.titulo
          return (
            <div key={id} className={`escudo__secao${oculta ? ' escudo__secao--oculta' : ''}`}>
              {personalizando && (
                <div className="escudo__ajuste" role="group" aria-label={titulo}>
                  <strong>{titulo}</strong>
                  <span className="escudo__ajuste-botoes">
                    <button
                      type="button"
                      className="botao botao--fantasma botao--icone"
                      onClick={() => mudarOrganizacao(moverSecao(organizacao, id, -1))}
                      disabled={posicao === 0}
                      aria-label={`Subir ${titulo}`}
                      title="Subir"
                    >
                      <Icone nome="subir" />
                    </button>
                    <button
                      type="button"
                      className="botao botao--fantasma botao--icone"
                      onClick={() => mudarOrganizacao(moverSecao(organizacao, id, 1))}
                      disabled={posicao === organizacao.ordem.length - 1}
                      aria-label={`Descer ${titulo}`}
                      title="Descer"
                    >
                      <Icone nome="baixar" />
                    </button>
                    <button
                      type="button"
                      className="botao botao--fantasma"
                      aria-pressed={oculta}
                      aria-label={`${oculta ? 'Mostrar' : 'Ocultar'} ${titulo}`}
                      onClick={() => mudarOrganizacao(alternarOculta(organizacao, id))}
                    >
                      <Icone nome="olho" />
                      {oculta ? 'Mostrar' : 'Ocultar'}
                    </button>
                  </span>
                </div>
              )}
              {secoes[id]}
            </div>
          )
        })}
      </div>

      <div className="escudo__parte" hidden={parte !== 'consulta'}>
        {escudo.dados ? <Cartoes c={c} inicial={normalizarCartoes(escudo.dados.cartoes, c.sistema)} /> : <p className="suave">{escudo.erro || 'Carregando…'}</p>}
      </div>
    </div>
  )
}

function Cartoes({ c, inicial }: { c: MinhaCampanha; inicial: Cartao[] }) {
  const [cartoes, setCartoes] = useState(inicial)
  const [editando, setEditando] = useState(false)
  const [restaurando, setRestaurando] = useState(false)
  const [estado, setEstado] = useState('')

  // Uma gravação por vez, sempre da lista mais nova: cliques rápidos não deixam uma versão antiga por último.
  const fila = useRef<{ gravando: boolean; proxima: Cartao[] | null }>({ gravando: false, proxima: null })
  const gravar = async () => {
    const f = fila.current
    if (f.gravando) return
    f.gravando = true
    let erro = ''
    while (f.proxima) {
      const l = f.proxima
      f.proxima = null
      try {
        await salvarCartoes(c.id, l)
        erro = ''
      } catch (e) {
        erro = e instanceof Error ? e.message : 'Não foi possível salvar.'
      }
    }
    f.gravando = false
    setEstado(erro || 'Salvo.')
  }
  const salvar = (l: Cartao[]) => {
    setCartoes(l)
    setEstado('Salvando…')
    fila.current.proxima = l
    void gravar()
  }
  const trocar = (id: string, parte: Partial<Cartao>) => setCartoes((l) => l.map((x) => (x.id === id ? { ...x, ...parte } : x)))
  const visiveis = cartoes.filter((x) => editando || !x.oculto)

  // Cartões padrão que chegaram depois entram uma vez na lista de quem já tinha a sua; apagar um não o traz de volta.
  const chaveNovos = `tomo:escudo-novos:${c.id}`
  const jaVerificou = useRef(false)
  useEffect(() => {
    if (jaVerificou.current) return
    jaVerificou.current = true
    const r = acrescentarNovosPadroes(cartoes, c.sistema, lerLocal<string[]>(chaveNovos, []))
    gravarLocal(chaveNovos, r.oferecidos)
    if (r.mudou) salvar(r.cartoes)
  }, [])

  // Consulta: um cartão aberto por vez (mais até três fixos) e uma busca que mostra só o que bate.
  const chaveFixos = `tomo:escudo-fixos:${c.id}`
  const [fixos, setFixos] = useState<string[]>(() => lerLocal<string[]>(chaveFixos, []))
  const [aberto, setAberto] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const alternarFixo = (id: string) => {
    const novo = fixos.includes(id) ? fixos.filter((x) => x !== id) : [...fixos, id].slice(-3)
    setFixos(novo)
    gravarLocal(chaveFixos, novo)
  }
  const achados = visiveis.map((x) => ({ x, blocos: blocosFiltrados(x, busca) })).filter((r): r is { x: Cartao; blocos: Bloco[] } => r.blocos !== null)

  return (
    <section className="bloco" aria-labelledby="t-cartoes">
      <div className="bloco__cabeca">
        <h2 id="t-cartoes">Consulta rápida</h2>
        <button type="button" className="botao" aria-pressed={editando} onClick={() => setEditando(!editando)}>
          <Icone nome="ajustes" />
          {editando ? 'Pronto' : 'Editar cartões'}
        </button>
      </div>
      {estado && (
        <p className="campo__ajuda" aria-live="polite">
          {estado}
        </p>
      )}
      {!editando && cartoes.length > 0 && (
        <input
          type="search"
          className="escudo__busca"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar regra (ex.: agarrado, cobertura)"
          aria-label="Buscar regra"
        />
      )}
      {cartoes.length === 0 && !editando && (
        <p className="suave">Nenhum cartão. Toque em "Editar cartões" para criar os seus{c.sistema === 'dnd5e' ? ' ou restaurar os padrões' : ''}.</p>
      )}

      {editando ? (
        <div className="escudo__cartoes">
          {visiveis.map((x) => (
            <article key={x.id} className={`escudo__cartao${x.oculto ? ' escudo__cartao--oculto' : ''}`}>
              <>
                <input
                  className="escudo__titulo-edicao"
                  value={x.titulo}
                  aria-label={`Título do cartão ${x.titulo}`}
                  onChange={(e) => trocar(x.id, { titulo: e.target.value })}
                  onBlur={() => salvar(cartoes)}
                />
                <textarea
                  rows={8}
                  value={x.texto}
                  aria-label={`Texto do cartão ${x.titulo}`}
                  onChange={(e) => trocar(x.id, { texto: e.target.value })}
                  onBlur={() => salvar(cartoes)}
                />
                <div className="escudo__acoes">
                  <button
                    type="button"
                    className="botao botao--fantasma botao--icone"
                    onClick={() => salvar(moverCartao(cartoes, x.id, -1))}
                    aria-label={`Subir ${x.titulo}`}
                    title="Subir"
                  >
                    <Icone nome="subir" />
                  </button>
                  <button
                    type="button"
                    className="botao botao--fantasma botao--icone"
                    onClick={() => salvar(moverCartao(cartoes, x.id, 1))}
                    aria-label={`Descer ${x.titulo}`}
                    title="Descer"
                  >
                    <Icone nome="baixar" />
                  </button>
                  <button
                    type="button"
                    className="botao botao--fantasma"
                    aria-pressed={x.oculto}
                    onClick={() => salvar(cartoes.map((y) => (y.id === x.id ? { ...y, oculto: !y.oculto } : y)))}
                  >
                    <Icone nome="olho" />
                    {x.oculto ? 'Mostrar' : 'Ocultar'}
                  </button>
                  <button
                    type="button"
                    className="botao botao--fantasma botao--icone"
                    onClick={() => salvar(cartoes.filter((y) => y.id !== x.id))}
                    aria-label={`Apagar ${x.titulo}`}
                    title="Apagar"
                  >
                    <Icone nome="lixo" />
                  </button>
                </div>
              </>
            </article>
          ))}
        </div>
      ) : (
        <div className="escudo__consulta">
          {busca.trim() && achados.length === 0 && <p className="suave">Nada encontrado para “{busca.trim()}”.</p>}
          {achados.map(({ x, blocos }) => {
            const fixo = fixos.includes(x.id)
            const aberta = busca.trim() !== '' || fixo || aberto === x.id
            return (
              <article key={x.id} className={`escudo__item${aberta ? ' escudo__item--aberto' : ''}`}>
                <div className="escudo__item-cabeca">
                  <h3>
                    <button
                      type="button"
                      className="escudo__item-titulo"
                      aria-expanded={aberta}
                      aria-controls={`cartao-${x.id}`}
                      onClick={() => setAberto(aberto === x.id ? null : x.id)}
                    >
                      {x.titulo}
                      <Icone nome="avancar" tamanho={20} />
                    </button>
                  </h3>
                  <button
                    type="button"
                    className="botao botao--fantasma botao--icone"
                    aria-pressed={fixo}
                    aria-label={`Manter ${x.titulo} aberto`}
                    title={fixo ? 'Soltar' : 'Manter aberto'}
                    onClick={() => alternarFixo(x.id)}
                  >
                    <Icone nome="estrela" preenchido={fixo} />
                  </button>
                </div>
                {aberta && (
                  <div id={`cartao-${x.id}`} className="escudo__item-corpo">
                    <ConteudoDoCartao blocos={blocos} />
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {editando && (
        <div className="acoes">
          <button type="button" className="botao" onClick={() => salvar([...cartoes, novoCartao()])}>
            <Icone nome="mais" />
            Adicionar cartão
          </button>
          {c.sistema === 'dnd5e' && (
            <button type="button" className="botao botao--fantasma" onClick={() => setRestaurando(true)}>
              Restaurar padrão
            </button>
          )}
        </div>
      )}

      <Dialogo
        aberto={restaurando}
        titulo="Restaurar os cartões padrão"
        aoFechar={() => setRestaurando(false)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setRestaurando(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--perigo"
              onClick={() => {
                setRestaurando(false)
                salvar(cartoesPadrao(c.sistema))
              }}
            >
              Restaurar
            </button>
          </>
        }
      >
        <p>Os cartões voltam a ser os padrão do Tomo. Os que você criou ou editou somem.</p>
      </Dialogo>
    </section>
  )
}

function ConteudoDoCartao({ blocos }: { blocos: Bloco[] }) {
  if (!blocos.length) return <p className="suave">Vazio.</p>
  return (
    <>
      {blocos.map((b, i) =>
        b.tipo === 'paragrafo' ? (
          <p key={i}>{b.texto}</p>
        ) : (
          <div key={i} className={`escudo__tabela${b.cabecalho.length >= 3 ? ' escudo__tabela--larga' : ''}`}>
            <table>
              <thead>
                <tr>
                  {b.cabecalho.map((h, j) => (
                    <th key={j} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.linhas.map((l, j) => (
                  <tr key={j}>
                    {l.map((cel, k) => (
                      <td key={k} data-rotulo={b.cabecalho[k]}>
                        {cel}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ),
      )}
    </>
  )
}
