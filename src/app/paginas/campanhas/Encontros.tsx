import { useEffect, useMemo, useState } from 'react'
import { avaliarEncontro, NOME_DA_DIFICULDADE, type Dificuldade } from '../../../combate/dificuldade'
import { mesaDaCampanha, type MembroDaMesa } from '../../../nuvem/campanhas'
import {
  apagarEncontro,
  criarEncontro,
  listarEncontros,
  MAX_QUANTIDADE_POR_CRIATURA,
  salvarEncontro,
  type CriaturaDoEncontro,
  type Encontro,
} from '../../../nuvem/encontros'
import type { Monstro } from '../../../regras/dnd5e/dados/monstros/tipos'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { RetratoDeMonstro } from '../../componentes/IconeDeMonstro'
import { papelDe } from '../../../bestiario/papeis'
import { SeletorDeMonstro } from '../bestiario/Bestiario'

interface Rascunho {
  id: string | null
  nome: string
  criaturas: CriaturaDoEncontro[]
  presentes: string[]
}

const nomeDoMembro = (m: MembroDaMesa) => m.personagem_nome || m.apelido || 'Jogador'
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
const milhar = (n: number) => n.toLocaleString('pt-BR')

/** Aliado do mestre luta ao lado do grupo: não conta no XP nem na dificuldade. */
const ehAliada = (c: CriaturaDoEncontro) => papelDe(c.monstro) === 'aliado'

function resumoDasCriaturas(cs: CriaturaDoEncontro[]) {
  return cs.length ? cs.map((c) => `${c.monstro.nome} × ${c.quantidade}${ehAliada(c) ? ' (aliado)' : ''}`).join(', ') : 'Sem monstros'
}

/** Montador de encontros do mestre: lista de salvos, editor com dificuldade e XP. Mora dentro do combate. */
export function DialogoDeEncontros({
  aberto,
  campanhaId,
  aoFechar,
  aoLevar,
  emAndamento = false,
}: {
  aberto: boolean
  campanhaId: string
  aoFechar: () => void
  aoLevar: (criaturas: CriaturaDoEncontro[], presentes: string[]) => void
  /** Já há um combate aberto: o encontro entra nele, não começa outro. */
  emAndamento?: boolean
}) {
  const [encontros, setEncontros] = useState<Encontro[] | null>(null)
  const [mesa, setMesa] = useState<MembroDaMesa[]>([])
  const [erro, setErro] = useState('')
  const [rascunho, setRascunho] = useState<Rascunho | null>(null)
  const [escolhendo, setEscolhendo] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [levando, setLevando] = useState<Rascunho | null>(null)

  useEffect(() => {
    if (!aberto) return
    let vivo = true
    setErro('')
    Promise.all([listarEncontros(campanhaId), mesaDaCampanha(campanhaId)])
      .then(([lista, membros]) => {
        if (!vivo) return
        setEncontros(lista)
        setMesa(membros)
      })
      .catch((e: Error) => vivo && setErro(e.message))
    return () => {
      vivo = false
    }
  }, [aberto, campanhaId])

  const jogadores = useMemo(() => mesa.filter((m) => m.personagem_id && m.nivel !== null), [mesa])

  function fechar() {
    setRascunho(null)
    setEscolhendo(false)
    setLevando(null)
    aoFechar()
  }

  function novo() {
    setRascunho({ id: null, nome: `Encontro ${(encontros?.length ?? 0) + 1}`, criaturas: [], presentes: jogadores.map((j) => j.usuario) })
  }

  async function salvar() {
    if (!rascunho) return
    setSalvando(true)
    setErro('')
    try {
      const corpo = { nome: rascunho.nome, criaturas: rascunho.criaturas, presentes: rascunho.presentes }
      if (rascunho.id) await salvarEncontro(rascunho.id, corpo)
      else await criarEncontro(campanhaId, corpo)
      setEncontros(await listarEncontros(campanhaId))
      setRascunho(null)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  async function apagar(e: Encontro) {
    setErro('')
    try {
      await apagarEncontro(e.id)
      setEncontros((l) => (l ?? []).filter((x) => x.id !== e.id))
      setRascunho(null)
    } catch (x) {
      setErro((x as Error).message)
    }
  }

  const titulo = escolhendo ? 'Escolher monstro' : levando ? 'Levar ao combate' : rascunho ? 'Encontro' : 'Encontros'

  return (
    <Dialogo
      larga
      aberto={aberto}
      titulo={titulo}
      aoFechar={fechar}
      rodape={
        levando ? (
          <>
            <button type="button" className="botao" onClick={() => setLevando(null)}>
              Voltar
            </button>
            <button
              type="button"
              className="botao botao--primario"
              onClick={() => {
                aoLevar(levando.criaturas, levando.presentes)
                setLevando(null)
                setRascunho(null)
              }}
            >
              {emAndamento ? 'Adicionar ao combate' : 'Começar combate'}
            </button>
          </>
        ) : escolhendo ? (
          <button type="button" className="botao" onClick={() => setEscolhendo(false)}>
            Voltar ao encontro
          </button>
        ) : rascunho ? (
          <>
            <button type="button" className="botao" onClick={() => setRascunho(null)}>
              Voltar
            </button>
            {rascunho.id && (
              <button type="button" className="botao botao--perigo" onClick={() => apagar(encontros!.find((x) => x.id === rascunho.id)!)}>
                Apagar
              </button>
            )}
            <button type="button" className="botao" disabled={salvando} onClick={salvar}>
              Salvar
            </button>
            <button
              type="button"
              className="botao botao--primario"
              disabled={rascunho.criaturas.length === 0}
              onClick={() => setLevando(rascunho)}
            >
              Levar ao combate
            </button>
          </>
        ) : undefined
      }
    >
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      {levando ? (
        <Confirmacao r={levando} jogadores={jogadores} />
      ) : escolhendo ? (
        <SeletorDeMonstro
          paraCombate
          aoEscolher={(m) => {
            setRascunho((r) => (r ? { ...r, criaturas: somar(r.criaturas, m) } : r))
            setEscolhendo(false)
          }}
        />
      ) : rascunho ? (
        <Editor rascunho={rascunho} aoMudar={setRascunho} jogadores={jogadores} aoAdicionar={() => setEscolhendo(true)} />
      ) : (
        <Lista
          encontros={encontros}
          jogadores={jogadores}
          aoNovo={novo}
          aoEditar={(e) => setRascunho({ id: e.id, nome: e.nome, criaturas: e.criaturas, presentes: e.presentes })}
          aoLevar={(e) => setLevando({ id: e.id, nome: e.nome, criaturas: e.criaturas, presentes: e.presentes })}
        />
      )}
    </Dialogo>
  )
}

function somar(cs: CriaturaDoEncontro[], m: Monstro): CriaturaDoEncontro[] {
  const i = cs.findIndex((c) => c.monstro.id === m.id)
  if (i < 0) return [...cs, { monstro: m, quantidade: 1 }]
  return cs.map((c, j) => (j === i ? { ...c, quantidade: Math.min(c.quantidade + 1, MAX_QUANTIDADE_POR_CRIATURA) } : c))
}

function avaliar(niveis: number[], criaturas: CriaturaDoEncontro[]) {
  return avaliarEncontro(
    niveis,
    criaturas.filter((c) => !ehAliada(c)).map((c) => ({ xp: c.monstro.xp, quantidade: c.quantidade })),
  )
}

function Lista({
  encontros,
  jogadores,
  aoNovo,
  aoEditar,
  aoLevar,
}: {
  encontros: Encontro[] | null
  jogadores: MembroDaMesa[]
  aoNovo: () => void
  aoEditar: (e: Encontro) => void
  aoLevar: (e: Encontro) => void
}) {
  return (
    <div className="encontros">
      <div className="encontros__topo">
        <button type="button" className="botao botao--primario" onClick={aoNovo}>
          <Icone nome="mais" />
          Novo encontro
        </button>
      </div>
      {encontros === null ? (
        <p className="suave">Carregando…</p>
      ) : encontros.length === 0 ? (
        <p className="suave">Nenhum encontro salvo.</p>
      ) : (
        <ul className="encontros__lista">
          {encontros.map((e) => {
            const niveis = jogadores.filter((j) => e.presentes.includes(j.usuario)).map((j) => j.nivel!)
            const r = avaliar(niveis, e.criaturas)
            return (
              <li key={e.id} className="encontros__cartao">
                <div className="encontros__titulo">
                  <h3>{e.nome}</h3>
                  {niveis.length > 0 && <Selo d={r.dificuldade} />}
                </div>
                <p className="suave">{resumoDasCriaturas(e.criaturas)}</p>
                <p className="suave numeros">
                  {milhar(r.xpAjustado)} XP ajustado · {plural(niveis.length, 'jogador', 'jogadores')}
                </p>
                <div className="encontros__acoes">
                  <button
                    type="button"
                    className="botao botao--primario"
                    disabled={e.criaturas.length === 0}
                    onClick={() => aoLevar(e)}
                    aria-label={`Levar ${e.nome} ao combate`}
                  >
                    Levar ao combate
                  </button>
                  <button type="button" className="botao" onClick={() => aoEditar(e)} aria-label={`Editar ${e.nome}`}>
                    Editar
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function Confirmacao({ r, jogadores }: { r: Rascunho; jogadores: MembroDaMesa[] }) {
  const presentes = jogadores.filter((j) => r.presentes.includes(j.usuario))
  const soma = (cs: CriaturaDoEncontro[]) => cs.reduce((t, c) => t + c.quantidade, 0)
  const inimigos = r.criaturas.filter((c) => !ehAliada(c))
  const aliados = r.criaturas.filter(ehAliada)
  return (
    <div className="encontros">
      <p>
        <b>{r.nome}</b> entra no combate com:
      </p>
      <ul className="encontros__confirma">
        {inimigos.length > 0 && (
          <li>
            <b>{plural(soma(inimigos), 'monstro', 'monstros')}</b>
            <span className="suave">{resumoDasCriaturas(inimigos)} · PV rolados pelos dados de vida</span>
          </li>
        )}
        {aliados.length > 0 && (
          <li>
            <b>{plural(soma(aliados), 'aliado', 'aliados')}</b>
            <span className="suave">{resumoDasCriaturas(aliados).replaceAll(' (aliado)', '')} · PV rolados, vida visível à mesa</span>
          </li>
        )}
        <li>
          <b>{plural(presentes.length, 'jogador', 'jogadores')}</b>
          <span className="suave">{presentes.map(nomeDoMembro).join(', ') || 'Nenhum'}</span>
        </li>
        <li>
          <b>Iniciativa</b>
          <span className="suave">Os monstros rolam agora, em segredo; os jogadores rolam na ficha.</span>
        </li>
      </ul>
    </div>
  )
}

function Selo({ d }: { d: Dificuldade }) {
  return <span className={`encontros__selo encontros__selo--${d}`}>{NOME_DA_DIFICULDADE[d]}</span>
}

function Editor({
  rascunho,
  aoMudar,
  jogadores,
  aoAdicionar,
}: {
  rascunho: Rascunho
  aoMudar: (r: Rascunho) => void
  jogadores: MembroDaMesa[]
  aoAdicionar: () => void
}) {
  const presentes = jogadores.filter((j) => rascunho.presentes.includes(j.usuario))
  const r = avaliar(
    presentes.map((j) => j.nivel!),
    rascunho.criaturas,
  )
  const { limiares } = r
  const teto = Math.max(limiares.mortal * 1.25, r.xpAjustado * 1.05, 1)
  const pct = (n: number) => `${Math.min((n / teto) * 100, 100)}%`
  const trocar = (usuario: string) =>
    aoMudar({
      ...rascunho,
      presentes: rascunho.presentes.includes(usuario) ? rascunho.presentes.filter((x) => x !== usuario) : [...rascunho.presentes, usuario],
    })
  const mudarQtd = (id: string, delta: number) =>
    aoMudar({
      ...rascunho,
      criaturas: rascunho.criaturas.map((c) =>
        c.monstro.id === id ? { ...c, quantidade: Math.min(Math.max(c.quantidade + delta, 1), MAX_QUANTIDADE_POR_CRIATURA) } : c,
      ),
    })

  return (
    <div className="encontros">
      <label className="campo">
        <span className="rotulo">Nome</span>
        <input value={rascunho.nome} maxLength={80} onChange={(e) => aoMudar({ ...rascunho, nome: e.target.value })} />
      </label>

      <section aria-label="Quem está na sessão">
        <p className="rotulo">Quem está na sessão</p>
        {jogadores.length === 0 ? (
          <p className="suave">Nenhum jogador com ficha vinculada.</p>
        ) : (
          <div className="encontros__pilulas">
            {jogadores.map((j) => (
              <button
                key={j.usuario}
                type="button"
                className="encontros__pilula"
                aria-pressed={rascunho.presentes.includes(j.usuario)}
                onClick={() => trocar(j.usuario)}
              >
                {nomeDoMembro(j)} <small>nível {j.nivel}</small>
              </button>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Monstros">
        <p className="rotulo">Monstros</p>
        <ul className="encontros__monstros">
          {rascunho.criaturas.map((c) => (
            <li key={c.monstro.id}>
              <RetratoDeMonstro foto={c.monstro.foto} tipo={c.monstro.tipo} nome={c.monstro.nome} tamanho={44} />
              <div className="encontros__nome">
                <b>{c.monstro.nome}</b>
                <span className="suave">
                  {ehAliada(c) ? 'Aliado · não conta na dificuldade' : `ND ${c.monstro.nd} · ${milhar(c.monstro.xp)} XP cada`}
                </span>
              </div>
              <div className="encontros__qtd" role="group" aria-label={`Quantidade de ${c.monstro.nome}`}>
                <button type="button" aria-label={`Menos ${c.monstro.nome}`} disabled={c.quantidade <= 1} onClick={() => mudarQtd(c.monstro.id, -1)}>
                  −
                </button>
                <output className="numeros">{c.quantidade}</output>
                <button
                  type="button"
                  aria-label={`Mais ${c.monstro.nome}`}
                  disabled={c.quantidade >= MAX_QUANTIDADE_POR_CRIATURA}
                  onClick={() => mudarQtd(c.monstro.id, 1)}
                >
                  +
                </button>
              </div>
              <span className="encontros__xp numeros">{ehAliada(c) ? '—' : `${milhar(c.monstro.xp * c.quantidade)} XP`}</span>
              <button
                type="button"
                className="botao botao--fantasma"
                aria-label={`Remover ${c.monstro.nome}`}
                onClick={() => aoMudar({ ...rascunho, criaturas: rascunho.criaturas.filter((x) => x.monstro.id !== c.monstro.id) })}
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="botao" onClick={aoAdicionar}>
          <Icone nome="mais" />
          Monstro
        </button>
      </section>

      <section className="encontros__medidor" aria-label="Dificuldade">
        <p className="rotulo">Dificuldade</p>
        <div className="encontros__veredito">
          {presentes.length > 0 ? <Selo d={r.dificuldade} /> : <span className="encontros__selo">Sem jogadores</span>}
          <span className="suave numeros">
            {milhar(r.xpAjustado)} XP ajustado para {plural(presentes.length, 'jogador', 'jogadores')}
          </span>
        </div>
        {presentes.length > 0 && (
          <>
            <div className="encontros__barra" role="img" aria-label={`${NOME_DA_DIFICULDADE[r.dificuldade]}: ${r.xpAjustado} de ${limiares.mortal} XP para mortal`}>
              <span className="encontros__faixa encontros__faixa--facil" style={{ width: pct(limiares.medio) }} />
              <span className="encontros__faixa encontros__faixa--medio" style={{ width: `calc(${pct(limiares.dificil)} - ${pct(limiares.medio)})` }} />
              <span className="encontros__faixa encontros__faixa--dificil" style={{ width: `calc(${pct(limiares.mortal)} - ${pct(limiares.dificil)})` }} />
              <span className="encontros__faixa encontros__faixa--mortal" style={{ flex: 1 }} />
              <i className="encontros__marca" style={{ left: pct(r.xpAjustado) }} />
            </div>
            <div className="encontros__legenda numeros">
              <span>Fácil {milhar(limiares.facil)}</span>
              <span>Médio {milhar(limiares.medio)}</span>
              <span>Difícil {milhar(limiares.dificil)}</span>
              <span>Mortal {milhar(limiares.mortal)}</span>
            </div>
          </>
        )}
        {r.xpBase > 0 && (
          <p className="suave numeros">
            XP base {milhar(r.xpBase)} × {String(r.multiplicador).replace('.', ',')} = {milhar(r.xpAjustado)}.
            {presentes.length > 0 && ` Cada jogador ganha ${milhar(r.xpPorJogador)} XP se todos caírem.`}
          </p>
        )}
      </section>
    </div>
  )
}
