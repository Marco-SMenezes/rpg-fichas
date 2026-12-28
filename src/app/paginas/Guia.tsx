import { Fragment, createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ANTECEDENTES, CLASSES, RACAS } from '../../regras/dnd5e/dados'
import { LIVROS, filtrarPorLivros, siglaDaPagina, type LivroId } from '../../regras/dnd5e/livros'
import { gruposDeEscolhas } from '../../guia/escolhasDeClasse'
import { mecanicasDeClasse } from '../../guia/mecanicasDeClasse'
import { mecanicasDeRaca } from '../../guia/mecanicasDeRaca'
import { filtrarPorLivroEscolhido, NOMES_DA_ORDEM, ordenarGuia, type OrdemDoGuia } from '../../guia/ordem'
import { useLivrosAtivos, useMonstrosDeLivro } from '../livros'
import { NOME_ATRIBUTO, NOME_PERICIA } from '../../regras/dnd5e/dados/atributos'
import { CONDICOES, EXAUSTAO } from '../../regras/dnd5e/dados/condicoes'
import { MAGIAS } from '../../regras/dnd5e/dados/magias'
import { TALENTOS, TALENTO_POR_ID } from '../../regras/dnd5e/dados/talentos'
import { filtrarMonstros, ndComoNumero, TIPOS_DE_MONSTRO, type FiltroDeMonstros } from '../../regras/dnd5e/dados/monstros/busca'
import { carregarSRD } from '../../regras/dnd5e/dados/monstros/srd'
import type { Monstro } from '../../regras/dnd5e/dados/monstros/tipos'
import { BlocoMonstro } from '../componentes/BlocoMonstro'
import { Colunas, useItemAberto } from '../componentes/Colunas'
import { RetratoDeMonstro } from '../componentes/IconeDeMonstro'
import { comFoto, useFotosDeMonstros } from '../../bestiario/fotos'
import { Icone, type NomeIcone } from '../componentes/Icone'
import { caminho } from '../rotas'
import { useMeusMonstros } from '../../bestiario/meus'
import type { Antecedente, EscolhaDeClasse, Habilidade, Magia } from '../../regras/dnd5e/tipos'
import { buscarItem } from '../../regras/dnd5e/dados/equipamento'
import { Topo } from '../componentes/Topo'
import { ConteudoDoCartao } from '../componentes/ConteudoDoCartao'
import { blocosFiltrados, type Cartao } from '../../escudo/cartoes'
import { cartoesDeEquipamento, cartoesDeRegras } from '../../guia/cartoes'
import { comFavoritosPrimeiro, useFavoritos } from '../../guia/favoritos'
import { SeloEdicao } from '../componentes/SeloEdicao'
import { DetalheMagia } from './ficha/blocos/Magias'

const SECOES = [
  ['tudo', 'Tudo', 'dados'],
  ['magias', 'Magias', 'lua'],
  ['classes', 'Classes', 'espada'],
  ['racas', 'Raças', 'pessoa'],
  ['antecedentes', 'Antecedentes', 'mapa'],
  ['talentos', 'Talentos', 'subir'],
  ['condicoes', 'Condições', 'olho'],
  ['equipamento', 'Equipamento', 'escudo'],
  ['regras', 'Regras', 'livro'],
  ['monstros', 'Monstros', 'caveira'],
] as const satisfies readonly (readonly [string, string, NomeIcone])[]
type Secao = (typeof SECOES)[number][0]

const LISTAS = [
  ['artifice', 'Artífice'],
  ['bardo', 'Bardo'],
  ['bruxo', 'Bruxo'],
  ['clerigo', 'Clérigo'],
  ['druida', 'Druida'],
  ['feiticeiro', 'Feiticeiro'],
  ['mago', 'Mago'],
  ['paladino', 'Paladino'],
  ['patrulheiro', 'Patrulheiro'],
] as const

/** Minúsculas e sem acentos, para a busca achar "bencao" em "Bênção". */
const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const casa = (termo: string, ...textos: (string | undefined)[]) => !termo || textos.some((t) => t && semAcento(t).includes(termo))

/** Livros marcados no filtro e a ordem escolhida; valem para todas as listas do Guia. */
const RecorteDoGuia = createContext<{ livros: LivroId[]; ordem: OrdemDoGuia }>({ livros: [], ordem: 'padrao' })

const ORDENS_POR_SECAO: Partial<Record<string, OrdemDoGuia[]>> = {
  magias: ['padrao', 'az', 'za', 'livro', 'nivel', 'escola'],
  classes: ['padrao', 'az', 'za', 'livro'],
  racas: ['padrao', 'az', 'za', 'livro'],
  antecedentes: ['padrao', 'az', 'za', 'livro'],
  talentos: ['padrao', 'az', 'za', 'livro'],
}
const SECOES_COM_LIVRO = ['tudo', 'magias', 'classes', 'racas', 'antecedentes', 'talentos']

const pag = (p: number | null | undefined) => (p ? ` (LdJ p. ${p})` : '')

/** Quantos resultados cada grupo mostra na busca em "Tudo". */
const NA_BUSCA_GERAL = 5

/**
 * Uma linha da lista: seta, nome, uma segunda linha com os detalhes e, se tiver `favorito`, a estrela. `aberto` abre
 * sozinho (a busca abre o que achou). Itens de dentro de outros itens não levam estrela.
 */
function Item({
  titulo,
  detalhe,
  favorito,
  nome,
  aberto,
  children,
}: {
  titulo: ReactNode
  detalhe?: ReactNode
  favorito?: string
  nome?: string
  aberto?: boolean
  children: ReactNode
}) {
  const { favoritos, alternar } = useFavoritos()
  const fixo = favorito ? favoritos.has(favorito) : false
  const estado = useItemAberto(favorito, aberto)
  return (
    <details className="compendio__item" {...estado}>
      <summary>
        <span className="guia__seta" aria-hidden="true">
          <Icone nome="avancar" tamanho={18} />
        </span>
        <span className="guia__resumo">
          <span className="compendio__titulo">{titulo}</span>
          {detalhe && <span className="guia__detalhe">{detalhe}</span>}
        </span>
        {favorito && (
          <button
            type="button"
            className="guia__fav botao botao--fantasma botao--icone"
            aria-pressed={fixo}
            aria-label={`${fixo ? 'Tirar dos favoritos' : 'Favoritar'}: ${nome ?? ''}`.trim()}
            title={fixo ? 'Tirar dos favoritos' : 'Favoritar'}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              alternar(favorito)
            }}
          >
            <Icone nome="estrela" preenchido={fixo} />
          </button>
        )}
      </summary>
      <div className="compendio__corpo">{children}</div>
    </details>
  )
}

function ListaHabilidades({ itens, nivel = false }: { itens: (Habilidade & { nivel?: number })[]; nivel?: boolean }) {
  return (
    <ul className="habilidades-curtas">
      {itens.map((h) => (
        <li key={h.id}>
          <strong>
            {nivel && h.nivel ? `${h.nivel}º · ` : ''}
            {h.nome}
            {h.opcional ? ' (opcional)' : ''}.
          </strong>{' '}
          {h.resumo} <span className="suave">{h.fonte ? ` (${siglaDaPagina(h)})` : pag(h.pagina)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Aba Guia: consulta das regras do Tomo sem abrir uma ficha. */
export function Guia() {
  // A seção fica na URL (#/guia/monstros): atualizar a página volta para ela.
  const [secao, setSecaoEstado] = useState<Secao>(() => {
    const id = window.location.hash.split('/')[2]
    return SECOES.find(([s]) => s === id)?.[0] ?? 'magias'
  })
  const setSecao = (id: Secao) => {
    setSecaoEstado(id)
    window.history.replaceState(null, '', `#/guia/${id}`)
  }
  const [busca, setBusca] = useState('')
  const [soFav, setSoFav] = useState(false)
  const [lista, setLista] = useState('')
  const [nivel, setNivel] = useState<number | ''>('')
  const [tipo, setTipo] = useState('')
  const [ndMin, setNdMin] = useState('')
  const [ndMax, setNdMax] = useState('')
  const [ordem, setOrdem] = useState<OrdemDeMonstros>('nome')
  const [livros, setLivros] = useState<LivroId[]>([])
  const [ordemLista, setOrdemLista] = useState<OrdemDoGuia>('padrao')
  const ativos = useLivrosAtivos()
  const ordensDaSecao = ORDENS_POR_SECAO[secao]
  const ordemVale = ordensDaSecao?.includes(ordemLista) ? ordemLista : 'padrao'
  const recorte = useMemo(() => ({ livros: livros.filter((l) => ativos.includes(l)), ordem: ordemVale }), [livros, ativos, ordemVale])
  const livrosDoFiltro = LIVROS.filter((l) => ativos.includes(l.id))
  const comFiltroDeLivros = SECOES_COM_LIVRO.includes(secao) && livrosDoFiltro.length > 1
  const termo = semAcento(busca.trim())

  // A busca fica presa logo abaixo do topo (que tem altura diferente no celular e no computador) enquanto a lista rola.
  const filtros = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const ajustar = () => {
      const topo = document.querySelector<HTMLElement>('.topo')
      filtros.current?.style.setProperty('--topo-altura', `${topo?.getBoundingClientRect().height ?? 52}px`)
    }
    ajustar()
    window.addEventListener('resize', ajustar)
    return () => window.removeEventListener('resize', ajustar)
  }, [])

  const abrirSecao = (id: Secao) => {
    setSecao(id)
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      <Topo />
      <main id="conteudo" tabIndex={-1} className="pagina compendio guia">
        <div className="lista__cabeca">
          <div>
            <h1>Guia</h1>
            <p className="suave">Resumos em palavras próprias, com a página do Livro do Jogador para o texto completo.</p>
          </div>
        </div>

        <div className="guia__secoes" role="group" aria-label="O que consultar">
          {SECOES.map(([id, nome, icone]) => (
            <button key={id} type="button" aria-pressed={secao === id} onClick={() => setSecao(id)}>
              <Icone nome={icone} tamanho={20} />
              {nome}
            </button>
          ))}
        </div>

        <div ref={filtros} className="guia__filtros">
          <label className="campo guia__busca">
            <span className="rotulo">Buscar</span>
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder={secao === 'tudo' ? 'Buscar em tudo: magia, regra, monstro…' : 'Nome ou palavra do resumo…'}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <div className={`guia__opcoes${secao === 'monstros' ? ' guia__opcoes--monstros' : ''}`}>
            {secao === 'magias' && (
              <>
                <label className="campo">
                  <span className="rotulo">Lista</span>
                  <select value={lista} onChange={(e) => setLista(e.target.value)}>
                    <option value="">Todas as classes</option>
                    {LISTAS.map(([id, nome]) => (
                      <option key={id} value={id}>
                        {nome}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo">
                  <span className="rotulo">Nível</span>
                  <select value={nivel} onChange={(e) => setNivel(e.target.value === '' ? '' : Number(e.target.value))}>
                    <option value="">Todos</option>
                    {Array.from({ length: 10 }, (_, n) => (
                      <option key={n} value={n}>
                        {n === 0 ? 'Truques' : `${n}º nível`}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {secao === 'monstros' && (
              <>
                <SeletorOrdem valor={ordem} aoMudar={setOrdem} />
                <label className="campo">
                  <span className="rotulo">Tipo</span>
                  <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                    <option value="">Todos</option>
                    {TIPOS_DE_MONSTRO.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo">
                  <span className="rotulo">ND de</span>
                  <select value={ndMin} onChange={(e) => setNdMin(e.target.value)}>
                    <option value="">—</option>
                    {NDS.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo">
                  <span className="rotulo">até</span>
                  <select value={ndMax} onChange={(e) => setNdMax(e.target.value)}>
                    <option value="">—</option>
                    {NDS.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {comFiltroDeLivros && <FiltroDeLivros livros={livrosDoFiltro} marcados={recorte.livros} aoMudar={setLivros} />}
            {ordensDaSecao && (
              <label className="campo">
                <span className="rotulo">Ordem</span>
                <select value={ordemVale} onChange={(e) => setOrdemLista(e.target.value as OrdemDoGuia)}>
                  {ordensDaSecao.map((o) => (
                    <option key={o} value={o}>
                      {NOMES_DA_ORDEM[o]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="alternar guia__so-fav">
              <input type="checkbox" checked={soFav} onChange={(e) => setSoFav(e.target.checked)} />
              <Icone nome="estrela" tamanho={18} preenchido />
              Só favoritos
            </label>
          </div>
        </div>

        <RecorteDoGuia.Provider value={recorte}>
          {secao === 'tudo' && <Tudo busca={busca} termo={termo} soFav={soFav} aoAbrir={abrirSecao} />}
          {secao === 'magias' && <Magias termo={termo} soFav={soFav} lista={lista} nivel={nivel} />}
          {secao === 'classes' && <Classes termo={termo} soFav={soFav} />}
          {secao === 'racas' && <Racas termo={termo} soFav={soFav} />}
          {secao === 'antecedentes' && <Antecedentes termo={termo} soFav={soFav} />}
          {secao === 'talentos' && <Talentos termo={termo} soFav={soFav} />}
          {secao === 'condicoes' && <Condicoes termo={termo} soFav={soFav} />}
          {secao === 'equipamento' && (
            <CartoesDoGuia secao="equipamento" titulo="Equipamento" nome="tabelas" cartoes={cartoesDeEquipamento()} termo={termo} soFav={soFav} />
          )}
          {secao === 'regras' && (
            <CartoesDoGuia secao="regras" titulo="Regras" nome="regras" cartoes={cartoesDeRegras()} termo={termo} soFav={soFav} />
          )}
          {secao === 'monstros' && (
            <Monstros
              busca={busca}
              soFav={soFav}
              tipo={tipo}
              ndMin={ndMin === '' ? null : ndComoNumero(ndMin)}
              ndMax={ndMax === '' ? null : ndComoNumero(ndMax)}
              ordem={ordem}
            />
          )}
        </RecorteDoGuia.Provider>
      </main>
    </>
  )
}

/** A busca em "Tudo": um pouco de cada seção, com o botão para abrir a seção inteira. */
function Tudo({ busca, termo, soFav, aoAbrir }: { busca: string; termo: string; soFav: boolean; aoAbrir: (s: Secao) => void }) {
  if (termo.length < 2 && !soFav)
    return (
      <p className="suave">
        Digite pelo menos 2 letras para buscar em tudo de uma vez: magias, classes, raças, antecedentes, talentos, condições, equipamento, regras e
        monstros.
      </p>
    )
  const mais = { limite: NA_BUSCA_GERAL, termo, soFav }
  return (
    <div className="guia__tudo">
      <Magias {...mais} lista="" nivel="" aoVerTodas={() => aoAbrir('magias')} />
      <Classes {...mais} aoVerTodas={() => aoAbrir('classes')} />
      <Racas {...mais} aoVerTodas={() => aoAbrir('racas')} />
      <Antecedentes {...mais} aoVerTodas={() => aoAbrir('antecedentes')} />
      <Talentos {...mais} aoVerTodas={() => aoAbrir('talentos')} />
      <Condicoes {...mais} aoVerTodas={() => aoAbrir('condicoes')} />
      <CartoesDoGuia
        {...mais}
        secao="equipamento"
        titulo="Equipamento"
        nome="tabelas"
        cartoes={cartoesDeEquipamento()}
        aoVerTodas={() => aoAbrir('equipamento')}
      />
      <CartoesDoGuia {...mais} secao="regras" titulo="Regras" nome="regras" cartoes={cartoesDeRegras()} aoVerTodas={() => aoAbrir('regras')} />
      <Monstros
        busca={busca}
        soFav={soFav}
        tipo=""
        ndMin={null}
        ndMax={null}
        ordem="nome"
        limite={NA_BUSCA_GERAL}
        aoVerTodas={() => aoAbrir('monstros')}
      />
      <p className="guia__nada suave">Nada encontrado para esta busca.</p>
    </div>
  )
}

function Contagem({ n, total, nome }: { n: number; total: number; nome: string }) {
  return (
    <p className="suave numeros guia__contagem" aria-live="polite">
      {n === total ? `${total} ${nome}` : `${n} de ${total} ${nome}`}
    </p>
  )
}

interface PropsDeLista {
  termo: string
  soFav: boolean
  /** Na busca em "Tudo": quantos mostrar, com o botão "Ver todas". */
  limite?: number
  aoVerTodas?: () => void
}

/** Uma seção da lista: a contagem (ou o título do grupo, em "Tudo"), os itens e o "Ver todas". */
function Grupo({
  n,
  totalGeral,
  nome,
  titulo,
  limite,
  aoVerTodas,
  children,
}: {
  n: number
  totalGeral: number
  nome: string
  titulo: string
  limite?: number
  aoVerTodas?: () => void
  children: ReactNode
}) {
  if (limite && n === 0) return null
  return (
    <section className={limite ? 'guia__grupo' : undefined} aria-label={limite ? titulo : undefined}>
      {limite ? (
        <h2 className="guia__grupo-titulo">
          {titulo} <span className="suave numeros">({n})</span>
        </h2>
      ) : (
        <Contagem n={n} total={totalGeral} nome={nome} />
      )}
      <Colunas>{children}</Colunas>
      {limite && n > limite && (
        <button type="button" className="botao botao--fantasma guia__ver-todas" onClick={aoVerTodas}>
          Ver todas ({n}) em {titulo}
        </button>
      )}
    </section>
  )
}

/** Aplica "só favoritos", põe os favoritos primeiro e corta no limite da busca em "Tudo". */
function usarRecorte<T>(achados: T[], chaveDe: (x: T) => string, soFav: boolean, limite?: number) {
  const { favoritos } = useFavoritos()
  const filtrados = soFav ? achados.filter((x) => favoritos.has(chaveDe(x))) : achados
  const ordenados = comFavoritosPrimeiro(filtrados, favoritos, chaveDe)
  return { n: filtrados.length, mostrados: limite ? ordenados.slice(0, limite) : ordenados }
}

function EtiquetasDaMagia({ m }: { m: Magia }) {
  if (!m.concentracao && !m.ritual) return null
  return (
    <span className="guia__etiquetas">
      {m.concentracao && <span className="etiqueta">Concentração</span>}
      {m.ritual && <span className="etiqueta">Ritual</span>}
    </span>
  )
}

function Magias({ termo, soFav, limite, aoVerTodas, lista, nivel }: PropsDeLista & { lista: string; nivel: number | '' }) {
  const ativos = useLivrosAtivos()
  const { livros, ordem } = useContext(RecorteDoGuia)
  const visiveis = useMemo(() => filtrarPorLivros(MAGIAS, ativos), [ativos])
  const achadas = useMemo(
    () =>
      ordenarGuia(
        filtrarPorLivroEscolhido(visiveis, livros).filter(
          (m: Magia) => (!lista || m.classes.includes(lista)) && (nivel === '' || m.nivel === nivel) && casa(termo, m.nome, m.resumo, m.escola),
        ),
        ordem,
        { nivel: (m) => m.nivel, escola: (m) => m.escola },
      ),
    [visiveis, termo, lista, nivel, livros, ordem],
  )
  const { n, mostrados } = usarRecorte(achadas, (m) => `magias:${m.id}`, soFav, limite)
  return (
    <Grupo n={n} totalGeral={visiveis.length} nome="magias" titulo="Magias" limite={limite} aoVerTodas={aoVerTodas}>
      {mostrados.map((m) => (
        <Item
          key={m.id}
          favorito={`magias:${m.id}`}
          nome={m.nome}
          aberto={termo !== ''}
          titulo={
            <>
              {m.nome}
              <SeloEdicao item={m} /> <EtiquetasDaMagia m={m} />
            </>
          }
          detalhe={`${m.nivel === 0 ? 'Truque' : `${m.nivel}º nível`} · ${m.escola}`}
        >
          <DetalheMagia m={m} />
        </Item>
      ))}
    </Grupo>
  )
}

function EscolhasDaClasse({ escolhas }: { escolhas?: EscolhaDeClasse[] }) {
  const ativos = useLivrosAtivos()
  const { livros } = useContext(RecorteDoGuia)
  return gruposDeEscolhas(escolhas, ativos, livros).map((g) => (
    <Item key={g.rotulo} titulo={g.rotulo} detalhe={`${g.opcoes.length} opções`}>
      <ListaHabilidades itens={g.opcoes} />
    </Item>
  ))
}

function Classes({ termo, soFav, limite, aoVerTodas }: PropsDeLista) {
  const ativos = useLivrosAtivos()
  const { livros, ordem } = useContext(RecorteDoGuia)
  const subclassesDe = (c: (typeof CLASSES)[number]) => filtrarPorLivroEscolhido(filtrarPorLivros(c.subclasses, ativos), livros)
  // Com livro marcado, a classe fica se ela ou alguma subclasse dela é de um dos livros.
  const daClasse = filtrarPorLivros(CLASSES, ativos).filter(
    (c) => livros.length === 0 || filtrarPorLivroEscolhido([c], livros).length > 0 || subclassesDe(c).length > 0,
  )
  const achadas = ordenarGuia(
    daClasse.filter((c) =>
      casa(
        termo,
        c.nome,
        ...c.habilidades.flatMap((h) => [h.nome, h.resumo]),
        ...gruposDeEscolhas(c.escolhas, ativos, livros).flatMap((g) => g.opcoes.map((o) => o.nome)),
        ...subclassesDe(c).flatMap((s) => [s.nome, s.resumo, ...s.habilidades.map((h) => h.nome)]),
      ),
    ),
    ordem,
  )
  const { n, mostrados } = usarRecorte(achadas, (c) => `classes:${c.id}`, soFav, limite)
  return (
    <Grupo n={n} totalGeral={CLASSES.length} nome="classes" titulo="Classes" limite={limite} aoVerTodas={aoVerTodas}>
      {mostrados.map((c) => (
        <Item
          key={c.id}
          favorito={`classes:${c.id}`}
          nome={c.nome}
          aberto={termo !== ''}
          titulo={
            <>
              {c.nome}
              <SeloEdicao item={c} />
            </>
          }
          detalhe={`d${c.dadoDeVida} · resistências ${c.resistencias.map((a) => NOME_ATRIBUTO[a]).join(' e ')}${c.fonte ? ` (${siglaDaPagina(c)})` : pag(c.pagina)}`}
        >
          <dl className="definicoes definicoes--curtas">
            {mecanicasDeClasse(c).map(([rotulo, texto]) => (
              <Fragment key={rotulo}>
                <dt>{rotulo}</dt>
                <dd>{texto}</dd>
              </Fragment>
            ))}
          </dl>
          <ListaHabilidades itens={filtrarPorLivros(c.habilidades, ativos)} nivel />
          <EscolhasDaClasse escolhas={c.escolhas} />
          <h3>{c.nomeSubclasse}</h3>
          {subclassesDe(c).map((s) => (
            <Item
              key={s.id}
              titulo={
                <>
                  {s.nome}
                  <SeloEdicao item={s} />
                </>
              }
              detalhe={`${s.resumo} (${siglaDaPagina(s)})`}
            >
              <ListaHabilidades itens={s.habilidades} nivel />
              <EscolhasDaClasse escolhas={s.escolhas} />
            </Item>
          ))}
        </Item>
      ))}
    </Grupo>
  )
}

const textoAumentos = (a: Partial<Record<string, number>>) =>
  Object.entries(a)
    .filter(([, v]) => v)
    .map(([k, v]) => `${NOME_ATRIBUTO[k as keyof typeof NOME_ATRIBUTO]} +${v}`)
    .join(', ')

function MecanicasDeRaca({ t }: { t: Parameters<typeof mecanicasDeRaca>[0] }) {
  const linhas = mecanicasDeRaca(t)
  if (linhas.length === 0) return null
  return (
    <dl className="definicoes definicoes--curtas">
      {linhas.map(([rotulo, texto]) => (
        <Fragment key={rotulo}>
          <dt>{rotulo}</dt>
          <dd>{texto}</dd>
        </Fragment>
      ))}
    </dl>
  )
}

function Racas({ termo, soFav, limite, aoVerTodas }: PropsDeLista) {
  const { livros, ordem } = useContext(RecorteDoGuia)
  const subracasDe = (r: (typeof RACAS)[number]) => filtrarPorLivroEscolhido(r.subracas, livros)
  const daRaca = RACAS.filter((r) => livros.length === 0 || filtrarPorLivroEscolhido([r], livros).length > 0 || subracasDe(r).length > 0)
  const achadas = ordenarGuia(daRaca, ordem).filter((r) =>
    casa(termo, r.nome, ...r.tracos.flatMap((t) => [t.nome, t.resumo]), ...subracasDe(r).flatMap((s) => [s.nome, ...s.tracos.map((t) => t.nome)])),
  )
  const { n, mostrados } = usarRecorte(achadas, (r) => `racas:${r.id}`, soFav, limite)
  return (
    <Grupo n={n} totalGeral={RACAS.length} nome="raças" titulo="Raças" limite={limite} aoVerTodas={aoVerTodas}>
      {mostrados.map((r) => (
        <Item
          key={r.id}
          favorito={`racas:${r.id}`}
          nome={r.nome}
          aberto={termo !== ''}
          titulo={
            <>
              {r.nome}
              <SeloEdicao item={r} />
            </>
          }
          detalhe={`${textoAumentos(r.aumentos) || 'atributos à escolha'} · ${String(r.deslocamento).replace('.', ',')} m · ${r.tamanho.toLowerCase()}${pag(r.pagina)}`}
        >
          <MecanicasDeRaca t={{ ...r, idiomas: undefined }} />
          <ListaHabilidades itens={r.tracos} />
          <p className="suave">
            Idiomas: {r.idiomas.join(', ')}
            {r.idiomasExtras ? ' e mais um à escolha' : ''}.
          </p>
          {subracasDe(r).map((s) => (
            <Item
              key={s.id}
              titulo={
                <>
                  {s.nome}
                  <SeloEdicao item={s} />
                </>
              }
              detalhe={`${textoAumentos(s.aumentos)}${pag(s.pagina)}`}
            >
              <MecanicasDeRaca t={s} />
              <ListaHabilidades itens={s.tracos} />
            </Item>
          ))}
        </Item>
      ))}
    </Grupo>
  )
}

const nomeComQuantidade = (nome: string, q: number) => (q > 1 ? `${q}× ${nome}` : nome)

function equipamentoDoAntecedente(a: Antecedente): string {
  return [
    ...a.equipamento.map((e) => nomeComQuantidade(buscarItem(e.itemId)?.nome ?? e.itemId, e.quantidade)),
    ...(a.equipamentoLivre ?? []).map((e) => nomeComQuantidade(e.nome, e.quantidade)),
  ].join(', ')
}

function Antecedentes({ termo, soFav, limite, aoVerTodas }: PropsDeLista) {
  const { livros, ordem } = useContext(RecorteDoGuia)
  const achados = ordenarGuia(filtrarPorLivroEscolhido(ANTECEDENTES, livros), ordem).filter((a) =>
    casa(termo, a.nome, a.caracteristica.nome, a.caracteristica.resumo, ...a.pericias.map((p) => NOME_PERICIA[p])),
  )
  const { n, mostrados } = usarRecorte(achados, (a) => `antecedentes:${a.id}`, soFav, limite)
  return (
    <Grupo n={n} totalGeral={ANTECEDENTES.length} nome="antecedentes" titulo="Antecedentes" limite={limite} aoVerTodas={aoVerTodas}>
      {mostrados.map((a) => (
        <Item
          key={a.id}
          favorito={`antecedentes:${a.id}`}
          nome={a.nome}
          aberto={termo !== ''}
          titulo={
            <>
              {a.nome}
              <SeloEdicao item={a} />
            </>
          }
          detalhe={`${a.pericias.map((p) => NOME_PERICIA[p]).join(', ')}${pag(a.pagina)}`}
        >
          <dl className="definicoes definicoes--curtas">
            <dt>Perícias</dt>
            <dd>{a.pericias.map((p) => NOME_PERICIA[p]).join(', ')}</dd>
            <dt>Ferramentas</dt>
            <dd>{[...a.ferramentas, ...(a.escolhaFerramenta ? [a.escolhaFerramenta.rotulo] : [])].join(', ') || '—'}</dd>
            <dt>Idiomas</dt>
            <dd>{a.idiomasExtras ? `${a.idiomasExtras} à escolha` : '—'}</dd>
            {a.atributos && (
              <>
                <dt>Atributos</dt>
                <dd>{a.atributos.map((x) => NOME_ATRIBUTO[x]).join(', ')} (+2 e +1, ou +1 em cada um)</dd>
              </>
            )}
            {a.talento && (
              <>
                <dt>Talento de Origem</dt>
                <dd>{TALENTO_POR_ID[a.talento]?.nome ?? a.talento}</dd>
              </>
            )}
            <dt>Equipamento</dt>
            <dd>{equipamentoDoAntecedente(a) || '—'}</dd>
            <dt>Dinheiro</dt>
            <dd className="numeros">{a.moedasPo} po</dd>
          </dl>
          <ListaHabilidades itens={[a.caracteristica]} />
        </Item>
      ))}
    </Grupo>
  )
}

function Talentos({ termo, soFav, limite, aoVerTodas }: PropsDeLista) {
  const ativos = useLivrosAtivos()
  const { livros, ordem } = useContext(RecorteDoGuia)
  const disponiveis = filtrarPorLivros(TALENTOS, ativos)
  const achados = ordenarGuia(filtrarPorLivroEscolhido(disponiveis, livros), ordem).filter((t) => casa(termo, t.nome, t.resumo, t.requisito?.texto))
  const { n, mostrados } = usarRecorte(achados, (t) => `talentos:${t.id}`, soFav, limite)
  return (
    <Grupo n={n} totalGeral={disponiveis.length} nome="talentos" titulo="Talentos" limite={limite} aoVerTodas={aoVerTodas}>
      {!limite && <p className="campo__ajuda">Regra opcional (LdJ p. 167): troca um incremento de atributo por um talento.</p>}
      {mostrados.map((t) => (
        <Item
          key={t.id}
          favorito={`talentos:${t.id}`}
          nome={t.nome}
          aberto={termo !== ''}
          titulo={
            <>
              {t.nome}
              <SeloEdicao item={t} />
            </>
          }
          detalhe={`${t.requisito ? `requer ${t.requisito.texto.toLowerCase()} · ` : ''}${siglaDaPagina(t)}`}
        >
          <p>{t.resumo}</p>
        </Item>
      ))}
    </Grupo>
  )
}

function Condicoes({ termo, soFav, limite, aoVerTodas }: PropsDeLista) {
  const achadas = CONDICOES.filter((c) => casa(termo, c.nome, c.resumo))
  const comExaustao = casa(termo, 'exaustão', ...EXAUSTAO)
  const { n: nCondicoes, mostrados } = usarRecorte(achadas, (c) => `condicoes:${c.id}`, soFav, limite)
  const { favoritos } = useFavoritos()
  const exaustao = comExaustao && (!soFav || favoritos.has('condicoes:exaustao')) && (!limite || mostrados.length < limite)
  const n = nCondicoes + (comExaustao && (!soFav || favoritos.has('condicoes:exaustao')) ? 1 : 0)
  return (
    <Grupo n={n} totalGeral={CONDICOES.length + 1} nome="condições" titulo="Condições" limite={limite} aoVerTodas={aoVerTodas}>
      {mostrados.map((c) => (
        <Item key={c.id} favorito={`condicoes:${c.id}`} nome={c.nome} aberto={termo !== ''} titulo={c.nome} detalhe={`LdJ p. ${c.pagina}`}>
          <p>{c.resumo}</p>
        </Item>
      ))}
      {exaustao && (
        <Item favorito="condicoes:exaustao" nome="Exaustão" aberto={termo !== ''} titulo="Exaustão" detalhe="LdJ p. 292">
          <ol className="compendio__exaustao">
            {EXAUSTAO.slice(1).map((e, i) => (
              <li key={i}>
                <strong className="numeros">{i + 1}.</strong> {e}
              </li>
            ))}
          </ol>
          <p className="suave">Os efeitos se acumulam. Um descanso longo tira um nível.</p>
          <p>
            <strong>Na edição de 2024:</strong> cada nível dá −2 em todo Teste de d20 e reduz o deslocamento em 1,5 m. Com 6 níveis, morte.
          </p>
        </Item>
      )}
    </Grupo>
  )
}

/** Equipamento e Regras: os mesmos cartões de consulta do Escudo, aqui como lista que abre e busca por linha. */
function CartoesDoGuia({
  secao,
  titulo,
  nome,
  cartoes,
  termo,
  soFav,
  limite,
  aoVerTodas,
}: PropsDeLista & { secao: string; titulo: string; nome: string; cartoes: Cartao[] }) {
  const achados = cartoes
    .map((c) => ({ c, blocos: blocosFiltrados(c, termo) }))
    .filter((r): r is { c: Cartao; blocos: NonNullable<ReturnType<typeof blocosFiltrados>> } => r.blocos !== null)
  const { n, mostrados } = usarRecorte(achados, (r) => `${secao}:${r.c.id}`, soFav, limite)
  return (
    <Grupo n={n} totalGeral={cartoes.length} nome={nome} titulo={titulo} limite={limite} aoVerTodas={aoVerTodas}>
      {mostrados.map(({ c, blocos }) => (
        <Item key={c.id} favorito={`${secao}:${c.id}`} nome={c.titulo} aberto={termo !== ''} titulo={c.titulo}>
          <ConteudoDoCartao blocos={blocos} />
        </Item>
      ))}
      {secao === 'equipamento' && !limite && <p className="suave compendio__credito">{CREDITO_EQUIPAMENTO}</p>}
    </Grupo>
  )
}

const NDS = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))]

export const CREDITO_EQUIPAMENTO =
  'Tabelas de equipamento do SRD 5.1 (Wizards of the Coast), licença CC BY 4.0, traduzidas e convertidas para metros e quilos pelo Tomo.'

export const CREDITO_SRD =
  'Monstros do SRD 5.1 (Wizards of the Coast), licença CC BY 4.0, traduzidos pelo Tomo. Ícones dos tipos: game-icons.net (Lorc, Delapouite e colaboradores), CC BY 3.0.'

/** Os monstros vêm de outro pedaço do site, baixado só quando a aba abre. */
export function useMonstrosSRD(): { lista: Monstro[] | null; erro: string } {
  const [lista, setLista] = useState<Monstro[] | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => {
    let vivo = true
    carregarSRD()
      .then((l) => vivo && setLista(l))
      .catch(() => vivo && setErro('Não foi possível carregar os monstros. Verifique a internet e tente de novo.'))
    return () => {
      vivo = false
    }
  }, [])
  return { lista, erro }
}

function ItemMonstro({ m, aberto }: { m: Monstro; aberto?: boolean }) {
  // Vários nomes existem no SRD e no livro: a etiqueta diz qual é qual.
  const deLivro = useMonstrosDeLivro().some((x) => x.id === m.id)
  const [visto, setVisto] = useState(false)
  const { favoritos, alternar } = useFavoritos()
  const chave = `monstros:${m.id}`
  const fixo = favoritos.has(chave)
  const estado = useItemAberto(chave, aberto)
  return (
    <details
      className="compendio__item"
      open={estado.open}
      onToggle={(e) => {
        estado.onToggle(e)
        setVisto(e.currentTarget.open)
      }}
    >
      <summary>
        <span className="guia__seta" aria-hidden="true">
          <Icone nome="avancar" tamanho={18} />
        </span>
        <RetratoDeMonstro foto={m.foto} tipo={m.tipo} nome={m.nome} tamanho={40} />
        <span className="guia__resumo">
          <span className="compendio__titulo">
            {m.nome} {m.origem === 'meu' && <span className="etiqueta">Meu</span>}
            {deLivro && <span className="etiqueta">LdM 2024</span>}
          </span>
          <span className="guia__detalhe">
            ND {m.nd} · {m.tipo}
          </span>
        </span>
        <button
          type="button"
          className="guia__fav botao botao--fantasma botao--icone"
          aria-pressed={fixo}
          aria-label={`${fixo ? 'Tirar dos favoritos' : 'Favoritar'}: ${m.nome}`}
          title={fixo ? 'Tirar dos favoritos' : 'Favoritar'}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            alternar(chave)
          }}
        >
          <Icone nome="estrela" preenchido={fixo} />
        </button>
      </summary>
      {(visto || aberto) && (
        <div className="compendio__corpo">
          <BlocoMonstro m={m} />
        </div>
      )}
    </details>
  )
}

function Monstros({
  busca,
  soFav,
  tipo,
  ndMin,
  ndMax,
  ordem,
  limite,
  aoVerTodas,
}: {
  busca: string
  soFav: boolean
  tipo: string
  ndMin: number | null
  ndMax: number | null
  ordem: OrdemDeMonstros
  limite?: number
  aoVerTodas?: () => void
}) {
  const { lista: srd, erro } = useMonstrosSRD()
  const meus = useMeusMonstros()
  const deLivro = useMonstrosDeLivro()
  const fotos = useFotosDeMonstros()
  const lista = useMemo(
    () => (srd ? [...meus, ...[...srd, ...deLivro].map((m) => comFoto(m, fotos))] : null),
    [srd, deLivro, meus, fotos],
  )
  const achados = useMemo(
    () => (lista ? filtrarMonstros(lista, { termo: busca, tipo, ndMin, ndMax, ordem }) : []),
    [lista, busca, tipo, ndMin, ndMax, ordem],
  )
  const { n, mostrados } = usarRecorte(achados, (m) => `monstros:${m.id}`, soFav, limite)
  if (erro) return <p className="aviso">{erro}</p>
  if (!lista) return <p className="suave">{limite ? 'Procurando nos monstros…' : 'Carregando monstros…'}</p>
  if (limite)
    return (
      <Grupo n={n} totalGeral={lista.length} nome="monstros" titulo="Monstros" limite={limite} aoVerTodas={aoVerTodas}>
        {mostrados.map((m) => (
          <ItemMonstro key={m.id} m={m} aberto={busca.trim() !== ''} />
        ))}
      </Grupo>
    )
  return (
    <>
      <div className="compendio__meus">
        <Contagem n={n} total={lista.length} nome="monstros" />
        <a className="botao" href={caminho.meusPersonagens()}>
          <Icone nome="grupo" />
          Elenco{meus.length ? ` (${meus.length})` : ''}
        </a>
      </div>
      <Colunas>
        {mostrados.map((m) => (
          <ItemMonstro key={m.id} m={m} />
        ))}
      </Colunas>
      <p className="suave compendio__credito">{CREDITO_SRD}</p>
    </>
  )
}

export type OrdemDeMonstros = NonNullable<FiltroDeMonstros['ordem']>

export function SeletorOrdem({ valor, aoMudar }: { valor: OrdemDeMonstros; aoMudar: (o: OrdemDeMonstros) => void }) {
  return (
    <label className="campo">
      <span className="rotulo">Ordenar por</span>
      <select value={valor} onChange={(e) => aoMudar(e.target.value as OrdemDeMonstros)}>
        <option value="nome">Nome</option>
        <option value="nd">ND (menor primeiro)</option>
        <option value="nd-desc">ND (maior primeiro)</option>
      </select>
    </label>
  )
}

/**
 * Filtro de livros: principais e complementos na mesma lista. Sem nenhum marcado, vale tudo o que está ligado.
 * Menu suspenso colado ao campo, por cima da lista; fecha ao clicar fora ou com Esc.
 */
function FiltroDeLivros({ livros, marcados, aoMudar }: { livros: typeof LIVROS; marcados: LivroId[]; aoMudar: (l: LivroId[]) => void }) {
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', esc)
    }
  }, [aberto])
  return (
    <div ref={raiz} className="campo guia__livros">
      <span className="rotulo" id="rotulo-livros">
        Livro
      </span>
      <button
        type="button"
        className="guia__livros-botao"
        aria-labelledby="rotulo-livros"
        aria-expanded={aberto}
        aria-controls="lista-livros"
        onClick={() => setAberto((v) => !v)}
      >
        {marcados.length === 0 ? 'Todos' : `${marcados.length} marcado${marcados.length > 1 ? 's' : ''}`}
      </button>
      {aberto && (
        <div id="lista-livros" className="guia__livros-lista" role="group" aria-label="Livros">
          {livros.map((l) => (
            <label key={l.id} className="alternar">
              <input
                type="checkbox"
                checked={marcados.includes(l.id)}
                onChange={(e) => aoMudar(e.target.checked ? [...marcados, l.id] : marcados.filter((x) => x !== l.id))}
              />
              {l.nome}
            </label>
          ))}
        </div>
      )}
    </div>
  )
}
