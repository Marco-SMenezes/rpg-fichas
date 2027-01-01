import { Extension, Node, mergeAttributes, type Editor } from '@tiptap/core'
import Placeholder from '@tiptap/extension-placeholder'
import TaskItem from '@tiptap/extension-task-item'
import TaskList from '@tiptap/extension-task-list'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState, type NodeViewProps } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { paraDocumento, paraTexto } from './documento'
import { acharMarcas, type Alvos } from './formatacao'
import { sugerir, type Sugestoes } from './sugestoes'
import type { Termo } from './termos'

/** Imagens da anotação (id → data URL), para o editor desenhar as que estão no texto. */
class ArmazemDeImagens {
  private mapa = new Map<string, string>()
  private ouvintes = new Set<() => void>()
  private versao = 0
  definir(mapa: Map<string, string> | undefined) {
    this.mapa = mapa ?? new Map()
    this.versao++
    this.ouvintes.forEach((f) => f())
  }
  obter(id: string) {
    return this.mapa.get(id)
  }
  assinar = (f: () => void) => {
    this.ouvintes.add(f)
    return () => void this.ouvintes.delete(f)
  }
  instantaneo = () => this.versao
}

const ContextoDeImagens = createContext<{ armazem: ArmazemDeImagens; abrir: (url: string, legenda: string) => void } | null>(null)

function VisaoDaImagem({ node, selected }: NodeViewProps) {
  const ctx = useContext(ContextoDeImagens)
  useSyncExternalStore(ctx?.armazem.assinar ?? (() => () => undefined), ctx?.armazem.instantaneo ?? (() => 0))
  const url = ctx?.armazem.obter(String(node.attrs.id))
  const legenda = String(node.attrs.legenda ?? '')
  return (
    <NodeViewWrapper className={`editor-imagem${selected ? ' editor-imagem--selecionada' : ''}`} contentEditable={false}>
      {url ? (
        <button type="button" onClick={() => ctx?.abrir(url, legenda)} aria-label={`Ampliar imagem${legenda ? `: ${legenda}` : ''}`}>
          <img src={url} alt={legenda} />
        </button>
      ) : (
        <p className="suave">{ctx?.armazem.obter ? 'Carregando imagem…' : ''}</p>
      )}
      {legenda && <span className="editor-imagem__legenda">{legenda}</span>}
    </NodeViewWrapper>
  )
}

const Imagem = Node.create({
  name: 'imagem',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return { id: { default: '' }, legenda: { default: '' } }
  },
  parseHTML() {
    return [{ tag: 'figure[data-imagem]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['figure', mergeAttributes(HTMLAttributes, { 'data-imagem': '' })]
  },
  addNodeView() {
    return ReactNodeViewRenderer(VisaoDaImagem)
  },
})

const chaveDasMarcas = new PluginKey('marcas-da-anotacao')

/** Sublinha `@Nome`, `[[Título]]` e termos do jogo dentro do texto, sem mexer no texto guardado. */
function MarcasDoTexto(obterAlvos: () => Alvos) {
  return Extension.create({
    name: 'marcasDoTexto',
    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: chaveDasMarcas,
          props: {
            decorations(state) {
              const alvos = obterAlvos()
              const decos: Decoration[] = []
              state.doc.descendants((no, pos) => {
                if (!no.isTextblock) return
                const texto = no.textContent
                for (const m of acharMarcas(texto, alvos)) {
                  const de = pos + 1 + m.de
                  const ate = pos + 1 + m.ate
                  if (m.tipo === 'link') {
                    decos.push(
                      Decoration.inline(
                        de,
                        ate,
                        m.href ? { class: 'mencao', 'data-href': m.href } : { class: 'mencao mencao--solta', title: 'Não achei esse nome' },
                      ),
                    )
                  } else {
                    decos.push(Decoration.inline(de, ate, { class: 'termo', 'data-termo': `${m.termo.tipo}|${m.termo.id}|${m.termo.nome}` }))
                  }
                }
                return false
              })
              return DecorationSet.create(state.doc, decos)
            },
          },
        }),
      ]
    },
  })
}

export interface ImagemNova {
  id: string
  legenda: string
}

interface Props {
  /** Texto guardado da anotação (lido uma vez, ao abrir). */
  valorInicial: string
  editavel: boolean
  alvos: Alvos
  imagens: Map<string, string> | undefined
  /** Chamado (depois de um instante sem digitar, ao sair e ao fechar) com o texto novo. */
  aoSalvar: (texto: string) => void
  aoAbrirTermo: (t: Termo) => void
  aoAbrirImagem: (url: string, legenda: string) => void
  /** Guarda a imagem escolhida e devolve o id dela; sem retorno, nada entra no texto. */
  aoEscolherImagem: (arquivo: File) => Promise<ImagemNova | null>
  ocupado?: boolean
}

const ATRASO_DE_SALVAR = 700

/** Editor da anotação: escreve-se direto em cima do texto formatado, sem alternar entre ler e editar. */
export function EditorDeTexto({ valorInicial, editavel, alvos, imagens, aoSalvar, aoAbrirTermo, aoAbrirImagem, aoEscolherImagem }: Props) {
  const alvosRef = useRef(alvos)
  alvosRef.current = alvos
  const salvarRef = useRef(aoSalvar)
  salvarRef.current = aoSalvar
  const termoRef = useRef(aoAbrirTermo)
  termoRef.current = aoAbrirTermo
  const armazem = useMemo(() => new ArmazemDeImagens(), [])
  const ctxImagens = useMemo(() => ({ armazem, abrir: (u: string, l: string) => aoAbrirImagem(u, l) }), [armazem, aoAbrirImagem])
  const pendente = useRef<number | null>(null)
  const ultimoGuardado = useRef(valorInicial)
  const [sugestoes, setSugestoes] = useState<{ itens: Sugestoes['itens']; de: number; ate: number } | null>(null)

  const editor = useEditor({
    editable: editavel,
    content: paraDocumento(valorInicial),
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        link: false,
        underline: false,
      }),
      TaskList,
      TaskItem.configure({
        nested: false,
        a11y: { checkboxLabel: (no) => (no.textContent ? `Tarefa: ${no.textContent}` : 'Tarefa sem texto') },
      }),
      Placeholder.configure({ placeholder: 'Escreva aqui… Use @ para citar um personagem e [[ para ligar outra anotação.' }),
      Imagem,
      MarcasDoTexto(() => alvosRef.current),
    ],
    editorProps: {
      attributes: { class: 'editor-texto__area', 'aria-label': 'Texto da anotação', role: 'textbox', 'aria-multiline': 'true' },
      // O clique é resolvido pela posição no texto (e não pelo elemento tocado): se o sublinhado for redesenhado
      // entre o toque e o soltar (ao terminar de baixar os monstros), o clique não se perde.
      handleClick: (view, pos) => {
        const $pos = view.state.doc.resolve(pos)
        if (!$pos.parent.isTextblock) return false
        const marca = acharMarcas($pos.parent.textContent, alvosRef.current).find((m) => m.de < $pos.parentOffset && $pos.parentOffset < m.ate)
        if (!marca) return false
        if (marca.tipo === 'link') {
          if (!marca.href) return false
          window.location.hash = marca.href
        } else termoRef.current(marca.termo)
        return true
      },
    },
    onUpdate: ({ editor: e }) => {
      if (!editavel) return
      if (pendente.current) window.clearTimeout(pendente.current)
      pendente.current = window.setTimeout(() => guardar(e), ATRASO_DE_SALVAR)
    },
    onBlur: ({ editor: e }) => guardar(e),
  })

  function guardar(e: Editor) {
    if (pendente.current) window.clearTimeout(pendente.current)
    pendente.current = null
    if (!editavel || e.isDestroyed) return
    const texto = paraTexto(e.getJSON() as never)
    if (texto === ultimoGuardado.current) return
    ultimoGuardado.current = texto
    salvarRef.current(texto)
  }

  // Ao sair da anotação, guarda o que ainda não foi guardado.
  useEffect(() => {
    return () => {
      if (pendente.current && editor && !editor.isDestroyed) guardar(editor)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor])

  useEffect(() => armazem.definir(imagens), [armazem, imagens])
  useEffect(() => {
    if (editor) editor.view.dispatch(editor.state.tr.setMeta(chaveDasMarcas, true))
  }, [editor, alvos])

  // Sugestões de @ e [[ conforme se digita.
  useEffect(() => {
    if (!editor || !editavel) return
    const calcular = () => {
      const { $from, empty } = editor.state.selection
      if (!empty || !$from.parent.isTextblock) return setSugestoes(null)
      const antes = $from.parent.textBetween(0, $from.parentOffset, undefined, '￼')
      const s = sugerir(antes, antes.length, alvosRef.current)
      setSugestoes(s ? { itens: s.itens, de: $from.start() + s.de, ate: $from.start() + s.ate } : null)
    }
    editor.on('transaction', calcular)
    return () => void editor.off('transaction', calcular)
  }, [editor, editavel])

  const estado = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      negrito: !!e?.isActive('bold'),
      italico: !!e?.isActive('italic'),
      titulo: !!e?.isActive('heading'),
      lista: !!e?.isActive('bulletList'),
      caixa: !!e?.isActive('taskList'),
    }),
  })

  if (!editor) return null
  const comando = (f: () => void) => ({
    onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
    onClick: f,
  })
  const botao = (nome: string, rotulo: ReactNode, ativo: boolean, f: () => void) => (
    <button key={nome} type="button" className="botao botao--fantasma" aria-label={nome} title={nome} aria-pressed={ativo} {...comando(f)}>
      {rotulo}
    </button>
  )
  return (
    <ContextoDeImagens.Provider value={ctxImagens}>
      <div className="editor-texto">
        {editavel && (
          <div className="editor-texto__rodape">
            <div className="formatacao__barra" role="toolbar" aria-label="Formatação">
              {botao('Negrito', <strong>N</strong>, estado.negrito, () => editor.chain().focus().toggleBold().run())}
              {botao('Itálico', <em>I</em>, estado.italico, () => editor.chain().focus().toggleItalic().run())}
              {botao('Cabeçalho', 'Cabeçalho', estado.titulo, () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
              {botao('Lista', 'Lista', estado.lista, () => editor.chain().focus().toggleBulletList().run())}
              {botao('Caixa de marcar', 'Caixa', estado.caixa, () => editor.chain().focus().toggleTaskList().run())}
              <label className="botao botao--fantasma">
                Imagem
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  aria-label="Adicionar imagem ou mapa"
                  onChange={(e) => {
                    const arquivo = e.target.files?.[0]
                    e.target.value = ''
                    if (!arquivo) return
                    void aoEscolherImagem(arquivo).then((nova) => {
                      if (nova) editor.chain().focus().insertContent({ type: 'imagem', attrs: nova }).run()
                    })
                  }}
                />
              </label>
            </div>
          </div>
        )}
        <EditorContent editor={editor} />
        {editavel && (
          <div className="editor-texto__sugestoes">
            {sugestoes && (
              <div className="sugestoes" role="group" aria-label="Sugestões de menção">
                {sugestoes.itens.map((it) => (
                  <button
                    key={it.inserir}
                    type="button"
                    className="botao"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => editor.chain().focus().insertContentAt({ from: sugestoes.de, to: sugestoes.ate }, it.inserir).run()}
                  >
                    {it.rotulo}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </ContextoDeImagens.Provider>
  )
}
