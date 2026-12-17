import { useEffect, useMemo, useRef, useState } from 'react'
import { duplicarPersonagem, exportar, importar } from '../../armazenamento/personagens'
import { vidaDaFichaLivre } from '../../combate/regras'
import { converterPara2024, podeConverterPara2024 } from '../../regras/dnd5e/motor/conversao'
import { calcularFicha } from '../../regras/dnd5e/motor/ficha'
import type { Personagem } from '../../regras/dnd5e/tipos'
import { Dialogo } from '../componentes/Dialogo'
import { MenuDeAcoes } from '../componentes/MenuDeAcoes'
import { Icone } from '../componentes/Icone'
import { Topo } from '../componentes/Topo'
import { exportarModelo, livres, useFichasLivres, useModelos } from '../../universal/armazenamento'
import { novoId, type FichaLivre, type Modelo } from '../../universal/modelo'
import { ResumoFichaLivre, ResumoPersonagem } from '../componentes/ResumoPersonagem'
import { Retrato } from '../componentes/CampoRetrato'
import { personagens, useNuvem, usePersonagens } from '../estado'
import { caminho } from '../rotas'
import { ModeloDiferente, baixarPdf, esquecerModelo, guardarModelo, modeloGuardado, modeloServe, preencherFichaPropria, preencherModelo } from '../../exportacao/pdf'
import { useLivrosAtivos } from '../livros'
import { baixarArquivo, fichaDisponivel, nomeDeArquivo, resumoPersonagem } from '../util'

export function Lista() {
  useLivrosAtivos() // redesenha quando um livro termina de baixar
  const lista = usePersonagens()
  const livresDoAparelho = useFichasLivres()
  const modelosDoAparelho = useModelos()
  const conectado = useNuvem().status === 'logado'
  const entrada = useRef<HTMLInputElement>(null)
  const [mensagem, setMensagem] = useState('')
  const [tutorialAberto, setTutorialAberto] = useState(false)
  const [excluindo, setExcluindo] = useState<ItemDoGrupo | null>(null)
  const resumo = useRef<HTMLDivElement>(null)
  const entradaModelo = useRef<HTMLInputElement>(null)
  const [temModelo, setTemModelo] = useState(false)
  useEffect(() => {
    void modeloGuardado().then((m) => setTemModelo(!!m))
  }, [])

  const gerarPdf = async (p: Personagem, modelo: Uint8Array) => {
    try {
      baixarPdf(`${nomeDeArquivo(p.nome)}.pdf`, await preencherModelo(modelo, p))
      setMensagem(`${p.nome} exportado em PDF.`)
    } catch (erro) {
      await esquecerModelo()
      setTemModelo(false)
      setMensagem(
        erro instanceof ModeloDiferente
          ? 'Esse PDF não é o modelo de ficha esperado (os campos têm outros nomes). Voltei para a ficha do Tomo.'
          : 'Não consegui preencher este PDF. Voltei para a ficha do Tomo.',
      )
    }
  }
  /** Exporta no PDF editável: na ficha própria do Tomo, ou no modelo A-d.pdf se a pessoa escolheu um neste aparelho. */
  const exportarPdf = async (p: Personagem) => {
    const modelo = await modeloGuardado()
    if (modelo) return gerarPdf(p, modelo)
    baixarPdf(`${nomeDeArquivo(p.nome)}.pdf`, await preencherFichaPropria(p))
    setMensagem(`${p.nome} exportado em PDF.`)
  }
  const aoEscolherModelo = async (arquivo: File | undefined) => {
    if (!arquivo) return
    const bytes = new Uint8Array(await arquivo.arrayBuffer())
    if (!(await modeloServe(bytes))) {
      setMensagem('Esse PDF não é o modelo de ficha esperado (os campos têm outros nomes). Use a ficha editável de D&D em português com o campo "Nome do Personagem", como o A-d.pdf.')
      return
    }
    await guardarModelo(bytes)
    setTemModelo(true)
    setMensagem('Modelo guardado. As próximas exportações em PDF usam ele.')
  }
  const itens = useMemo(() => itensDoGrupo(lista, livresDoAparelho, modelosDoAparelho), [lista, livresDoAparelho, modelosDoAparelho])
  const sistemas = useMemo(() => sistemasDoGrupo(itens), [itens])
  const [filtroGuardado, setFiltro] = useState<string | null>(() => lerSessao(CHAVE_FILTRO))
  // Um sistema que não tem mais fichas (ou o filtro de uma visita antiga) volta para "Todos".
  const filtro = sistemas.length > 1 && sistemas.some((x) => x.id === filtroGuardado) ? filtroGuardado : null
  const visiveis = filtro ? itens.filter((it) => it.sistema.id === filtro) : itens
  const [escolhidoId, setEscolhidoId] = useState<string | null>(() => lerSessao(CHAVE_ESCOLHIDO))
  const escolhido = visiveis.find((it) => it.id === escolhidoId) ?? visiveis[0]

  function filtrar(id: string | null) {
    setFiltro(id)
    guardarSessao(CHAVE_FILTRO, id ?? '')
  }

  function escolher(id: string) {
    setEscolhidoId(id)
    guardarSessao(CHAVE_ESCOLHIDO, id)
    // No celular o resumo fica abaixo da lista: leva até ele.
    if (window.matchMedia('(max-width: 720px)').matches) {
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      requestAnimationFrame(() => resumo.current?.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' }))
    }
  }

  const linha = (it: ItemDoGrupo) => (
    <li key={it.id}>
      <button type="button" className="membro" aria-current={it.id === escolhido?.id ? 'true' : undefined} onClick={() => escolher(it.id)}>
        {it.tipo === 'dnd' ? (
          <Retrato src={it.p.retrato} nome={it.nome} tamanho={44} />
        ) : (
          <span className="retrato retrato--vazio membro__livre" aria-hidden="true">
            <Icone nome="grade" />
          </span>
        )}
        <span className="membro__texto">
          <span className="membro__nome">{it.nome}</span>
          <span className="membro__resumo">{it.resumo}</span>
        </span>
        {it.vida && (
          <span className={`membro__pv numeros${it.vida.pv / Math.max(1, it.vida.max) < 0.3 ? ' membro__pv--baixo' : ''}`}>
            <b>
              {it.vida.pv}/{it.vida.max}
            </b>
            PV
          </span>
        )}
      </button>
    </li>
  )

  async function aoEscolherArquivo(arquivo: File | undefined) {
    if (!arquivo) return
    const resultado = importar(await arquivo.text(), lista)
    if (!resultado.ok) {
      setMensagem(resultado.erro)
      return
    }
    personagens.adicionarVarios(resultado.personagens)
    const n = resultado.personagens.length
    setMensagem(n === 1 ? `${resultado.personagens[0]!.nome} importado.` : `${n} personagens importados.`)
  }

  return (
    <>
      <Topo />
      <main id="conteudo" tabIndex={-1} className="pagina lista">
        <div className="lista__cabeca">
          <div>
            <h1>Personagens</h1>
            <p className="suave">{conectado ? 'Salvos neste aparelho e na sua conta.' : 'Salvos neste aparelho.'}</p>
          </div>
          <div className="acoes">
            <MenuDeAcoes
              rotulo="Arquivos"
              alinhar="inicio"
              gatilho={{ texto: 'Arquivos', icone: 'baixar' }}
              acoes={[
                { texto: 'Importar', icone: 'subir', aoEscolher: () => entrada.current?.click() },
                ...(lista.length > 1
                  ? [{ texto: 'Exportar todos', icone: 'baixar' as const, aoEscolher: () => baixarArquivo('tomo-personagens.json', exportar(lista)) }]
                  : []),
                { texto: temModelo ? 'Trocar modelo do PDF' : 'Usar o modelo A-d.pdf', icone: 'subir', aoEscolher: () => setTutorialAberto(true) },
                ...(temModelo
                  ? [
                      {
                        texto: 'Voltar à ficha do Tomo',
                        icone: 'baixar' as const,
                        aoEscolher: () => {
                          void esquecerModelo().then(() => {
                            setTemModelo(false)
                            setMensagem('As exportações em PDF voltaram a usar a ficha do Tomo.')
                          })
                        },
                      },
                    ]
                  : []),
              ]}
            />
            <a className="botao botao--primario" href={caminho.criacao()}>
              <Icone nome="mais" />
              Novo personagem
            </a>
          </div>
          <input
            ref={entradaModelo}
            type="file"
            accept="application/pdf,.pdf"
            className="visualmente-oculto"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void aoEscolherModelo(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <input
            ref={entrada}
            type="file"
            accept="application/json,.json"
            className="visualmente-oculto"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void aoEscolherArquivo(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>

        <p className="lista__mensagem" role="status" aria-live="polite">
          {mensagem}
        </p>

        {lista.length === 0 && livresDoAparelho.length === 0 ? (
          <>
            <div className="vazio">
              <h2>Nenhum personagem ainda</h2>
              <p className="suave">
                A criação guiada leva uns cinco minutos: raça, classe, antecedente, atributos, perícias e equipamento. A
                ficha calcula o resto.
              </p>
              <a className="botao botao--primario" href={caminho.criacao()}>
                Criar o primeiro personagem
              </a>
            </div>
            <section className="bloco lista__livres" aria-labelledby="t-livres">
              <div className="bloco__cabeca">
                <h2 id="t-livres">Fichas personalizadas</h2>
                <a className="botao" href={caminho.modelos()}>
                  <Icone nome="grade" />
                  Construtor de fichas
                </a>
              </div>
              <p className="suave">Para outros sistemas: monte um modelo de ficha com seus campos, fórmulas e rolagens.</p>
            </section>
          </>
        ) : (
          <div className="grupo-tela">
            <div className="grupo-tela__coluna">
              <nav className="elenco" aria-label="Fichas">
                <span className="elenco__rotulo" aria-hidden="true">
                  Fichas
                </span>
                {sistemas.length > 1 && (
                  <div className="elenco__filtro" role="group" aria-label="Sistema">
                    <button type="button" aria-pressed={filtro === null} onClick={() => filtrar(null)}>
                      Todos
                    </button>
                    {sistemas.map((x) => (
                      <button key={x.id} type="button" aria-pressed={filtro === x.id} onClick={() => filtrar(x.id)}>
                        {x.nome}
                      </button>
                    ))}
                  </div>
                )}
                {filtro || sistemas.length < 2 ? (
                  <ul className="elenco__lista">{visiveis.map(linha)}</ul>
                ) : (
                  sistemas.map((x) => (
                    <section key={x.id} className="elenco__sistema">
                      <h3 id={`sistema-${x.id}`} className="elenco__titulo">
                        {x.nome}
                      </h3>
                      <ul className="elenco__lista" aria-labelledby={`sistema-${x.id}`}>
                        {itens.filter((it) => it.sistema.id === x.id).map(linha)}
                      </ul>
                    </section>
                  ))
                )}
              </nav>
              <a className="botao botao--fantasma grupo-tela__construtor" href={caminho.modelos()}>
                <Icone nome="grade" />
                Construtor de fichas
              </a>
            </div>
            <div ref={resumo} className="grupo-tela__resumo" tabIndex={-1}>
              {escolhido?.tipo === 'dnd' ? (
                <ResumoPersonagem
                  p={escolhido.p}
                  aoDuplicar={() => {
                    const copia = personagens.salvar(duplicarPersonagem(escolhido.p))
                    setMensagem(`${copia.nome} criado.`)
                  }}
                  aoConverter={
                    podeConverterPara2024(escolhido.p)
                      ? () => {
                          const conversao = converterPara2024(escolhido.p)
                          if (!conversao) return
                          const copia = personagens.salvar({
                            ...duplicarPersonagem(conversao.personagem),
                            nome: `${escolhido.p.nome} (2024)`,
                          })
                          setMensagem(`${copia.nome} criado. Abra a ficha e confira: ${conversao.avisos.join(' ')}`)
                        }
                      : undefined
                  }
                  aoExportar={() => void exportarPdf(escolhido.p)}
                  aoExcluir={() => setExcluindo(escolhido)}
                />
              ) : escolhido?.tipo === 'livre' ? (
                <ResumoFichaLivre
                  f={escolhido.f}
                  modelo={escolhido.modelo}
                  aoDuplicar={() => {
                    const agora = new Date().toISOString()
                    const copia = livres.salvarFicha({
                      ...structuredClone(escolhido.f),
                      id: novoId('livre'),
                      nome: `${escolhido.f.nome} (cópia)`,
                      criadoEm: agora,
                      atualizadoEm: agora,
                    })
                    setMensagem(`${copia.nome} criado.`)
                  }}
                  aoExportar={
                    escolhido.modelo
                      ? () => baixarArquivo(`${nomeDeArquivo(escolhido.f.nome)}.json`, exportarModelo(escolhido.modelo!, [escolhido.f]))
                      : null
                  }
                  aoExcluir={() => setExcluindo(escolhido)}
                />
              ) : null}
            </div>
          </div>
        )}
      </main>

      <Dialogo
        aberto={tutorialAberto}
        titulo="Escolha o modelo da ficha em PDF"
        aoFechar={() => setTutorialAberto(false)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setTutorialAberto(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--primario"
              onClick={() => {
                setTutorialAberto(false)
                entradaModelo.current?.click()
              }}
            >
              <Icone nome="subir" />
              Escolher o PDF
            </button>
          </>
        }
      >
        <p>O Tomo já exporta uma ficha editável própria. Se você prefere o visual do A-d.pdf, escolha o arquivo aqui: ele fica guardado só neste aparelho e passa a ser usado nas exportações.</p>
      </Dialogo>

      <Dialogo
        aberto={!!excluindo}
        titulo={excluindo?.tipo === 'livre' ? 'Excluir ficha' : 'Excluir personagem'}
        aoFechar={() => setExcluindo(null)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setExcluindo(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--perigo"
              onClick={() => {
                if (!excluindo) return
                if (excluindo.tipo === 'dnd') personagens.excluir(excluindo.id)
                else livres.excluirFicha(excluindo.id)
                setMensagem(`${excluindo.nome} excluído.`)
                setExcluindo(null)
              }}
            >
              <Icone nome="lixo" />
              Excluir
            </button>
          </>
        }
      >
        <p>
          <strong>{excluindo?.nome}</strong> será apagado deste aparelho. Se quiser guardar uma cópia, exporte antes.
        </p>
      </Dialogo>
    </>
  )
}

interface Sistema {
  id: string
  nome: string
}

const DND: Sistema = { id: 'dnd5e', nome: 'D&D 5e' }

type ItemDoGrupo = { id: string; nome: string; resumo: string; vida: { pv: number; max: number } | null; sistema: Sistema } & (
  | { tipo: 'dnd'; p: Personagem }
  | { tipo: 'livre'; f: FichaLivre; modelo: Modelo | undefined }
)

/** Os personagens de D&D e as fichas personalizadas numa lista só, na ordem em que estão guardados. */
function itensDoGrupo(lista: Personagem[], livres: FichaLivre[], modelos: Modelo[]): ItemDoGrupo[] {
  const dnd: ItemDoGrupo[] = lista.map((p) => {
    const ficha = fichaDisponivel(p) ? calcularFicha(p) : null
    return { tipo: 'dnd', id: p.id, nome: p.nome, resumo: resumoPersonagem(p), vida: ficha ? { pv: p.estado.pvAtual, max: ficha.pvMaximo } : null, sistema: DND, p }
  })
  const outros: ItemDoGrupo[] = livres.map((f) => {
    const modelo = modelos.find((m) => m.id === f.modeloId)
    return {
      tipo: 'livre',
      id: f.id,
      nome: f.nome,
      // O nome do modelo já aparece no título do sistema.
      resumo: 'Ficha personalizada',
      sistema: { id: f.modeloId, nome: modelo?.nome ?? 'Modelo excluído' },
      vida: modelo ? vidaDaFichaLivre(modelo, f) : null,
      f,
      modelo,
    }
  })
  return [...dnd, ...outros]
}

/** Os sistemas que têm fichas: D&D 5e primeiro, depois cada modelo de ficha personalizada em ordem alfabética. */
function sistemasDoGrupo(itens: ItemDoGrupo[]): Sistema[] {
  const porId = new Map<string, Sistema>()
  for (const it of itens) porId.set(it.sistema.id, it.sistema)
  const outros = [...porId.values()].filter((x) => x.id !== DND.id).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  return porId.has(DND.id) ? [DND, ...outros] : outros
}

const CHAVE_ESCOLHIDO = 'tomo:lista:escolhido'
const CHAVE_FILTRO = 'tomo:lista:sistema'

function lerSessao(chave: string): string | null {
  try {
    return sessionStorage.getItem(chave) || null
  } catch {
    return null
  }
}

function guardarSessao(chave: string, valor: string) {
  try {
    sessionStorage.setItem(chave, valor)
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
}
