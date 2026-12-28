import { useRef, useState, type CSSProperties } from 'react'
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDndContext,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { lerTrilhas, salvarTrilhas, type MinhaCampanha } from '../../../nuvem/campanhas'
import { alternarRepetir, avisarRemocao, faixaAtual, tocarCena, usarPlayer } from '../../../trilhas/estado'
import {
  LIMITE_DAS_TRILHAS,
  moverFaixaParaCena,
  moverItem,
  novaCena,
  novaFaixa,
  reconhecerLink,
  tamanhoDasTrilhas,
  type Cena,
  type Faixa,
  type Servico,
  type Trilhas as ListaDeTrilhas,
} from '../../../trilhas/trilhas'
import { Icone } from '../../componentes/Icone'
import { MenuDeAcoes } from '../../componentes/MenuDeAcoes'
import { useCarga } from './usarCarga'

const NOME_SERVICO: Record<Servico, string> = { youtube: 'YouTube', spotify: 'Spotify', link: 'Link' }
const ID_CENA = 'cena:'

/** Trilhas sonoras do mestre: cada cena é uma pasta de faixas do YouTube e do Spotify. Quem toca é a barra do player, que vale em todo o app. */
export function Trilhas({ c }: { c: MinhaCampanha }) {
  const carga = useCarga(() => lerTrilhas(c.id), [c.id])
  return (
    <div className="trilhas">
      <section className="bloco" aria-labelledby="t-trilhas">
        <h2 id="t-trilhas">Trilhas sonoras</h2>
      </section>
      {carga.dados ? <Cenas c={c} inicial={carga.dados} /> : <p className="suave">{carga.erro || 'Carregando…'}</p>}
    </div>
  )
}

/** Uma faixa solta sobre uma cena vai para ela; faixa sobre faixa reordena; cena sobre cena reordena as cenas. */
const colisao: CollisionDetection = (args) => {
  const dentro = pointerWithin(args)
  return dentro.length ? dentro : closestCenter(args)
}

function Cenas({ c, inicial }: { c: MinhaCampanha; inicial: ListaDeTrilhas }) {
  const [trilhas, setTrilhas] = useState(inicial)
  const [estado, setEstado] = useState('')
  const [nomeNovo, setNomeNovo] = useState<string | null>(null)
  const [selecionada, setSelecionada] = useState(inicial.cenas[0]?.id ?? '')
  /** No celular a lista e a cena não cabem juntas: `aberta` mostra a cena no lugar da lista. */
  const [aberta, setAberta] = useState(false)

  // Uma gravação por vez, sempre da lista mais nova (como no escudo).
  const fila = useRef<{ gravando: boolean; proxima: ListaDeTrilhas | null }>({ gravando: false, proxima: null })
  const gravar = async () => {
    const f = fila.current
    if (f.gravando) return
    f.gravando = true
    let erro = ''
    while (f.proxima) {
      const l = f.proxima
      f.proxima = null
      try {
        await salvarTrilhas(c.id, l)
        erro = ''
      } catch (e) {
        erro = e instanceof Error ? e.message : 'Não foi possível salvar.'
      }
    }
    f.gravando = false
    setEstado(erro)
  }
  const salvar = (novo: ListaDeTrilhas) => {
    if (tamanhoDasTrilhas(novo) > LIMITE_DAS_TRILHAS) {
      setEstado('As trilhas passaram do limite. Apague alguma faixa ou cena.')
      return false
    }
    setTrilhas(novo)
    setEstado('')
    fila.current.proxima = novo
    void gravar()
    return true
  }
  const trocarCena = (id: string, f: (c: Cena) => Cena) => salvar({ cenas: trilhas.cenas.map((x) => (x.id === id ? f(x) : x)) })

  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const cena = trilhas.cenas.find((x) => x.id === selecionada) ?? trilhas.cenas[0]
  const idsDasCenas = trilhas.cenas.map((x) => ID_CENA + x.id)

  const aoSoltar = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const alvo = String(over.id)
    if (active.data.current?.tipo === 'cena') {
      if (!alvo.startsWith(ID_CENA)) return
      salvar({ cenas: moverItem(trilhas.cenas, idsDasCenas.indexOf(String(active.id)), idsDasCenas.indexOf(alvo)) })
    } else if (alvo.startsWith(ID_CENA)) {
      salvar(moverFaixaParaCena(trilhas, String(active.id), alvo.slice(ID_CENA.length)))
    } else if (cena) {
      const ids = cena.faixas.map((f) => f.id)
      trocarCena(cena.id, (x) => ({ ...x, faixas: moverItem(x.faixas, ids.indexOf(String(active.id)), ids.indexOf(alvo)) }))
    }
  }

  const apagarCena = (alvo: Cena) => {
    avisarRemocao(alvo.id)
    const i = trilhas.cenas.findIndex((x) => x.id === alvo.id)
    const resto = trilhas.cenas.filter((x) => x.id !== alvo.id)
    if (salvar({ cenas: resto })) {
      setSelecionada(resto[Math.min(i, resto.length - 1)]?.id ?? '')
      setAberta(false)
    }
  }

  const criar = (e: React.FormEvent) => {
    e.preventDefault()
    const nova = novaCena(nomeNovo ?? '')
    if (salvar({ cenas: [...trilhas.cenas, nova] })) {
      setNomeNovo(null)
      setSelecionada(nova.id)
      setAberta(true)
    }
  }

  const formulario = (
    <>
      {nomeNovo !== null && (
        <form className="trilhas__nova" onSubmit={criar}>
          <label className="campo">
            <span className="rotulo">Nome da nova cena</span>
            <input
              value={nomeNovo}
              onChange={(e) => setNomeNovo(e.target.value)}
              placeholder="Taverna, Combate na ponte…"
              autoComplete="off"
              autoFocus
            />
          </label>
          <button type="submit" className="botao botao--primario">
            Criar
          </button>
          <button type="button" className="botao" onClick={() => setNomeNovo(null)}>
            Cancelar
          </button>
        </form>
      )}
      {estado && (
        <p className="aviso" role="alert">
          {estado}
        </p>
      )}
    </>
  )

  if (!trilhas.cenas.length)
    return (
      <div className="trilhas__sem-cena">
        <button type="button" className="botao botao--primario" onClick={() => setNomeNovo('')}>
          <Icone nome="mais" />
          Nova cena
        </button>
        {formulario}
        <p className="suave">Nenhuma cena ainda.</p>
      </div>
    )

  return (
    <div className={`anotacoes trilhas__cenas${aberta ? ' anotacoes--com-nota' : ''}`}>
      <section className="bloco" aria-labelledby="t-cenas">
        <h2 id="t-cenas" className="anotacoes__titulo-oculto">
          Cenas
        </h2>
        <div className="anotacoes__barra">
          <button type="button" className="botao botao--primario" onClick={() => setNomeNovo('')}>
            <Icone nome="mais" />
            Nova cena
          </button>
        </div>
        {formulario}
        <DndContext
          sensors={sensores}
          collisionDetection={colisao}
          onDragEnd={aoSoltar}
          accessibility={{ screenReaderInstructions: { draggable: 'Para mover, aperte espaço, use as setas e aperte espaço de novo para soltar.' } }}
        >
          <div className="anotacoes__painel">
            <div className="anotacoes__lista">
              <nav className="anotacoes__arvore" aria-label="Cenas">
                <SortableContext items={idsDasCenas} strategy={verticalListSortingStrategy}>
                  {trilhas.cenas.map((x) => (
                    <LinhaDaCena
                      key={x.id}
                      cena={x}
                      atual={x.id === cena?.id}
                      aoAbrir={() => {
                        setSelecionada(x.id)
                        setAberta(true)
                      }}
                    />
                  ))}
                </SortableContext>
              </nav>
            </div>
            <div className="anotacoes__detalhe">
              {cena && (
                <DetalheDaCena
                  key={cena.id}
                  campanhaId={c.id}
                  cena={cena}
                  cenas={trilhas.cenas}
                  aoVoltar={() => setAberta(false)}
                  aoMudar={(f) => trocarCena(cena.id, f)}
                  aoMoverFaixa={(faixaId, destino) => salvar(moverFaixaParaCena(trilhas, faixaId, destino))}
                  aoMoverCena={(delta) => {
                    const i = trilhas.cenas.findIndex((x) => x.id === cena.id)
                    salvar({ cenas: moverItem(trilhas.cenas, i, i + delta) })
                  }}
                  aoApagar={() => apagarCena(cena)}
                />
              )}
            </div>
          </div>
        </DndContext>
      </section>
    </div>
  )
}

function LinhaDaCena({ cena, atual, aoAbrir }: { cena: Cena; atual: boolean; aoAbrir: () => void }) {
  const { active } = useDndContext()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } = useSortable({
    id: ID_CENA + cena.id,
    data: { tipo: 'cena' },
  })
  const faixaNoAr = active !== null && active.data.current?.tipo === 'faixa'
  const { onKeyDown: _teclado, ...arrastar } = listeners ?? {}
  void _teclado
  // Com uma faixa no ar, as cenas ficam paradas: só a que está embaixo da faixa se destaca.
  const estilo: CSSProperties = {
    transform: faixaNoAr ? undefined : CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : undefined,
  }
  const alvo = faixaNoAr && isOver && !cena.faixas.some((f) => f.id === active?.id)
  return (
    <div className="anotacoes__grupo" ref={setNodeRef} style={estilo}>
      <button
        type="button"
        className={`anotacoes__pasta${atual ? ' anotacoes__pasta--atual' : ''}${alvo ? ' anotacoes__pasta--alvo' : ''}`}
        aria-current={atual ? 'true' : undefined}
        onClick={aoAbrir}
        {...attributes}
        role={undefined}
        aria-roledescription="cena arrastável"
        {...arrastar}
      >
        <Icone nome="pasta" tamanho={18} />
        <span className="anotacoes__pasta-nome">{cena.nome}</span>
        <span className="anotacoes__pasta-conta">{cena.faixas.length}</span>
      </button>
    </div>
  )
}

function DetalheDaCena({
  campanhaId,
  cena,
  cenas,
  aoVoltar,
  aoMudar,
  aoMoverFaixa,
  aoMoverCena,
  aoApagar,
}: {
  campanhaId: string
  cena: Cena
  cenas: Cena[]
  aoVoltar: () => void
  aoMudar: (f: (c: Cena) => Cena) => boolean
  aoMoverFaixa: (faixaId: string, destino: string) => void
  aoMoverCena: (delta: number) => void
  aoApagar: () => void
}) {
  const player = usarPlayer()
  const [nome, setNome] = useState(cena.nome)
  const [url, setUrl] = useState('')
  const [erro, setErro] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const tocandoAqui = player.cena?.id === cena.id
  const atual = tocandoAqui ? faixaAtual(player) : null
  const indice = cenas.findIndex((x) => x.id === cena.id)
  const primeiraTocavel = cena.faixas.findIndex((f) => f.servico !== 'link')

  const adicionar = (e: React.FormEvent) => {
    e.preventDefault()
    const texto = url.trim()
    if (!texto) return setErro('Cole o link da música.')
    if (reconhecerLink(texto).servico === 'link' && !/^https?:\/\//i.test(texto)) return setErro('Cole um link que comece com https://.')
    if (aoMudar((x) => ({ ...x, faixas: [...x.faixas, novaFaixa(texto)] }))) {
      setUrl('')
      setErro('')
    }
  }

  return (
    <section className="trilhas__cena" aria-label={`Cena ${cena.nome}`}>
      <button type="button" className="botao anotacoes__voltar trilhas__voltar" onClick={aoVoltar}>
        <Icone nome="voltar" />
        Cenas
      </button>
      <div className="trilhas__cabeca">
        <label className="campo trilhas__nome">
          <span className="rotulo">Nome da cena</span>
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            onBlur={() => nome.trim() !== cena.nome && aoMudar((x) => ({ ...x, nome: nome.trim() || 'Cena' }))}
          />
        </label>
        <div className="trilhas__acoes">
          <button
            type="button"
            className="botao botao--primario"
            disabled={primeiraTocavel < 0}
            onClick={() => tocarCena(campanhaId, cena, primeiraTocavel)}
          >
            <Icone nome="tocar" preenchido />
            Tocar cena
          </button>
          <RepetirCena />
          <MenuDeAcoes
            rotulo={`Mais ações da cena ${cena.nome}`}
            acoes={[
              { texto: 'Subir cena', aoEscolher: () => aoMoverCena(-1), desabilitado: indice <= 0 },
              { texto: 'Descer cena', aoEscolher: () => aoMoverCena(1), desabilitado: indice >= cenas.length - 1 },
              confirmando
                ? { texto: 'Apagar mesmo?', aoEscolher: aoApagar, perigo: true }
                : { texto: 'Apagar cena', aoEscolher: () => setConfirmando(true), perigo: true, manter: true },
            ]}
          />
        </div>
      </div>

      <ol className="trilhas__faixas">
        <SortableContext items={cena.faixas.map((f) => f.id)} strategy={verticalListSortingStrategy}>
          {cena.faixas.map((f, i) => (
            <LinhaDaFaixa
              key={f.id}
              faixa={f}
              outras={cenas.filter((x) => x.id !== cena.id)}
              tocando={atual?.id === f.id && player.tocando}
              atual={atual?.id === f.id}
              aoTocar={() => tocarCena(campanhaId, cena, i)}
              aoRenomear={(novo) => aoMudar((x) => ({ ...x, faixas: x.faixas.map((y) => (y.id === f.id ? { ...y, nome: novo || y.nome } : y)) }))}
              aoMover={(destino) => aoMoverFaixa(f.id, destino)}
              aoApagar={() => {
                avisarRemocao(cena.id, f.id)
                aoMudar((x) => ({ ...x, faixas: x.faixas.filter((y) => y.id !== f.id) }))
              }}
            />
          ))}
        </SortableContext>
      </ol>

      <form className="trilhas__adicionar" onSubmit={adicionar}>
        <label className="campo trilhas__link">
          <span className="sr-only">Link da música</span>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Colar link do YouTube ou Spotify"
            autoComplete="off"
            inputMode="url"
            aria-label={`Link da música na cena ${cena.nome}`}
          />
        </label>
        <button type="submit" className="botao" aria-label={`Adicionar faixa na cena ${cena.nome}`}>
          <Icone nome="mais" />
          Adicionar
        </button>
        <p className="aviso-campo" role="alert">
          {erro}
        </p>
      </form>
    </section>
  )
}

function RepetirCena() {
  const player = usarPlayer()
  return (
    <button
      type="button"
      className="botao botao--fantasma botao--icone"
      aria-pressed={player.repetir}
      onClick={alternarRepetir}
      aria-label="Repetir a cena"
      title="Repetir a cena"
    >
      <Icone nome="repetir" />
    </button>
  )
}

function LinhaDaFaixa({
  faixa,
  outras,
  tocando,
  atual,
  aoTocar,
  aoRenomear,
  aoMover,
  aoApagar,
}: {
  faixa: Faixa
  outras: Cena[]
  tocando: boolean
  atual: boolean
  aoTocar: () => void
  aoRenomear: (nome: string) => void
  aoMover: (destino: string) => void
  aoApagar: () => void
}) {
  const [renomeando, setRenomeando] = useState(false)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: faixa.id,
    data: { tipo: 'faixa' },
  })
  const estilo: CSSProperties = { transform: CSS.Translate.toString(transform), transition, opacity: isDragging ? 0.55 : undefined }
  return (
    <li
      ref={setNodeRef}
      style={estilo}
      className={`trilhas__faixa${atual ? ' trilhas__faixa--atual' : ''}${isDragging ? ' trilhas__faixa--levando' : ''}`}
    >
      <button type="button" ref={setActivatorNodeRef} className="trilhas__alca" aria-label={`Arrastar ${faixa.nome}`} {...attributes} {...listeners}>
        <Icone nome="alca" tamanho={18} />
      </button>
      {faixa.servico === 'link' ? (
        <a
          className="botao botao--fantasma"
          href={faixa.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir ${faixa.nome} em outra aba`}
        >
          Abrir
        </a>
      ) : (
        <button
          type="button"
          className={`botao botao--icone${atual ? ' botao--primario' : ''}`}
          onClick={aoTocar}
          aria-label={`Tocar ${faixa.nome}`}
          aria-pressed={tocando}
          title="Tocar"
        >
          <Icone nome={tocando ? 'pausar' : 'tocar'} preenchido={!tocando} />
        </button>
      )}
      {renomeando ? (
        <input
          className="trilhas__faixa-renomear"
          defaultValue={faixa.nome}
          aria-label={`Novo nome de ${faixa.nome}`}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onBlur={(e) => {
            aoRenomear(e.currentTarget.value.trim())
            setRenomeando(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') setRenomeando(false)
          }}
        />
      ) : (
        <span className="trilhas__faixa-nome">
          {faixa.nome} <span className="etiqueta">{NOME_SERVICO[faixa.servico]}</span>
        </span>
      )}
      <MenuDeAcoes
        rotulo={`Mais ações de ${faixa.nome}`}
        acoes={[
          { texto: 'Renomear', aoEscolher: () => setRenomeando(true) },
          ...outras.map((o, i) => ({
            texto: `Mover para ${o.nome}`,
            aoEscolher: () => aoMover(o.id),
            grupo: i === 0 ? 'Mover para a cena' : undefined,
          })),
          { texto: 'Apagar faixa', aoEscolher: aoApagar, perigo: true },
        ]}
      />
    </li>
  )
}
