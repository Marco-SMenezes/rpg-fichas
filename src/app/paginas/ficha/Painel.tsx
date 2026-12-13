import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState, type CSSProperties, type ReactNode } from 'react'
import {
  alternarOculto,
  colunasDaSecao,
  LARGURAS,
  MAX_COLUNAS,
  moverAntesDe,
  moverParaColuna,
  moverParaSecao,
  moverUmPasso,
  mudarLargura,
  type ItemLayout,
  type Layout,
  type Tela,
} from '../../../layout/layout'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { SECOES, type Bloco } from './blocos'
import type { PropsBloco } from './contexto'

const NOME_LARGURA: Record<number, string> = { 3: '¼', 4: '⅓', 6: '½', 8: '⅔', 9: '¾', 12: 'Inteira' }
const NOME_LARGURA_ESTREITA: Record<number, string> = { 3: '½', 6: 'Inteira' }
/**
 * Enquanto se arrasta, os outros blocos ficam parados: com alturas tão diferentes, abrir espaço deslocando-os
 * jogava blocos uns por cima dos outros. Quem mostra onde o bloco vai cair é o contorno do alvo.
 */
const semDeslocar = () => null

/** Soltar além da última coluna cria uma coluna nova (`moverParaColuna` limita ao máximo da tela). */
const COLUNA_NOVA = 99

interface Props extends PropsBloco {
  blocos: Bloco[]
  layout: Layout
  /** Aba mostrada: só os blocos dela aparecem. */
  secao: string
  /** Aba Personalizada: esconder é pelo olho, e não há troca de aba. */
  abaPersonalizada?: boolean
  tela: Tela
  editando: boolean
  aoMudarLayout: (l: Layout) => void
}

export function Painel({ blocos, layout, secao, tela, editando, aoMudarLayout, abaPersonalizada = false, ...propsBloco }: Props) {
  const [ajustando, setAjustando] = useState<string | null>(null)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const porId = new Map(blocos.map((b) => [b.id, b]))
  const daAba = layout.filter((x) => x.secao === secao)
  const visiveis = daAba.filter((x) => !x.oculto)
  const ocultos = daAba.filter((x) => x.oculto)
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const colunas = colunasDaSecao(layout, secao)
  const cabeNova = colunas.length < MAX_COLUNAS[tela]

  // Soltar em cima de um bloco: entra na coluna dele, naquela posição. No fim de uma coluna: vai para o fim dela.
  const aoSoltar = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const id = String(active.id)
    const alvo = String(over.id)
    if (alvo.startsWith('fim:')) aoMudarLayout(moverParaColuna(layout, id, Number(alvo.slice(4)), tela))
    else if (alvo === 'nova') aoMudarLayout(moverParaColuna(layout, id, COLUNA_NOVA, tela))
    else aoMudarLayout(moverAntesDe(layout, id, alvo))
  }

  const blocoAjustado = ajustando ? porId.get(ajustando) : undefined
  const itemAjustado = layout.find((x) => x.id === ajustando)
  const nomes = tela === 'larga' ? NOME_LARGURA : NOME_LARGURA_ESTREITA
  const indiceAjustado = itemAjustado ? colunas.findIndex((c) => c.coluna === itemAjustado.coluna) : -1

  return (
    <>
      <DndContext
        sensors={sensores}
        collisionDetection={closestCenter}
        onDragStart={({ active }) => setArrastando(String(active.id))}
        onDragEnd={(e) => {
          setArrastando(null)
          aoSoltar(e)
        }}
        onDragCancel={() => setArrastando(null)}
        accessibility={{
          screenReaderInstructions: {
            draggable: 'Para mover um bloco, aperte espaço, use as setas e aperte espaço de novo para soltar.',
          },
        }}
      >
        <div
          className={`painel painel--colunas painel--${tela} ${editando ? 'painel--editando' : ''}`}
          style={{
            gridTemplateColumns: [...colunas.map((c) => `minmax(0, ${c.largura}fr)`), ...(editando && cabeNova ? ['minmax(0, 2fr)'] : [])].join(' '),
          }}
        >
          {visiveis.length === 0 && (
            <p className="painel__vazio">
              {abaPersonalizada
                ? 'Nada escolhido ainda. Toque em "Escolher o que aparece" e abra o olho dos blocos que quer ver aqui.'
                : editando
                  ? 'Aba vazia. Para trazer um bloco, toque no ajuste dele em outra aba e escolha esta.'
                  : 'Nada nesta aba.'}
            </p>
          )}
          {colunas.map((c) => (
            <div key={c.coluna} className="painel__coluna">
              <SortableContext items={c.itens.map((x) => x.id)} strategy={semDeslocar}>
                {emLadrilhos(c.itens, porId).map((grupo) => {
                  const pecas = grupo.map((item) => (
                    <BlocoNoPainel
                      key={item.id}
                      bloco={porId.get(item.id)!}
                      item={item}
                      editando={editando}
                      aoAjustar={() => setAjustando(item.id)}
                      props={propsBloco}
                    />
                  ))
                  return grupo.length > 1 || porId.get(grupo[0]!.id)?.compacto ? (
                    <div key={grupo[0]!.id} className="painel__ladrilhos">
                      {pecas}
                    </div>
                  ) : (
                    pecas
                  )
                })}
              </SortableContext>
              {editando && <AreaDeSoltar id={`fim:${c.coluna}`}>Soltar no fim desta coluna</AreaDeSoltar>}
            </div>
          ))}
          {editando && cabeNova && visiveis.length > 0 && (
            <div className="painel__coluna">
              <AreaDeSoltar id="nova" nova>
                Solte um bloco aqui para criar uma coluna
              </AreaDeSoltar>
            </div>
          )}
        </div>
        {/* A cópia que segue o ponteiro, por cima de tudo: passa por qualquer coluna sem sumir. */}
        <DragOverlay>
          {arrastando ? (
            <div className="painel__arrastado">
              <Icone nome="alca" />
              {porId.get(arrastando)?.titulo}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {editando && !abaPersonalizada && ocultos.length > 0 && (
        <section className="ocultos" aria-labelledby="t-ocultos">
          <h2 id="t-ocultos" className="rotulo">
            Blocos escondidos
          </h2>
          <ul className="ocultos__lista">
            {ocultos.map((x) => (
              <li key={x.id}>
                <button type="button" className="botao" onClick={() => aoMudarLayout(alternarOculto(layout, x.id))}>
                  <Icone nome="olho" />
                  {porId.get(x.id)?.titulo}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Dialogo aberto={!!blocoAjustado} titulo={blocoAjustado?.titulo ?? ''} aoFechar={() => setAjustando(null)}>
        {blocoAjustado && itemAjustado && (
          <>
            <div className="campo">
              <span className="rotulo">Largura da coluna</span>
              <div className="segmentos" role="group" aria-label="Largura da coluna">
                {LARGURAS[tela].map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={itemAjustado.largura === l}
                    onClick={() => aoMudarLayout(mudarLargura(layout, itemAjustado.id, l, tela))}
                  >
                    {nomes[l]}
                  </button>
                ))}
              </div>
              <span className="campo__ajuda">
                Vale para todos os blocos desta coluna. As colunas dividem a tela{tela === 'estreita' ? ' do celular' : ''} na proporção das larguras;
                a altura de cada bloco acompanha o conteúdo.
              </span>
            </div>
            <div className="campo">
              <span className="rotulo">Coluna</span>
              <div className="acoes acoes--tres">
                <button
                  type="button"
                  className="botao"
                  disabled={indiceAjustado <= 0}
                  onClick={() => aoMudarLayout(moverParaColuna(layout, itemAjustado.id, itemAjustado.coluna - 1, tela))}
                >
                  <Icone nome="voltar" />
                  Esquerda
                </button>
                <button
                  type="button"
                  className="botao"
                  disabled={indiceAjustado >= colunas.length - 1}
                  onClick={() => aoMudarLayout(moverParaColuna(layout, itemAjustado.id, itemAjustado.coluna + 1, tela))}
                >
                  Direita
                  <Icone nome="avancar" />
                </button>
                <button
                  type="button"
                  className="botao"
                  disabled={!cabeNova || (colunas[indiceAjustado]?.itens.length ?? 0) <= 1}
                  onClick={() => aoMudarLayout(moverParaColuna(layout, itemAjustado.id, COLUNA_NOVA, tela))}
                >
                  <Icone nome="mais" />
                  Nova coluna
                </button>
              </div>
              <span className="campo__ajuda">
                Leva o bloco para o fim da coluna ao lado, ou cria uma coluna à direita (até {MAX_COLUNAS[tela]}
                {tela === 'estreita' ? ' no celular' : ''}).
              </span>
            </div>
            {!abaPersonalizada && (
              <label className="campo">
                <span className="rotulo">Aba</span>
                <select
                  value={itemAjustado.secao}
                  onChange={(e) => {
                    aoMudarLayout(moverParaSecao(layout, itemAjustado.id, e.target.value))
                    setAjustando(null)
                  }}
                >
                  {SECOES.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.titulo}
                    </option>
                  ))}
                </select>
                <span className="campo__ajuda">Leva o bloco para outra aba da ficha.</span>
              </label>
            )}
            <div className="campo">
              <span className="rotulo">Posição na coluna</span>
              <div className="acoes acoes--duas">
                <button type="button" className="botao" onClick={() => aoMudarLayout(moverUmPasso(layout, itemAjustado.id, -1))}>
                  <Icone nome="seta_cima" />
                  Para cima
                </button>
                <button type="button" className="botao" onClick={() => aoMudarLayout(moverUmPasso(layout, itemAjustado.id, 1))}>
                  <Icone nome="baixar" />
                  Para baixo
                </button>
              </div>
            </div>
            <button
              type="button"
              className="botao botao--bloco"
              onClick={() => {
                aoMudarLayout(alternarOculto(layout, itemAjustado.id))
                setAjustando(null)
              }}
            >
              <Icone nome="olho_fechado" />
              Esconder este bloco
            </button>
          </>
        )}
      </Dialogo>
    </>
  )
}

function BlocoNoPainel({
  bloco,
  item,
  editando,
  aoAjustar,
  props,
}: {
  bloco: Bloco
  item: ItemLayout
  editando: boolean
  aoAjustar: () => void
  props: PropsBloco
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, isOver } = useSortable({
    id: item.id,
    disabled: !editando,
  })
  const estilo: CSSProperties = {
    // O original fica parado (apagado) enquanto a cópia segue o ponteiro.
    transform: isDragging ? undefined : CSS.Translate.toString(transform),
    transition,
  }
  const Conteudo = bloco.componente
  const tituloId = `bloco-${bloco.id}`
  return (
    <section
      ref={setNodeRef}
      style={estilo}
      data-bloco={bloco.id}
      className={`bloco-ficha ${bloco.compacto ? 'bloco-ficha--compacto' : ''} ${isDragging ? 'bloco-ficha--arrastando' : ''} ${isOver && !isDragging ? 'bloco-ficha--alvo' : ''}`}
      aria-labelledby={tituloId}
    >
      <header className="bloco-ficha__cabeca">
        {editando && (
          <button
            type="button"
            ref={setActivatorNodeRef}
            className="bloco-ficha__alca"
            aria-label={`Arrastar ${bloco.titulo}`}
            {...attributes}
            {...listeners}
          >
            <Icone nome="alca" />
          </button>
        )}
        <h2 id={tituloId} className="bloco-ficha__titulo">
          {bloco.titulo}
        </h2>
        {editando && (
          <button type="button" className="bloco-ficha__ajustar" onClick={aoAjustar} aria-label={`Ajustar ${bloco.titulo}`}>
            <Icone nome="ajustes" />
          </button>
        )}
      </header>
      <div className="bloco-ficha__corpo" inert={editando}>
        <Conteudo {...props} />
      </div>
    </section>
  )
}

/** Agrupa os blocos de uma coluna: os pequenos (compactos) seguidos ficam juntos, para virar ladrilhos lado a lado. */
function emLadrilhos(itens: ItemLayout[], porId: Map<string, Bloco>): ItemLayout[][] {
  const grupos: ItemLayout[][] = []
  for (const item of itens) {
    const compacto = !!porId.get(item.id)?.compacto
    const ultimo = grupos.at(-1)
    if (compacto && ultimo && porId.get(ultimo[0]!.id)?.compacto) ultimo.push(item)
    else grupos.push([item])
  }
  return grupos.filter((g) => g.every((x) => porId.has(x.id)))
}

/** Lugar para soltar um bloco enquanto se organiza: o fim de uma coluna, ou uma coluna nova. */
function AreaDeSoltar({ id, nova = false, children }: { id: string; nova?: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div ref={setNodeRef} className={`painel__soltar${nova ? ' painel__soltar--nova' : ''}${isOver ? ' painel__soltar--sobre' : ''}`}>
      {children}
    </div>
  )
}
