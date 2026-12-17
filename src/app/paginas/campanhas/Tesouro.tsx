import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { mesaDaCampanha, type MembroDaMesa, type MinhaCampanha } from '../../../nuvem/campanhas'
import { enviarEntrega, entregasDaCampanha, obterButim, salvarButim, type Butim, type EntregaDeTesouro } from '../../../nuvem/tesouro'
import { carregarTabelasDeTesouro, type TabelasDoLivro } from '../../../nuvem/tabelasDeTesouro'
import {
  aplicarAtribuicao,
  DADOS_DE_DANO,
  buscarNoCatalogo,
  contarDados,
  dividirMoedas,
  itemDoCatalogo,
  montarDano,
  repartirQuantidade,
  somarMoedas,
  valorEmPo,
  type ItemDoButim,
  type Moedas,
} from '../../../regras/dnd5e/motor/tesouro'
import {
  NIVEIS_DE_DESAFIO,
  ROTULO_DO_ND,
  sortearIndividual,
  sortearCovil,
  sortearPilha,
  temCovil,
  temNiveis,
  type NivelDeDesafio,
  type TesouroSorteado,
} from '../../../regras/dnd5e/motor/sorteioDeTesouro'
import type { ArmaPropria, CategoriaArma, PropriedadeArma, Raridade } from '../../../regras/dnd5e/tipos'
import { novoId } from '../../../regras/dnd5e/motor/criacao'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { formatarNumero } from '../../util'
import { useCarga } from './usarCarga'

const MOEDAS = [
  ['pc', 'PC'],
  ['pp', 'PP'],
  ['pe', 'PE'],
  ['po', 'PO'],
  ['pl', 'PL'],
] as const

const RARIDADES: [Raridade, string][] = [
  ['comum', 'Comum'],
  ['incomum', 'Incomum'],
  ['raro', 'Raro'],
  ['muitoRaro', 'Muito raro'],
  ['lendario', 'Lendário'],
  ['artefato', 'Artefato'],
]
const PROPRIEDADES_DA_ARMA: [PropriedadeArma, string][] = [
  ['acuidade', 'Acuidade'],
  ['leve', 'Leve'],
  ['arremesso', 'Arremesso'],
  ['municao', 'Munição'],
  ['duasMaos', 'Duas mãos'],
  ['pesada', 'Pesada'],
  ['alcance', 'Alcance'],
]
const TIPOS_DE_DANO: [ArmaPropria['tipoDano'], string][] = [
  ['cortante', 'Cortante'],
  ['perfurante', 'Perfurante'],
  ['concussao', 'Concussão'],
]

const NOME_DA_RARIDADE = Object.fromEntries(RARIDADES) as Record<Raridade, string>

/** Quem recebe: membros com ficha de D&D 5e vinculada (o mestre não entra). */
const recebe = (m: MembroDaMesa, mestre: string) => !!m.personagem_id && m.sistema === 'dnd5e' && m.usuario !== mestre

const nomeDe = (m: MembroDaMesa) => m.apelido || m.personagem_nome || 'Jogador'

function resumoDeMoedas(m: Moedas): string {
  return MOEDAS.filter(([t]) => m[t] > 0)
    .map(([t, r]) => `${formatarNumero(m[t])} ${r}`)
    .join(' · ')
}

function resumoDaEntrega(e: { moedas: Moedas; itens: ItemDoButim[] }): string {
  const itens = e.itens.map((i) => (i.quantidade > 1 ? `${i.nome} ×${i.quantidade}` : i.nome))
  return [resumoDeMoedas(e.moedas), ...itens].filter(Boolean).join(' · ')
}

/** Tesouro e butim: o mestre monta o butim, distribui entre as fichas vinculadas e entrega no inventário de cada uma. */
/** A linha do item é larga e encosta em várias colunas: vale a coluna sob o ponteiro (no teclado, a que mais se sobrepõe). */
const ondeSoltou: CollisionDetection = (args) => {
  const sob = pointerWithin(args)
  return sob.length > 0 ? sob : rectIntersection(args)
}

export function Tesouro({ c }: { c: MinhaCampanha }) {
  const butim = useCarga(() => obterButim(c.id), [c.id])
  const mesa = useCarga(() => mesaDaCampanha(c.id), [c.id])
  if (!butim.dados || !mesa.dados) return <p className="suave">{butim.erro || mesa.erro || 'Carregando…'}</p>
  return <Painel c={c} inicial={butim.dados} membros={mesa.dados.filter((m) => recebe(m, c.mestre))} />
}

type Atribuicao = Record<string, Record<string, number>>

function Painel({ c, inicial, membros }: { c: MinhaCampanha; inicial: Butim; membros: MembroDaMesa[] }) {
  const [butim, setButim] = useState(inicial)
  const [atribuicao, setAtribuicao] = useState<Atribuicao>({})
  // Quem fica de fora da divisão das moedas (todos entram por padrão).
  const [semMoedas, setSemMoedas] = useState<Record<string, boolean>>({})
  // 'novo' abre o editor vazio; um item abre o editor com ele.
  const [editando, setEditando] = useState<ItemDoButim | 'novo' | null>(null)
  // Tabelas de tesouro dos livros (nuvem); sem elas o botão Sortear nem aparece.
  const [livros, setLivros] = useState<TabelasDoLivro[]>([])
  const [sorteando, setSorteando] = useState(false)
  const [erro, setErro] = useState('')
  const [entregando, setEntregando] = useState(false)
  const [entregas, setEntregas] = useState<EntregaDeTesouro[]>([])
  const [salvando, setSalvando] = useState<'' | 'salvando' | 'erro'>('')
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined)
  const sensores = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor))

  // O butim fica guardado na campanha: salva pouco depois da última mudança.
  function mudar(novo: Butim) {
    setButim(novo)
    setSalvando('salvando')
    clearTimeout(espera.current)
    espera.current = setTimeout(() => {
      salvarButim(c.id, novo).then(
        () => setSalvando(''),
        () => setSalvando('erro'),
      )
    }, 500)
  }
  useEffect(() => () => clearTimeout(espera.current), [])
  useEffect(() => {
    let vivo = true
    void carregarTabelasDeTesouro().then((l) => vivo && setLivros(l))
    return () => {
      vivo = false
    }
  }, [])

  const nomes = useMemo(() => Object.fromEntries(membros.map((m) => [m.usuario, nomeDe(m)])), [membros])

  // Entregas: relê ao abrir e a cada 10 s, para o "Aguardando" virar "Na ficha".
  useEffect(() => {
    let vivo = true
    const ler = () =>
      entregasDaCampanha(c.id).then(
        (e) => vivo && setEntregas([...e].sort((a, b) => b.id - a.id)),
        () => {},
      )
    void ler()
    const t = setInterval(ler, 10_000)
    return () => {
      vivo = false
      clearInterval(t)
    }
  }, [c.id])

  const { entregas: porPessoa, restantes } = useMemo(() => aplicarAtribuicao(butim.itens, atribuicao), [butim.itens, atribuicao])
  const recebemMoedas = membros.filter((m) => !semMoedas[m.usuario])
  const { porPessoa: parte, sobra } = dividirMoedas(butim.moedas, recebemMoedas.length)

  const atribuidos = (uid: string) => Object.values(atribuicao[uid] ?? {}).reduce((n, q) => n + q, 0)
  const livre = (i: ItemDoButim) => i.quantidade - atribuidos(i.uid)

  function darA(uid: string, usuario: string) {
    const item = butim.itens.find((i) => i.uid === uid)
    if (!item) return
    setAtribuicao((a) => ({
      ...a,
      [uid]: { ...a[uid], [usuario]: (a[uid]?.[usuario] ?? 0) + item.quantidade - Object.values(a[uid] ?? {}).reduce((n, q) => n + q, 0) },
    }))
  }
  function dividirEntreTodos(uid: string) {
    const item = butim.itens.find((i) => i.uid === uid)
    if (!item || membros.length === 0) return
    const partes = repartirQuantidade(item.quantidade, membros.length)
    setAtribuicao((a) => ({ ...a, [uid]: Object.fromEntries(membros.map((m, i) => [m.usuario, partes[i]!]).filter(([, q]) => (q as number) > 0)) }))
  }
  function devolver(uid: string, usuario: string) {
    setAtribuicao((a) => {
      const { [usuario]: _fora, ...resto } = a[uid] ?? {}
      return { ...a, [uid]: resto }
    })
  }
  const [arrastando, setArrastando] = useState<string | null>(null)
  const itemArrastado = butim.itens.find((i) => i.uid === arrastando)
  function aoSoltar(e: DragEndEvent) {
    if (e.over) darA(String(e.active.id), String(e.over.id))
  }

  function tirarItem(uid: string) {
    mudar({ ...butim, itens: butim.itens.filter((i) => i.uid !== uid) })
    setAtribuicao(({ [uid]: _fora, ...resto }) => resto)
  }
  function moeda(t: keyof Moedas, texto: string) {
    const n = Math.min(100_000_000, Math.max(0, Math.floor(Number(texto) || 0)))
    mudar({ ...butim, moedas: { ...butim.moedas, [t]: n } })
  }

  const conteudo = (usuario: string) => ({
    moedas: semMoedas[usuario] ? { pc: 0, pp: 0, pe: 0, po: 0, pl: 0 } : parte,
    itens: porPessoa[usuario] ?? [],
  })
  const vazio = (e: { moedas: Moedas; itens: ItemDoButim[] }) => e.itens.length === 0 && MOEDAS.every(([t]) => e.moedas[t] === 0)
  const aEntregar = membros.filter((m) => !vazio(conteudo(m.usuario)))

  async function entregar() {
    setEntregando(true)
    setErro('')
    // Um salvamento pendente levaria o butim de antes da entrega: as entregas salvam por conta própria.
    clearTimeout(espera.current)
    let atual = butim
    let atrib = atribuicao
    for (const m of aEntregar) {
      const e = conteudo(m.usuario)
      try {
        await enviarEntrega(c.id, m.usuario, m.personagem_id!, e)
      } catch {
        setErro(`Não foi possível entregar a ${nomeDe(m)}. Quem já recebeu não recebe de novo.`)
        break
      }
      // Cada entrega feita sai do butim na hora: se a próxima falhar, nada se repete.
      atual = {
        moedas: Object.fromEntries(MOEDAS.map(([t]) => [t, atual.moedas[t] - e.moedas[t]])) as unknown as Moedas,
        itens: atual.itens.map((i) => ({ ...i, quantidade: i.quantidade - (atrib[i.uid]?.[m.usuario] ?? 0) })).filter((i) => i.quantidade > 0),
      }
      atrib = Object.fromEntries(
        Object.entries(atrib).map(([uid, q]) => [uid, Object.fromEntries(Object.entries(q).filter(([u]) => u !== m.usuario))]),
      )
      setButim(atual)
      setAtribuicao(atrib)
      try {
        await salvarButim(c.id, atual)
      } catch {
        setSalvando('erro')
      }
    }
    setEntregando(false)
    void entregasDaCampanha(c.id).then(
      (e) => setEntregas([...e].sort((a, b) => b.id - a.id)),
      () => {},
    )
  }

  function poNoButim(s: TesouroSorteado) {
    mudar({ moedas: somarMoedas(butim.moedas, s.moedas), itens: [...butim.itens, ...s.itens] })
    setSorteando(false)
  }

  function salvarItem(item: ItemDoButim) {
    const existe = butim.itens.some((i) => i.uid === item.uid)
    mudar({ ...butim, itens: existe ? butim.itens.map((i) => (i.uid === item.uid ? item : i)) : [...butim.itens, item] })
    setEditando(null)
  }

  return (
    <div className="tesouro">
      <DndContext
        sensors={sensores}
        collisionDetection={ondeSoltou}
        onDragStart={(e) => setArrastando(String(e.active.id))}
        onDragCancel={() => setArrastando(null)}
        onDragEnd={(e) => {
          setArrastando(null)
          aoSoltar(e)
        }}
      >
        <section className="bloco" aria-labelledby="t-butim">
          <div className="bloco__cabeca">
            <h2 id="t-butim">Butim</h2>
            <span className="suave" role="status">
              {salvando === 'salvando' ? 'Salvando…' : salvando === 'erro' ? 'Não foi possível salvar' : ''}
            </span>
          </div>
          <div className="tesouro__moedas">
            {MOEDAS.map(([t, rotulo]) => (
              <label key={t} className="campo">
                <span className="rotulo">{rotulo}</span>
                <input
                  className="numeros"
                  inputMode="numeric"
                  name={`moeda-${t}`}
                  value={butim.moedas[t] || ''}
                  placeholder="0"
                  onChange={(e) => moeda(t, e.target.value)}
                />
              </label>
            ))}
          </div>
          <ul className="tesouro__lista">
            {butim.itens.map((i) => (
              <ItemArrastavel
                key={i.uid}
                item={i}
                livre={livre(i)}
                membros={membros}
                aoDar={(u) => darA(i.uid, u)}
                aoDividir={() => dividirEntreTodos(i.uid)}
                aoTirar={() => tirarItem(i.uid)}
                aoEditar={() => setEditando(i)}
              />
            ))}
          </ul>
          <div className="tesouro__acoes">
            <div className="tesouro__botoes">
              <button type="button" className="botao" onClick={() => setEditando('novo')}>
                <Icone nome="mais" />
                Adicionar item
              </button>
              {livros.length > 0 && (
                <button type="button" className="botao" onClick={() => setSorteando(true)}>
                  <Icone nome="dados" />
                  Sortear
                </button>
              )}
            </div>
            <span className="suave numeros">
              {valorEmPo(butim.moedas, butim.itens) > 0 ? `≈ ${formatarNumero(valorEmPo(butim.moedas, butim.itens))} PO` : ''}
            </span>
          </div>
        </section>

        <section className="bloco" aria-labelledby="t-distribuir">
          <h2 id="t-distribuir">Distribuir</h2>
          {membros.length === 0 ? (
            <p className="suave">Nenhum jogador com ficha de D&amp;D 5e vinculada.</p>
          ) : (
            <div className="tesouro__colunas">
              {membros.map((m) => (
                <Coluna
                  key={m.usuario}
                  membro={m}
                  conteudo={conteudo(m.usuario)}
                  comMoedas={!semMoedas[m.usuario]}
                  aoAlternarMoedas={() => setSemMoedas((s) => ({ ...s, [m.usuario]: !s[m.usuario] }))}
                  aoDevolver={(uid) => devolver(uid, m.usuario)}
                />
              ))}
            </div>
          )}
          {restantes.length > 0 && membros.length > 0 && (
            <p className="suave">Sem dono: {restantes.map((i) => (i.quantidade > 1 ? `${i.nome} ×${i.quantidade}` : i.nome)).join(', ')}</p>
          )}
          {MOEDAS.some(([t]) => sobra[t] > 0) && recebemMoedas.length > 0 && <p className="suave numeros">Sobram {resumoDeMoedas(sobra)}</p>}
          {erro && (
            <p className="aviso" role="alert">
              {erro}
            </p>
          )}
          <div className="tesouro__acoes">
            <button type="button" className="botao botao--primario" disabled={entregando || aEntregar.length === 0} onClick={() => void entregar()}>
              {entregando ? 'Entregando…' : 'Entregar nas fichas'}
            </button>
          </div>
        </section>
        <DragOverlay dropAnimation={null}>
          {itemArrastado && (
            <div className="tesouro__fantasma">
              <Icone nome="alca" />
              <strong>
                {itemArrastado.nome}
                {itemArrastado.quantidade > 1 && <span className="numeros"> ×{itemArrastado.quantidade}</span>}
              </strong>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {entregas.length > 0 && (
        <section className="bloco" aria-labelledby="t-entregas">
          <h2 id="t-entregas">Entregas</h2>
          <ul className="tesouro__lista">
            {entregas.slice(0, 12).map((e) => (
              <li key={e.id} className="tesouro__entrega">
                <div>
                  <strong>{nomes[e.usuario] ?? 'Jogador'}</strong>
                  <br />
                  <span className="suave numeros">{resumoDaEntrega(e)}</span>
                </div>
                <span className={e.aplicado ? 'etiqueta etiqueta--aliado' : 'etiqueta'}>{e.aplicado ? 'Na ficha' : 'Aguardando'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SorteioDeTesouro aberto={sorteando} livros={livros} aoFechar={() => setSorteando(false)} aoAdicionar={poNoButim} />
      <EditorDeItem
        aberto={editando !== null}
        inicial={editando === 'novo' ? null : editando}
        aoFechar={() => setEditando(null)}
        aoSalvar={salvarItem}
      />
    </div>
  )
}

function ItemArrastavel({
  item,
  livre,
  membros,
  aoDar,
  aoDividir,
  aoTirar,
  aoEditar,
}: {
  item: ItemDoButim
  livre: number
  membros: MembroDaMesa[]
  aoDar: (usuario: string) => void
  aoDividir: () => void
  aoTirar: () => void
  aoEditar: () => void
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: item.uid })
  return (
    <li ref={setNodeRef} className={`tesouro__item${isDragging ? ' tesouro__item--arrastando' : ''}`}>
      {membros.length > 0 && (
        <button type="button" className="tesouro__alca" aria-label={`Arrastar ${item.nome}`} {...attributes} {...listeners}>
          <Icone nome="alca" />
        </button>
      )}
      <div className="tesouro__nome">
        <strong>
          {item.nome}
          {item.quantidade > 1 && <span className="numeros"> ×{item.quantidade}</span>}
        </strong>
        <span className="suave">
          {[
            item.magico ? NOME_DA_RARIDADE[item.magico.raridade] : '',
            item.magico?.sintonia ? 'requer sintonia' : '',
            item.valorPo ? `${formatarNumero(item.valorPo)} PO cada` : '',
            livre < item.quantidade ? (livre === 0 ? 'todos com dono' : `${livre} sem dono`) : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>
      <label className="tesouro__dar">
        <select
          aria-label={`Dar ${item.nome} a`}
          value=""
          disabled={livre === 0 || membros.length === 0}
          onChange={(e) => {
            if (e.target.value === '*') aoDividir()
            else if (e.target.value) aoDar(e.target.value)
          }}
        >
          <option value="">Dar a…</option>
          {membros.map((m) => (
            <option key={m.usuario} value={m.usuario}>
              {nomeDe(m)}
            </option>
          ))}
          {item.quantidade > 1 && membros.length > 1 && <option value="*">Dividir entre todos</option>}
        </select>
      </label>
      <div className="tesouro__botoes">
        <button type="button" className="botao" aria-label={`Editar ${item.nome}`} onClick={aoEditar}>
          <Icone nome="editar" />
        </button>
        <button type="button" className="botao" aria-label={`Tirar ${item.nome} do butim`} onClick={aoTirar}>
          <Icone nome="lixo" />
        </button>
      </div>
    </li>
  )
}

function Coluna({
  membro,
  conteudo,
  comMoedas,
  aoAlternarMoedas,
  aoDevolver,
}: {
  membro: MembroDaMesa
  conteudo: { moedas: Moedas; itens: ItemDoButim[] }
  comMoedas: boolean
  aoAlternarMoedas: () => void
  aoDevolver: (uid: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: membro.usuario })
  const nome = nomeDe(membro)
  return (
    <section ref={setNodeRef} className={`tesouro__coluna${isOver ? ' tesouro__coluna--sobre' : ''}`} aria-label={`Butim de ${nome}`}>
      <h3>
        {nome}
        <span className="suave numeros">
          {' '}
          · {conteudo.itens.length} {conteudo.itens.length === 1 ? 'item' : 'itens'}
        </span>
      </h3>
      <p className="numeros tesouro__parte">{comMoedas ? resumoDeMoedas(conteudo.moedas) || '—' : 'Sem moedas'}</p>
      <label className="alternar">
        <input type="checkbox" checked={comMoedas} onChange={aoAlternarMoedas} />
        Moedas
      </label>
      <ul className="tesouro__lista">
        {conteudo.itens.map((i) => (
          <li key={i.uid} className="tesouro__com-dono">
            <span>
              {i.nome}
              {i.quantidade > 1 && <span className="numeros"> ×{i.quantidade}</span>}
            </span>
            <button type="button" className="botao" aria-label={`Devolver ${i.nome} de ${nome}`} onClick={() => aoDevolver(i.uid)}>
              <Icone nome="fechar" tamanho={16} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Cria ou edita um item do butim. Dá para partir de um item do catálogo (o livro preenche peso e preço) e mudar o que quiser. */
function EditorDeItem({
  aberto,
  inicial,
  aoFechar,
  aoSalvar,
}: {
  aberto: boolean
  /** Item que está sendo editado; sem ele, é um item novo. */
  inicial: ItemDoButim | null
  aoFechar: () => void
  aoSalvar: (i: ItemDoButim) => void
}) {
  // Item novo: primeiro se escolhe no catálogo (ou "Item em branco"), depois se edita. Item que já está no butim vai direto à edição.
  const [passo, setPasso] = useState<'catalogo' | 'editar'>('catalogo')
  const [busca, setBusca] = useState('')
  const [nome, setNome] = useState('')
  const [itemId, setItemId] = useState<string | null>(null)
  const [quantidade, setQuantidade] = useState('1')
  const [valor, setValor] = useState('')
  const [peso, setPeso] = useState('')
  const [magico, setMagico] = useState(false)
  const [raridade, setRaridade] = useState<Raridade>('incomum')
  const [sintonia, setSintonia] = useState(false)
  const [bonus, setBonus] = useState('0')
  const [notas, setNotas] = useState('')
  const [temArma, setTemArma] = useState(false)
  const [dados, setDados] = useState<Record<number, number>>({})
  const [tipoDano, setTipoDano] = useState<ArmaPropria['tipoDano']>('cortante')
  const [alcanceDaArma, setAlcanceDaArma] = useState<ArmaPropria['alcance']>('corpo')
  const [categoria, setCategoria] = useState<CategoriaArma>('simples')
  const [propriedades, setPropriedades] = useState<PropriedadeArma[]>([])
  const [distancia, setDistancia] = useState<[string, string]>(['', ''])
  const [versatil, setVersatil] = useState<string | undefined>()

  function carregarArma(a?: ArmaPropria) {
    setTemArma(!!a)
    setDados(a ? contarDados(a.dano) : {})
    setTipoDano(a?.tipoDano ?? 'cortante')
    setAlcanceDaArma(a?.alcance ?? 'corpo')
    setCategoria(a?.categoria ?? 'simples')
    setPropriedades(a?.propriedades ?? [])
    setDistancia(a?.distancia ? [String(a.distancia[0]), String(a.distancia[1])] : ['', ''])
    setVersatil(a?.versatil)
  }
  const dano = montarDano(dados)
  const somarDado = (l: number) => setDados((d) => ({ ...d, [l]: Math.min(99, (d[l] ?? 0) + 1) }))
  const tirarDado = (l: number) => setDados((d) => ({ ...d, [l]: Math.max(0, (d[l] ?? 0) - 1) }))

  // Abre sempre com os campos do item editado, ou vazios para um item novo.
  useEffect(() => {
    if (!aberto) return
    setPasso(inicial ? 'editar' : 'catalogo')
    setBusca('')
    setNome(inicial?.nome ?? '')
    setItemId(inicial?.itemId ?? null)
    setQuantidade(String(inicial?.quantidade ?? 1))
    setValor(inicial?.valorPo ? String(inicial.valorPo) : '')
    setPeso(inicial?.peso ? String(inicial.peso) : '')
    setMagico(!!inicial?.magico)
    setRaridade(inicial?.magico?.raridade ?? 'incomum')
    setSintonia(inicial?.magico?.sintonia ?? false)
    setBonus(String(inicial?.magico?.bonus ?? 0))
    setNotas(inicial?.notas ?? '')
    carregarArma(inicial?.arma)
  }, [aberto, inicial])

  const resultados = useMemo(() => buscarNoCatalogo(busca, 500), [busca])

  function partirDe(id: string) {
    const base = itemDoCatalogo(id)
    if (!base) return
    setNome(base.nome)
    setItemId(base.itemId ?? null)
    setValor(base.valorPo ? String(base.valorPo) : '')
    setPeso(base.peso ? String(base.peso) : '')
    carregarArma(base.arma)
    setPasso('editar')
  }

  function emBranco() {
    setNome('')
    setItemId(null)
    setValor('')
    setPeso('')
    carregarArma(undefined)
    setPasso('editar')
  }

  const decimal = (t: string) => Math.max(0, Number(t.replace(',', '.')) || 0)

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (!nome.trim() || (temArma && !dano)) return
    const q = Math.min(9999, Math.max(1, Math.floor(Number(quantidade) || 1)))
    const item: ItemDoButim = {
      uid: inicial?.uid ?? novoId('butim'),
      nome: nome.trim(),
      quantidade: q,
      peso: decimal(peso),
      ...(valor ? { valorPo: decimal(valor) } : {}),
      ...(itemId ? { itemId } : {}),
      ...(magico ? { magico: { raridade, sintonia, sintonizado: false, bonus: Number(bonus) || 0 } } : {}),
      ...(temArma
        ? {
            arma: {
              categoria,
              alcance: alcanceDaArma,
              dano,
              tipoDano,
              propriedades,
              ...(versatil ? { versatil } : {}),
              ...(distancia[0] && distancia[1] ? { distancia: [Number(distancia[0]) || 0, Number(distancia[1]) || 0] as [number, number] } : {}),
            },
          }
        : {}),
      ...(inicial?.cargas ? { cargas: inicial.cargas } : {}),
      ...(notas.trim() ? { notas: notas.trim() } : {}),
    }
    aoSalvar(item)
  }

  return (
    <Dialogo aberto={aberto} titulo={inicial ? 'Editar item do butim' : 'Adicionar item ao butim'} aoFechar={aoFechar}>
      {passo === 'catalogo' ? (
        <div className="tesouro__form">
          <label className="campo">
            <span className="rotulo">Buscar</span>
            <input name="busca" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" />
          </label>
          <ul className="tesouro__catalogo">
            <li>
              <button type="button" className="tesouro__opcao tesouro__opcao--branco" onClick={emBranco}>
                <strong>Item em branco</strong>
                <Icone nome="mais" tamanho={18} />
              </button>
            </li>
            {resultados.map((i) => (
              <li key={i.id}>
                <button type="button" className="tesouro__opcao" onClick={() => partirDe(i.id)}>
                  <strong>{i.nome}</strong>
                  <span className="suave numeros">
                    {formatarNumero(i.peso)} kg · {formatarNumero(i.precoPo)} PO
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <form className="tesouro__form" onSubmit={enviar}>
          {!inicial && (
            <button type="button" className="botao tesouro__voltar" onClick={() => setPasso('catalogo')}>
              <Icone nome="voltar" tamanho={18} />
              Catálogo
            </button>
          )}
          <label className="campo">
            <span className="rotulo">Nome</span>
            <input name="nome" value={nome} onChange={(e) => setNome(e.target.value)} required autoComplete="off" />
          </label>
          <div className="tesouro__tres">
            <label className="campo">
              <span className="rotulo">Quantidade</span>
              <input name="quantidade" inputMode="numeric" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
            </label>
            <label className="campo">
              <span className="rotulo">Valor (PO)</span>
              <input name="valor" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
            </label>
            <label className="campo">
              <span className="rotulo">Peso (kg)</span>
              <input name="peso" inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} />
            </label>
          </div>
          <label className="alternar">
            <input type="checkbox" checked={magico} onChange={(e) => setMagico(e.target.checked)} />
            Item mágico
          </label>
          {magico && (
            <>
              <div className="tesouro__duas">
                <label className="campo">
                  <span className="rotulo">Raridade</span>
                  <select name="raridade" value={raridade} onChange={(e) => setRaridade(e.target.value as Raridade)}>
                    {RARIDADES.map(([id, r]) => (
                      <option key={id} value={id}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo">
                  <span className="rotulo">Bônus</span>
                  <select name="bonus" value={bonus} onChange={(e) => setBonus(e.target.value)}>
                    {['0', '1', '2', '3'].map((b) => (
                      <option key={b} value={b}>
                        {b === '0' ? 'Nenhum' : `+${b}`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="alternar">
                <input type="checkbox" checked={sintonia} onChange={(e) => setSintonia(e.target.checked)} />
                Requer sintonização
              </label>
            </>
          )}
          <label className="alternar">
            <input type="checkbox" checked={temArma} onChange={(e) => setTemArma(e.target.checked)} />
            Arma
          </label>
          {temArma && (
            <fieldset className="tesouro__arma">
              <legend className="rotulo">Dano</legend>
              <div className="tesouro__dados">
                {DADOS_DE_DANO.map((l) => (
                  <button key={l} type="button" className="botao tesouro__dado" aria-label={`Somar um d${l} ao dano`} onClick={() => somarDado(l)}>
                    d{l}
                  </button>
                ))}
              </div>
              <div className="tesouro__dano">
                {dano ? (
                  DADOS_DE_DANO.filter((l) => (dados[l] ?? 0) > 0).map((l) => (
                    <button
                      key={l}
                      type="button"
                      className="tesouro__ficha numeros"
                      aria-label={`Tirar um d${l} do dano`}
                      onClick={() => tirarDado(l)}
                    >
                      {dados[l]}d{l} ×
                    </button>
                  ))
                ) : (
                  <span className="suave">Sem dados</span>
                )}
              </div>
              <div className="tesouro__duas">
                <label className="campo">
                  <span className="rotulo">Tipo de dano</span>
                  <select name="tipoDano" value={tipoDano} onChange={(e) => setTipoDano(e.target.value as ArmaPropria['tipoDano'])}>
                    {TIPOS_DE_DANO.map(([id, t]) => (
                      <option key={id} value={id}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo">
                  <span className="rotulo">Ataque</span>
                  <select name="alcanceDaArma" value={alcanceDaArma} onChange={(e) => setAlcanceDaArma(e.target.value as ArmaPropria['alcance'])}>
                    <option value="corpo">Corpo a corpo</option>
                    <option value="distancia">À distância</option>
                  </select>
                </label>
              </div>
              <label className="campo">
                <span className="rotulo">Categoria</span>
                <select name="categoria" value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaArma)}>
                  <option value="simples">Simples</option>
                  <option value="marcial">Marcial</option>
                </select>
              </label>
              <div className="tesouro__propriedades">
                {PROPRIEDADES_DA_ARMA.map(([id, r]) => (
                  <label key={id} className="alternar">
                    <input
                      type="checkbox"
                      checked={propriedades.includes(id)}
                      onChange={(e) => setPropriedades((l) => (e.target.checked ? [...l, id] : l.filter((x) => x !== id)))}
                    />
                    {r}
                  </label>
                ))}
              </div>
              {alcanceDaArma === 'distancia' && (
                <div className="tesouro__duas">
                  <label className="campo">
                    <span className="rotulo">Alcance normal (m)</span>
                    <input
                      name="alcanceNormal"
                      inputMode="numeric"
                      value={distancia[0]}
                      onChange={(e) => setDistancia([e.target.value, distancia[1]])}
                    />
                  </label>
                  <label className="campo">
                    <span className="rotulo">Alcance longo (m)</span>
                    <input
                      name="alcanceLongo"
                      inputMode="numeric"
                      value={distancia[1]}
                      onChange={(e) => setDistancia([distancia[0], e.target.value])}
                    />
                  </label>
                </div>
              )}
            </fieldset>
          )}
          <label className="campo">
            <span className="rotulo">Notas</span>
            <input name="notas" value={notas} onChange={(e) => setNotas(e.target.value)} autoComplete="off" />
          </label>
          <button type="submit" className="botao botao--primario" disabled={!nome.trim() || (temArma && !dano)}>
            {inicial ? 'Salvar' : 'Adicionar'}
          </button>
        </form>
      )}
    </Dialogo>
  )
}

const NOME_DO_TEMA: Record<string, string> = { arcano: 'Arcanos', belico: 'Bélicos', utilitario: 'Utilitários', religioso: 'Religiosos' }

/** Sorteia moedas, gemas, arte e itens mágicos pelas tabelas de tesouro e deixa pôr o resultado no butim. */
function SorteioDeTesouro({
  aberto,
  livros,
  aoFechar,
  aoAdicionar,
}: {
  aberto: boolean
  livros: TabelasDoLivro[]
  aoFechar: () => void
  aoAdicionar: (s: TesouroSorteado) => void
}) {
  const [livroId, setLivroId] = useState('')
  const [tipo, setTipo] = useState<'pilha' | 'individual'>('pilha')
  const [nd, setNd] = useState<NivelDeDesafio>('0-4')
  const [criaturas, setCriaturas] = useState('1')
  const [tema, setTema] = useState('')
  const [resultado, setResultado] = useState<TesouroSorteado | null>(null)

  useEffect(() => {
    if (aberto) {
      setResultado(null)
      setLivroId((atual) => (livros.some((l) => l.id === atual) ? atual : (livros[0]?.id ?? '')))
    }
  }, [aberto, livros])

  const livro = livros.find((l) => l.id === livroId)
  const niveis = livro ? temNiveis(livro.tabelas, tipo) : []
  const nivel = niveis.includes(nd) ? nd : (niveis[0] ?? nd)
  const covil = !!livro && temCovil(livro.tabelas)
  const temas = livro?.tabelas.temas ?? []

  function sortear() {
    if (!livro) return
    const r =
      tipo === 'pilha'
        ? covil
          ? sortearCovil(livro.tabelas, nivel, tema || null, Math.random)
          : sortearPilha(livro.tabelas, nivel, Math.random)
        : sortearIndividual(livro.tabelas, nivel, Number(criaturas) || 1, Math.random)
    setResultado(r)
  }
  const mudou =
    <T,>(f: (v: T) => void) =>
    (v: T) => {
      f(v)
      setResultado(null)
    }

  return (
    <Dialogo aberto={aberto} titulo="Sortear tesouro" aoFechar={aoFechar}>
      <div className="tesouro__form">
        {livros.length > 1 && (
          <div className="segmentos segmentos--iguais" role="group" aria-label="Livro">
            {livros.map((l) => (
              <button key={l.id} type="button" aria-pressed={l.id === livroId} onClick={() => mudou(setLivroId)(l.id)}>
                {l.edicao}
              </button>
            ))}
          </div>
        )}
        <div className="segmentos segmentos--iguais" role="group" aria-label="Tipo de tesouro">
          <button type="button" aria-pressed={tipo === 'pilha'} onClick={() => mudou(setTipo)('pilha')}>
            {covil ? 'Tesouro de covil' : 'Pilha de tesouro'}
          </button>
          <button type="button" aria-pressed={tipo === 'individual'} onClick={() => mudou(setTipo)('individual')}>
            Individual
          </button>
        </div>
        <div className="campo">
          <span className="rotulo" id="sorteio-nd">
            Nível de desafio
          </span>
          <div className="segmentos" role="group" aria-labelledby="sorteio-nd">
            {NIVEIS_DE_DESAFIO.filter((n) => niveis.includes(n)).map((n) => (
              <button key={n} type="button" aria-pressed={n === nivel} onClick={() => mudou(setNd)(n)}>
                {ROTULO_DO_ND[n]}
              </button>
            ))}
          </div>
        </div>
        {tipo === 'pilha' && covil && temas.length > 0 && (
          <div className="campo">
            <span className="rotulo" id="sorteio-tema">
              Tema dos itens
            </span>
            <div className="segmentos" role="group" aria-labelledby="sorteio-tema">
              <button type="button" aria-pressed={tema === ''} onClick={() => mudou(setTema)('')}>
                Qualquer
              </button>
              {temas.map((t) => (
                <button key={t} type="button" aria-pressed={t === tema} onClick={() => mudou(setTema)(t)}>
                  {NOME_DO_TEMA[t] ?? t}
                </button>
              ))}
            </div>
          </div>
        )}
        {tipo === 'individual' && (
          <label className="campo">
            <span className="rotulo">Criaturas</span>
            <input name="criaturas" inputMode="numeric" value={criaturas} onChange={(e) => mudou(setCriaturas)(e.target.value)} />
          </label>
        )}
        {resultado ? (
          <>
            <ul className="tesouro__sorteio" aria-label="Resultado do sorteio">
              {MOEDAS.some(([t]) => resultado.moedas[t] > 0) && (
                <li>
                  <strong className="numeros">{resumoDeMoedas(resultado.moedas)}</strong>
                </li>
              )}
              {resultado.itens.map((i) => (
                <li key={i.uid}>
                  <span>
                    {i.nome}
                    {i.quantidade > 1 ? ` ×${i.quantidade}` : ''}
                  </span>
                  <span className="suave numeros">
                    {i.magico ? NOME_DA_RARIDADE[i.magico.raridade] : i.valorPo ? `${formatarNumero(i.valorPo)} PO cada` : ''}
                  </span>
                </li>
              ))}
            </ul>
            <p className="suave numeros">≈ {formatarNumero(valorEmPo(resultado.moedas, resultado.itens))} PO</p>
            <div className="tesouro__acoes">
              <button type="button" className="botao" onClick={sortear}>
                <Icone nome="dados" />
                Sortear de novo
              </button>
              <button type="button" className="botao botao--primario" onClick={() => aoAdicionar(resultado)}>
                Pôr no butim
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="botao botao--primario" disabled={!livro || niveis.length === 0} onClick={sortear}>
            <Icone nome="dados" />
            Sortear
          </button>
        )}
      </div>
    </Dialogo>
  )
}
