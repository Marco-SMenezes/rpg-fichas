import { SeloEdicao } from '../../../componentes/SeloEdicao'
import { useMemo, useState } from 'react'
import { NOME_ATRIBUTO } from '../../../../regras/dnd5e/dados/atributos'
import { MAGIA_POR_ID } from '../../../../regras/dnd5e/dados/magias'
import { LIBERAR_MAGIAS } from '../../../../regras/dnd5e/campanha'
import { filtrarPorLivros, siglaDaPagina } from '../../../../regras/dnd5e/livros'
import {
  circulosDeArcana,
  concluirEdicaoDeMagias,
  ehDaArcana,
  excessos,
  limiteDoGrimorio,
  temGrimorio,
  motivoParaDesmarcar,
  motivoParaMarcar,
  motivoParaPreparar,
  type ContextoDeMagias,
  limitesPorCirculo,
} from '../../../../regras/dnd5e/motor/travas'
import { temLiberacao } from '../../../../regras/liberacoes'
import {
  alternarMagia,
  alternarPreparada,
  contagemDeMagias,
  daListaDoPersonagem,
  limitesDeMagia,
  magiasDisponiveis,
  magiasDoPersonagem,
  magiasDeTalentos,
  magiasSempre,
  segredosMagicos,
  type MagiaDeTalento,
} from '../../../../regras/dnd5e/motor/magias'
import { gastarEspaco, iniciarConcentracao, magiasTravadas, motivoParaNaoConjurar, usarRecurso } from '../../../../regras/dnd5e/motor/progressao'
import { mecanicasRaciais } from '../../../../regras/dnd5e/motor/ficha'
import type { Atributo, Magia, Personagem } from '../../../../regras/dnd5e/tipos'
import { sinal } from '../../../../rolagem/rolagem'
import { Confirmar } from '../../../componentes/Confirmar'
import { Dialogo } from '../../../componentes/Dialogo'
import { Icone } from '../../../componentes/Icone'
import type { PropsBloco } from '../contexto'
import { useRegrasDaCampanha } from '../useRegrasDaCampanha'
import { useLivrosDaFicha } from '../../../livros'
import { CopiarMagia } from './CopiarMagia'
import { LancarMagia, temEfeito } from './LancarMagia'

/** Minúsculas e sem acentos, para a busca achar "bencao" em "Bênção". */
const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

const NOME_NIVEL = (n: number) => (n === 0 ? 'Truques' : `${n}º círculo`)

/** Nível do personagem em que a magia entrou na ficha. Fichas de antes das travas de regra não guardam: aí não aparece nada. */
function AprendidaNo({ p, id }: { p: Personagem; id: string }) {
  const n = p.magias.find((x) => x.id === id)?.aprendidaNo
  if (!n) return null
  return (
    <span className="numeros" title="Nível do personagem quando a magia entrou na ficha">
      aprendida no nível {n}
    </span>
  )
}

export function Etiquetas({ m }: { m: Magia }) {
  return (
    <>
      <SeloEdicao item={m} />
      <span className="magia__etiquetas">
        {m.concentracao && <span>Concentração</span>}
        {m.ritual && <span>Ritual</span>}
      </span>
    </>
  )
}

/** Conjuração: CD, ataque, espaços e a lista de magias do personagem. */
export function BlocoConjuracao(props: PropsBloco) {
  return <>{props.f.conjuracao ? <ConjuracaoDaClasse {...props} /> : <MagiasDeTalento {...props} />}</>
}

/** Atributo, CD e ataque das magias que um talento (ou a espécie) dá. */
function numerosDoTalento(x: MagiaDeTalento, f: PropsBloco['f']) {
  if (!x.atributo) return null
  const ataque = f.proficiencia + f.atributos[x.atributo].modificador
  return { atributo: x.atributo, cd: 8 + ataque, ataque }
}

/** Uma magia de talento ou da espécie. `comOrigem` é a linha solta na lista da classe, que precisa dizer de onde vem. */
function LinhaDeTalento({
  x,
  comOrigem,
  aberta,
  setAberta,
  p,
  f,
  atualizar,
}: PropsBloco & { x: MagiaDeTalento; comOrigem?: boolean; aberta: string | null; setAberta: (chave: string | null) => void }) {
  const [rolando, setRolando] = useState(false)
  const chave = `talento-${x.talento}-${x.magia.id}`
  const recurso = x.recursoId ? f.recursos.find((r) => r.id === x.recursoId) : undefined
  const esgotado = !!recurso && recurso.maximo !== null && recurso.gastos >= recurso.maximo
  const n = numerosDoTalento(x, f)
  const rola = x.uso === 'truque' && !!n && temEfeito(x.magia)
  const outroAtributo = comOrigem && n && n.atributo !== f.conjuracao?.atributo

  // Uso grátis gasto: algumas magias de espécie ainda saem com o menor espaço livre que as comporta.
  const espaco =
    esgotado && x.comEspaco
      ? (f.conjuracao?.espacos.findIndex((total, i) => i + 1 >= x.magia.nivel && total > (p.estado.espacosGastos[i] ?? 0)) ?? -1) + 1
      : 0

  const conjurar = () => {
    let novo = p
    if (espaco) novo = gastarEspaco(p, espaco, 1)
    else if (x.uso === 'diaria' && x.recursoId) novo = usarRecurso(novo, x.recursoId, 1)
    if (x.magia.concentracao) novo = iniciarConcentracao(novo, x.magia.id)
    atualizar(novo)
  }

  return (
    <>
      <div className="magia__linha">
        <button type="button" className="magia__nome" aria-expanded={aberta === chave} onClick={() => setAberta(aberta === chave ? null : chave)}>
          {x.magia.nome} {!comOrigem && <span className="suave">{x.magia.nivel === 0 ? 'truque' : `${x.magia.nivel}º`}</span>}{' '}
          <Etiquetas m={x.magia} />
          <span className="magia__extra">
            {comOrigem && <span>{x.talento}</span>}
            {(!comOrigem || x.uso !== 'truque') && (
              <span>{x.uso === 'truque' ? 'à vontade' : x.uso === 'diaria' ? `1/descanso ${recurso?.recarga === 'curto' ? 'curto ou longo' : 'longo'}` : 'só ritual'}</span>
            )}
            {outroAtributo && (
              <span>
                CD {n.cd} · ataque {sinal(n.ataque)}
              </span>
            )}
          </span>
        </button>
        {rola ? (
          <button
            type="button"
            className="botao botao--fantasma magia__conjurar"
            onClick={() => setRolando(true)}
            disabled={!!motivoParaNaoConjurar(p)}
          >
            Rolar
          </button>
        ) : (
          (x.uso !== 'truque' || x.magia.concentracao) && (
            <button
              type="button"
              className="botao botao--fantasma magia__conjurar"
              onClick={conjurar}
              disabled={(esgotado && !espaco) || !!motivoParaNaoConjurar(p)}
            >
              {x.uso === 'ritual' ? 'Como ritual' : espaco ? `Gastar espaço de ${espaco}º` : esgotado ? 'Usada' : 'Conjurar'}
            </button>
          )
        )}
      </div>
      {aberta === chave && <DetalheMagia m={x.magia} />}
      {rola && (
        // O truque rola com o atributo do talento, que pode não ser o da classe (ou não haver classe conjuradora).
        <LancarMagia
          magia={rolando ? x.magia : null}
          p={p}
          f={{ ...f, conjuracao: { ...n, espacos: [] } as unknown as PropsBloco['f']['conjuracao'] }}
          atualizar={atualizar}
          aoFechar={() => setRolando(false)}
        />
      )}
    </>
  )
}

/** Atributo de conjuração da espécie, quando ela deixa escolher. */
function ConjuracaoDaEspecie({ p, atualizar }: PropsBloco) {
  const racial = mecanicasRaciais(p)
  const opcoes = Array.from(new Set([racial.raca, ...(racial.subraca ? [racial.subraca] : [])].flatMap((x) => x.conjuracao ?? [])))
  if (opcoes.length < 2) return null
  const escolher = (a: string) =>
    atualizar({
      ...p,
      escolhasRaciais: {
        ...(p.escolhasRaciais ?? { aumentos: [], pericias: [], ferramenta: '', ancestral: '' }),
        conjuracao: (a || undefined) as Atributo | undefined,
      },
    })
  // Já escolhido é parte da montagem da ficha: some no modo de jogo.
  return (
    <label className={racial.conjuracao ? 'campo so-edicao' : 'campo'}>
      <span className="rotulo">Atributo de conjuração da espécie</span>
      <select value={racial.conjuracao ?? ''} onChange={(e) => escolher(e.target.value)}>
        <option value="">Escolha um atributo</option>
        {opcoes.map((a) => (
          <option key={a} value={a}>
            {NOME_ATRIBUTO[a]}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Quem não conjura pela classe vê as magias de talentos e da espécie num quadro próprio. */
function MagiasDeTalento(props: PropsBloco) {
  const [aberta, setAberta] = useState<string | null>(null)
  const lista = magiasDeTalentos(props.p)
  if (lista.length === 0) return null
  const grupos = Array.from(new Set(lista.map((x) => x.talento)))

  return (
    <section className="magias-talento" aria-labelledby="t-magias-talento">
      <h3 id="t-magias-talento">Magias de talentos e da espécie</h3>
      <ConjuracaoDaEspecie {...props} />
      {grupos.map((nome) => {
        const doTalento = lista.filter((x) => x.talento === nome)
        const n = numerosDoTalento(doTalento[0]!, props.f)
        return (
          <div key={nome} className="magias-talento__grupo">
            <p className="rotulo numeros">
              {nome}
              {n && ` · ${NOME_ATRIBUTO[n.atributo]} · CD ${n.cd} · ataque ${sinal(n.ataque)}`}
            </p>
            <ul className="magias">
              {doTalento.map((x) => (
                <li key={x.magia.id} className="magia">
                  <LinhaDeTalento {...props} x={x} aberta={aberta} setAberta={setAberta} />
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      <p className="campo__ajuda">
        A magia diária volta no descanso indicado nela (veja em Recursos de classe). Ritual leva 10 minutos a mais e não gasta espaço.
      </p>
    </section>
  )
}

function ConjuracaoDaClasse(props: PropsBloco) {
  const { p, f, atualizar } = props
  /** As magias de quando a janela de escolha abriu (null = fechada): o que for marcado depois ainda se desfaz. */
  const [base, setBase] = useState<Personagem['magias'] | null>(null)
  const [aberta, setAberta] = useState<string | null>(null)
  /** Nível do espaço gasto que se quer devolver (pede confirmação), ou null. */
  const [devolver, setDevolver] = useState<number | null>(null)
  /** Magia com números (ataque, dano, cura) aberta na janela de conjurar e rolar. */
  const [lancando, setLancando] = useState<Magia | null>(null)
  const c = f.conjuracao!
  const semAcao = motivoParaNaoConjurar(p)
  const minhas = magiasDoPersonagem(p)
  // As de talentos e da espécie entram na mesma lista, no círculo delas, sem contar nos limites da classe.
  const dosTalentos = magiasDeTalentos(p)
  const truquesExtras = dosTalentos.filter((x) => x.magia.nivel === 0).length
  // Magia de círculo escolhida na classe que a espécie ou um talento também dá: uma linha só (quem não prepara),
  // com o uso grátis e, depois dele, o espaço de magia.
  const repetidas = new Set(
    limitesDeMagia(p).preparadas === null ? minhas.filter((m) => m.nivel > 0 && dosTalentos.some((x) => x.magia.id === m.id)).map((m) => m.id) : [],
  )
  const linhas = [
    ...minhas.filter((m) => !repetidas.has(m.id)).map((m) => ({ m, talento: undefined as MagiaDeTalento | undefined })),
    ...dosTalentos.map((x) => ({ m: { ...x.magia, preparada: true }, talento: repetidas.has(x.magia.id) ? { ...x, comEspaco: true } : x })),
  ].sort((a, b) => a.m.nivel - b.m.nivel)
  const limites = limitesDeMagia(p)
  const conta = contagemDeMagias(p)
  const preparaDaLista = limites.preparadas !== null
  const grimorio = limiteDoGrimorio(p)
  const arcanas = circulosDeArcana(p).length
  const liberado = temLiberacao(p, LIBERAR_MAGIAS)
  const semVagaDePreparo = minhas.map((m) => motivoParaPreparar(p, m.id)).find(Boolean)

  /** O recurso que paga a magia da Arcana Mística (uma por descanso longo, sem espaço). */
  const recursoDaArcana = (m: Magia) => (ehDaArcana(p, m) ? f.recursos.find((r) => r.id === `arcana-${m.nivel}`) : undefined)

  const conjurar = (m: Magia) => {
    const arcana = recursoDaArcana(m)
    if (arcana) {
      const gasto = usarRecurso(p, arcana.id, 1)
      return atualizar(m.concentracao ? iniciarConcentracao(gasto, m.id) : gasto)
    }
    // Truque não gasta espaço; só marca a concentração, se houver.
    if (m.nivel === 0) {
      if (m.concentracao) atualizar(iniciarConcentracao(p, m.id))
      return
    }
    // gasta o menor espaço disponível do nível da magia ou acima
    for (let n = m.nivel; n <= c.espacos.length; n++) {
      const livres = (c.espacos[n - 1] ?? 0) - (p.estado.espacosGastos[n - 1] ?? 0)
      if (livres > 0) {
        const gasto = gastarEspaco(p, n, 1)
        // Magia de concentração passa a ser a concentração atual (e encerra a anterior).
        return atualizar(m.concentracao ? iniciarConcentracao(gasto, m.id) : gasto)
      }
    }
  }

  /** Magia com números abre a janela de conjurar e rolar (lá, a da Arcana Mística gasta o recurso, sem escolher espaço). */
  const abrirOuConjurar = (m: Magia) => (temEfeito(m) ? setLancando(m) : conjurar(m))

  return (
    <>
      {semAcao && (
        <p className="aviso" role="status">
          {semAcao}
        </p>
      )}
      <LancarMagia magia={lancando} p={p} f={f} atualizar={atualizar} aoFechar={() => setLancando(null)} />
      <dl className="destaques destaques--palavra numeros">
        <div>
          <dt className="rotulo">Atributo</dt>
          <dd className="destaques__palavra">{NOME_ATRIBUTO[c.atributo]}</dd>
        </div>
        <div>
          <dt className="rotulo">CD</dt>
          <dd>{c.cd}</dd>
        </div>
        <div>
          <dt className="rotulo">Ataque</dt>
          <dd>{sinal(c.ataque)}</dd>
        </div>
      </dl>

      {c.espacos.length > 0 ? (
        <ul className="espacos">
          {c.espacos.map((total, i) => {
            const gastos = p.estado.espacosGastos[i] ?? 0
            if (total === 0) return null
            return (
              <li key={i}>
                <span className="rotulo">{i + 1}º círculo</span>
                <span className="espacos__marcas">
                  {Array.from({ length: total }, (_, j) => (
                    <button
                      key={j}
                      type="button"
                      className={`espaco ${j < gastos ? 'espaco--gasto' : ''}`}
                      aria-label={`Espaço ${j + 1} de ${i + 1}º círculo, ${j < gastos ? 'gasto' : 'disponível'}`}
                      onClick={() => (j < gastos ? setDevolver(i + 1) : atualizar(gastarEspaco(p, i + 1, 1)))}
                    />
                  ))}
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="suave">Ainda sem espaços de magia neste nível.</p>
      )}

      <Confirmar
        aberto={devolver !== null}
        titulo="Devolver o espaço de magia?"
        acao="Devolver"
        aoConfirmar={() => atualizar(gastarEspaco(p, devolver!, -1))}
        aoFechar={() => setDevolver(null)}
      />

      <div className="contagem-magias numeros">
        {limites.truques !== null && (
          <span className={conta.truques > limites.truques ? 'excedido' : ''}>
            Truques {conta.truques}/{limites.truques}
            {truquesExtras > 0 && ` (+${truquesExtras} à parte)`}
          </span>
        )}
        {limites.conhecidas !== null && (
          <span className={conta.conhecidas > limites.conhecidas ? 'excedido' : ''}>
            Conhecidas {conta.conhecidas}/{limites.conhecidas}
          </span>
        )}
        {preparaDaLista && (
          <span className={conta.preparadas > limites.preparadas! ? 'excedido' : ''}>
            Preparadas {conta.preparadas}/{limites.preparadas}
          </span>
        )}
        {grimorio !== null && (
          <span className={conta.grimorio > grimorio ? 'excedido' : ''}>
            Grimório {conta.grimorio}/{grimorio}
          </span>
        )}
        {arcanas > 0 && (
          <span className={conta.arcana > arcanas ? 'excedido' : ''}>
            Arcana {conta.arcana}/{arcanas}
          </span>
        )}
      </div>

      {excessos(p).map((frase) => (
        <p key={frase} className="aviso">
          {frase}
        </p>
      ))}
      {liberado && (
        <div className="nota">
          <p>O mestre liberou editar as magias.</p>
          <button type="button" className="botao so-edicao" onClick={() => atualizar(concluirEdicaoDeMagias(p))}>
            Concluir edição
          </button>
        </div>
      )}
      {preparaDaLista && semVagaDePreparo && <p className="campo__ajuda">{semVagaDePreparo}</p>}

      {magiasSempre(p).length > 0 && (
        <details className="magias-sempre">
          <summary className="rotulo">Sempre preparadas ({magiasSempre(p).length}), não contam no limite</summary>
          <ul className="magias">
            {magiasSempre(p).map((m) => (
              <li key={m.id} className="magia">
                <div className="magia__linha">
                  <button
                    type="button"
                    className="magia__nome"
                    aria-expanded={aberta === `sempre-${m.id}`}
                    onClick={() => setAberta(aberta === `sempre-${m.id}` ? null : `sempre-${m.id}`)}
                  >
                    {m.nome} <span className="suave">{m.nivel === 0 ? 'truque' : `${m.nivel}º`}</span> <Etiquetas m={m} />
                  </button>
                  {m.nivel > 0 && (
                    <button type="button" className="botao botao--fantasma magia__conjurar" onClick={() => abrirOuConjurar(m)} disabled={!!semAcao}>
                      Conjurar
                    </button>
                  )}
                </div>
                {aberta === `sempre-${m.id}` && <DetalheMagia m={m} />}
              </li>
            ))}
          </ul>
        </details>
      )}

      <ConjuracaoDaEspecie {...props} />
      {linhas.length === 0 ? (
        <p className="suave">Nenhuma magia escolhida.</p>
      ) : (
        <ul className="magias">
          {linhas.map(({ m, talento }, i) => {
            const grupo = (i === 0 || linhas[i - 1]!.m.nivel !== m.nivel) && <h3 className="rotulo magia__grupo">{NOME_NIVEL(m.nivel)}</h3>
            if (talento) {
              return (
                <li key={`talento-${talento.talento}-${m.id}`} className="magia">
                  {grupo}
                  <LinhaDeTalento {...props} x={talento} comOrigem aberta={aberta} setAberta={setAberta} />
                </li>
              )
            }
            const arcana = recursoDaArcana(m)
            const usada = !!arcana && arcana.gastos >= (arcana.maximo ?? Infinity)
            const prepara = preparaDaLista && m.nivel > 0 && !ehDaArcana(p, m)
            return (
              <li key={m.id} className="magia">
                {grupo}
                <div className="magia__linha">
                  {prepara && (
                    <input
                      type="checkbox"
                      checked={m.preparada}
                      disabled={motivoParaPreparar(p, m.id) !== null}
                      onChange={() => atualizar(alternarPreparada(p, m.id))}
                      aria-label={`${m.nome} preparada`}
                      className="magia__preparada"
                    />
                  )}
                  <button
                    type="button"
                    className="magia__nome"
                    aria-expanded={aberta === m.id}
                    onClick={() => setAberta(aberta === m.id ? null : m.id)}
                  >
                    {m.nome} <Etiquetas m={m} />
                    <span className="magia__extra">
                      <AprendidaNo p={p} id={m.id} />
                    </span>
                  </button>
                  {m.nivel > 0 && (
                    <button
                      type="button"
                      className="botao botao--fantasma magia__conjurar"
                      onClick={() => abrirOuConjurar(m)}
                      disabled={usada || (prepara && !m.preparada) || !!semAcao}
                    >
                      {usada ? 'Usada' : 'Conjurar'}
                    </button>
                  )}
                  {m.nivel === 0 && temEfeito(m) && (
                    <button type="button" className="botao botao--fantasma magia__conjurar" onClick={() => setLancando(m)} disabled={!!semAcao}>
                      Rolar
                    </button>
                  )}
                </div>
                {aberta === m.id && <DetalheMagia m={m} />}
              </li>
            )
          })}
        </ul>
      )}
      <button type="button" className="botao so-edicao" onClick={() => setBase(p.magias)}>
        <Icone nome="mais" />
        Escolher magias
      </button>
      {temGrimorio(p) && <CopiarMagia p={p} atualizar={atualizar} />}
      <DialogoMagias base={base} aoFechar={() => setBase(null)} p={p} atualizar={atualizar} />
    </>
  )
}

export function DetalheMagia({ m }: { m: Magia }) {
  return (
    <div className="magia__detalhe">
      <p>{m.resumo}</p>
      <dl className="definicoes definicoes--curtas">
        <dt>Tempo</dt>
        <dd>{m.tempo}</dd>
        <dt>Alcance</dt>
        <dd>{m.alcance}</dd>
        <dt>Componentes</dt>
        <dd>{m.componentes}</dd>
        <dt>Duração</dt>
        <dd>{m.duracao}</dd>
      </dl>
      <p className="suave">
        {m.escola[0]!.toUpperCase() + m.escola.slice(1)}
        {m.ritual ? ', ritual' : ''} · {siglaDaPagina(m)}
      </p>
    </div>
  )
}

function DialogoMagias({
  base,
  aoFechar,
  p,
  atualizar,
}: Pick<PropsBloco, 'p' | 'atualizar'> & { base: Personagem['magias'] | null; aoFechar: () => void }) {
  return (
    <Dialogo aberto={base !== null} titulo="Escolher magias" aoFechar={aoFechar}>
      <SeletorDeMagias
        p={p}
        aoMudar={atualizar}
        contexto={{ tipo: 'ficha', base: base ?? p.magias }}
        travadas={magiasTravadas(p.classeId, p.subclasseId, p.nivel, p.escolhasDeClasse)}
      />
    </Dialogo>
  )
}

/** Na criação de quem tem grimório: das magias já escolhidas, quais ficam preparadas. */
export function SeletorDePreparadas({ p, aoMudar }: { p: Personagem; aoMudar: (novo: Personagem) => void }) {
  const [aberta, setAberta] = useState<string | null>(null)
  const max = limitesDeMagia(p).preparadas
  const linhas = magiasDoPersonagem(p)
    .filter((m) => m.nivel > 0 && !ehDaArcana(p, m))
    .map((m) => ({ m, motivo: motivoParaPreparar(p, m.id) }))
  const motivo = linhas.find((x) => x.motivo)?.motivo

  return (
    <>
      <p className="suave numeros magias__contagem">
        Preparadas {contagemDeMagias(p).preparadas}/{max}
      </p>
      {motivo && <p className="campo__ajuda">{motivo}</p>}
      <ul className="magias">
        {linhas.map(({ m, motivo }) => (
          <li key={m.id} className="magia">
            <div className="magia__linha">
              <input
                type="checkbox"
                checked={m.preparada}
                disabled={motivo !== null}
                title={motivo ?? undefined}
                onChange={() => aoMudar(alternarPreparada(p, m.id))}
                aria-label={`Preparar ${m.nome}`}
                className="magia__preparada"
              />
              <button type="button" className="magia__nome" aria-expanded={aberta === m.id} onClick={() => setAberta(aberta === m.id ? null : m.id)}>
                {m.nome} <span className="suave">{`${m.nivel}º`}</span> <Etiquetas m={m} />
              </button>
            </div>
            {aberta === m.id && <DetalheMagia m={m} />}
          </li>
        ))}
      </ul>
    </>
  )
}

/** A escolha de magias (contadores, busca, níveis e lista), sem moldura: serve no diálogo da ficha, na criação e ao subir de nível. */
export function SeletorDeMagias({
  p,
  aoMudar,
  contexto,
  travadas = {},
}: {
  p: Personagem
  aoMudar: (novo: Personagem) => void
  /** De onde a escolha vem (criação, ficha ou subida de nível): decide o que pode entrar e sair. */
  contexto: ContextoDeMagias
  /** Magias que não podem ser desmarcadas porque uma escolha de classe as exige (id da magia → nome da opção). */
  travadas?: Record<string, string>
}) {
  const [busca, setBusca] = useState('')
  const [nivel, setNivel] = useState<number | 'todos' | 'escolhidas'>('todos')
  const [aberta, setAberta] = useState<string | null>(null)
  const [outrasClasses, setOutrasClasses] = useState(false)
  const segredos = segredosMagicos(p)
  const ativos = useLivrosDaFicha(p, useRegrasDaCampanha(p.id, false).opcoes)
  const disponiveis = useMemo(() => filtrarPorLivros(magiasDisponiveis(p, outrasClasses), ativos), [p, outrasClasses, ativos])
  const niveis = Array.from(new Set(disponiveis.map((m) => m.nivel))).sort((a, b) => a - b)
  const tem = new Set(p.magias.map((x) => x.id))
  const termo = semAcento(busca.trim())
  // As que a ficha já tem aparecem sempre, mesmo fora da lista de agora: é daqui que o excesso sai.
  const foraDaLista = p.magias.flatMap((x) => (disponiveis.some((m) => m.id === x.id) ? [] : (MAGIA_POR_ID[x.id] ?? [])))
  const todas = foraDaLista.length ? [...disponiveis, ...foraDaLista].sort((a, b) => a.nivel - b.nivel) : disponiveis
  const lista = todas.filter(
    (m) =>
      (nivel === 'todos' || (nivel === 'escolhidas' ? tem.has(m.id) : m.nivel === nivel)) &&
      (!termo || semAcento(m.nome).includes(termo) || semAcento(m.resumo).includes(termo)),
  )
  const limites = limitesDeMagia(p)
  const conta = contagemDeMagias(p)
  const grimorio = limiteDoGrimorio(p)
  const arcanas = circulosDeArcana(p).length
  // Só os círculos em que o caminho dos níveis aperta: quem prepara da lista inteira não tem nenhum.
  const totalPorNivel = grimorio ?? limites.conhecidas ?? 0
  const porCirculo = limitesPorCirculo(p).filter((x) => x.maximo < totalPorNivel)
  const linhas = lista.map((m) => {
    const marcada = tem.has(m.id)
    const exigida = marcada ? travadas[m.id] : undefined
    const motivo = marcada ? (exigida ? `Exigida por ${exigida}.` : motivoParaDesmarcar(p, m.id, contexto)) : motivoParaMarcar(p, m.id, contexto)
    return { m, marcada, exigida, motivo }
  })
  // Botão desabilitado sempre com o motivo à vista: no celular não há como passar o mouse.
  const motivos = Array.from(new Set(linhas.flatMap((x) => (x.motivo && !x.exigida ? [x.motivo] : [])))).slice(0, 4)

  return (
    <>
      <p className="suave numeros magias__contagem">
        {[
          limites.truques !== null ? `Truques ${conta.truques}/${limites.truques}` : null,
          limites.conhecidas !== null ? `Conhecidas ${conta.conhecidas}/${limites.conhecidas}` : null,
          // Na criação, quem tem grimório prepara num passo à parte.
          limites.preparadas !== null && !(temGrimorio(p) && contexto.tipo === 'criacao')
            ? `Preparadas ${conta.preparadas}/${limites.preparadas}`
            : null,
          grimorio !== null ? `Grimório ${conta.grimorio}/${grimorio}` : null,
          arcanas > 0 ? `Arcana ${conta.arcana}/${arcanas}` : null,
          segredos > 0 ? `Segredos mágicos ${conta.segredos}/${segredos}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {porCirculo[0]?.circulo === 2 && (
        <div className="magias__circulos">
          <p>
            Pelo menos {totalPorNivel - porCirculo[0].maximo} das {totalPorNivel} são de 1º círculo: vêm dos níveis em que ainda não havia 2º.
          </p>
          <ul>
            {porCirculo.map((x, i) => (
              <li key={x.circulo}>
                {x.circulo}º{i < porCirculo.length - 1 ? ' ou mais' : ''} <strong>{`${x.tem}/${x.maximo}`}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
      {segredos > 0 && (
        <label className="opcao">
          <input type="checkbox" checked={outrasClasses} onChange={(e) => setOutrasClasses(e.target.checked)} />
          <span className="opcao__texto">
            <span className="opcao__titulo">Mostrar magias de outras classes</span>
            <span className="opcao__detalhe">Segredos Mágicos (LdJ p. 54–55): {segredos} de qualquer lista, de um nível que você conjure.</span>
          </span>
        </label>
      )}
      <label className="campo">
        <span className="rotulo">Buscar</span>
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Bola de fogo, cura…" autoComplete="off" spellCheck={false} />
      </label>
      <div className="segmentos segmentos--rolagem" role="group" aria-label="Nível">
        <button type="button" aria-pressed={nivel === 'todos'} onClick={() => setNivel('todos')}>
          Todos
        </button>
        {/* Na criação: rever o que já foi marcado, de qualquer nível. */}
        {contexto.tipo === 'criacao' && (
          <button type="button" aria-pressed={nivel === 'escolhidas'} onClick={() => setNivel('escolhidas')}>
            Escolhidas
          </button>
        )}
        {niveis.map((n) => (
          <button key={n} type="button" aria-pressed={nivel === n} onClick={() => setNivel(n)}>
            {n === 0 ? 'Truques' : `${n}º`}
          </button>
        ))}
      </div>
      {motivos.length > 0 && (
        <div className="campo__ajuda">
          {motivos.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </div>
      )}
      {lista.length === 0 ? (
        <p className="suave">Nenhuma magia encontrada.</p>
      ) : (
        <ul className="magias">
          {linhas.map(({ m, marcada, exigida, motivo }) => (
            <li key={m.id} className="magia">
              <div className="magia__linha">
                <input
                  type="checkbox"
                  checked={marcada}
                  disabled={motivo !== null}
                  title={motivo ?? undefined}
                  onChange={() => aoMudar(alternarMagia(p, m.id, contexto))}
                  aria-label={`Escolher ${m.nome}`}
                  className="magia__preparada"
                />
                <button
                  type="button"
                  className="magia__nome"
                  aria-expanded={aberta === m.id}
                  onClick={() => setAberta(aberta === m.id ? null : m.id)}
                >
                  {m.nome} <span className="suave">{m.nivel === 0 ? 'truque' : `${m.nivel}º`}</span> <Etiquetas m={m} />
                  <span className="magia__extra">
                    {!daListaDoPersonagem(p, m) && <span className="magia__segredo">Segredo</span>}
                    {exigida && <span>Exigida por {exigida}</span>}
                    {marcada && motivo && !exigida && <span>Fixa</span>}
                    {/* Na criação todas entram no mesmo nível: só ajuda na ficha e ao subir de nível, onde se decide o que trocar. */}
                    {marcada && contexto.tipo !== 'criacao' && <AprendidaNo p={p} id={m.id} />}
                  </span>
                </button>
              </div>
              {aberta === m.id && <DetalheMagia m={m} />}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
