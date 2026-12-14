import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as EventoDeArrastar,
  type PointerEvent as EventoDeCaneta,
  type ReactNode,
} from 'react'
import {
  ajustarAnotacao,
  alterarPasta,
  apagarAnotacao,
  apagarPasta,
  criarAnotacao,
  adicionarImagem,
  apagarImagem,
  criarPasta,
  LIMITE_DA_IMAGEM,
  LIMITE_DE_IMAGENS,
  listarImagens,
  LIMITE_DO_TEXTO,
  listarAnotacoes,
  listarPastas,
  salvarAnotacao,
  type Anotacao,
  type ImagemDeAnotacao,
  type PastaDeAnotacoes,
} from '../../../nuvem/anotacoes'
import { mesaDaCampanha, type MinhaCampanha } from '../../../nuvem/campanhas'
import { usuarioAtual } from '../../../nuvem/nuvem'
import { lerImagemDeAnotacao } from '../../../imagem/retrato'
import { alternarCaixa, aplicarFormato, marcaDeImagem, tirarImagem, type Alvos, type Formato } from '../../../anotacoes/formatacao'
import { dataBr, modeloDeSessao, proximaSessao } from '../../../anotacoes/diario'
import { aplicarSugestao, sugerir } from '../../../anotacoes/sugestoes'
import { Formatado } from '../../../anotacoes/Formatado'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import type { Termo } from '../../../anotacoes/termos'
import { ETIQUETAS, filtrarPorEtiqueta, type EtiquetaId } from '../../../anotacoes/etiquetas'
import { EtiquetaDeAnotacao, FiltroDeEtiqueta } from '../../componentes/EtiquetaDeAnotacao'
import { ResumoDeTermo, useIndiceDeTermos } from '../../componentes/ResumoDeTermo'
import { usePersonagens } from '../../estado'
import { caminho } from '../../rotas'
import { useCarga } from './usarCarga'

type Pedido = { tipo: 'pasta'; pasta: PastaDeAnotacoes } | { tipo: 'nota'; nota: Anotacao } | null

/**
 * Anotações da campanha, como num gerenciador de arquivos: a raiz mostra pastas e anotações soltas;
 * abrir uma pasta mostra as anotações dela; abrir uma anotação mostra o texto.
 * A pasta (e a anotação solta) é só de quem criou, até ser compartilhada com a mesa.
 */
export function Anotacoes({ c, campanhas = [], abrirNota = null }: { c?: MinhaCampanha; campanhas?: MinhaCampanha[]; abrirNota?: string | null }) {
  // Sem campanha são as anotações pessoais: só da pessoa, sem compartilhar, mas dá para ligar uma anotação a uma campanha.
  const pessoal = !c
  const campanhaId = c?.id ?? null
  const carga = useCarga(async () => ({ pastas: await listarPastas(campanhaId), notas: await listarAnotacoes(campanhaId) }), [campanhaId])
  const mesa = useCarga(() => (campanhaId ? mesaDaCampanha(campanhaId) : Promise.resolve([])), [campanhaId])
  const [pastas, setPastas] = useState<PastaDeAnotacoes[]>([])
  const [notas, setNotas] = useState<Anotacao[]>([])
  const [pastaId, setPastaId] = useState<string | null>(null)
  const [notaId, setNotaId] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<EtiquetaId | null>(null)
  const [editarAoAbrir, setEditarAoAbrir] = useState<string | null>(null)
  const [nomeNovo, setNomeNovo] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [renomeando, setRenomeando] = useState(false)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const [apagando, setApagando] = useState<Pedido>(null)
  const eu = usuarioAtual()
  const minhasFichas = usePersonagens()
  const termos = useIndiceDeTermos()

  useEffect(() => {
    if (!carga.dados) return
    setPastas(carga.dados.pastas)
    setNotas(carga.dados.notas)
  }, [carga.dados])

  // Link direto para uma anotação (vindo da busca): abre a pasta e a anotação.
  useEffect(() => {
    if (!abrirNota || !carga.dados) return
    const alvo = carga.dados.notas.find((n) => n.id === abrirNota)
    if (!alvo) return
    setPastaId(alvo.pasta_id)
    setNotaId(alvo.id)
  }, [abrirNota, carga.dados])

  // Com o que @Nome e [[Título]] podem se ligar: as fichas (da mesa, ou as minhas se for pessoal) e as outras anotações daqui.
  const alvos = useMemo<Alvos>(
    () => ({
      termos,
      personagens: c
        ? (mesa.dados ?? []).flatMap((m) =>
            m.personagem_id && m.personagem_nome ? [{ nome: m.personagem_nome, href: caminho.fichaMesa(c.id, m.personagem_id) }] : [],
          )
        : minhasFichas.filter((f) => f.nome.trim()).map((f) => ({ nome: f.nome, href: caminho.ficha(f.id) })),
      notas: notas
        .filter((n) => n.titulo.trim())
        .map((n) => ({ titulo: n.titulo, href: c ? caminho.campanha(c.id, 'anotacoes', n.id) : caminho.anotacoes(n.id) })),
    }),
    [c, mesa.dados, minhasFichas, notas, termos],
  )

  const pasta = pastas.find((p) => p.id === pastaId) ?? null
  const nota = notas.find((n) => n.id === notaId) ?? null
  const minha = (autor: string) => autor === eu
  const dosAutores = useMemo(() => {
    const m = new Map<string, string>()
    for (const x of mesa.dados ?? []) m.set(x.usuario, x.apelido || x.personagem_nome || 'Jogador')
    if (c) m.set(c.mestre, 'Mestre')
    return m
  }, [mesa.dados, c])
  const quem = (autor: string) => (minha(autor) ? 'você' : (dosAutores.get(autor) ?? 'Jogador'))
  const falhou = (e: unknown) => setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')

  const abrirPasta = (id: string | null) => {
    setPastaId(id)
    setNotaId(null)
    setNomeNovo(null)
    setRenomeando(false)
    setErro('')
    setAviso('')
  }
  const criarNovaPasta = () => {
    const nome = (nomeNovo ?? '').trim()
    if (!nome) return
    setErro('')
    criarPasta(campanhaId, nome)
      .then((p) => {
        setPastas((l) => [...l, p])
        setNomeNovo(null)
      })
      .catch(falhou)
  }
  const novaNota = (pastaDestino: string | null) => {
    setErro('')
    criarAnotacao(campanhaId, pastaDestino)
      .then((n) => {
        setNotas((l) => [...l, n])
        setNotaId(n.id)
      })
      .catch(falhou)
  }
  /** Anotação nova já com o modelo de diário de sessão (data, número e presentes), aberta para preencher. */
  const novoDiario = (pastaDestino: string | null) => {
    setErro('')
    const modelo = modeloDeSessao({
      numero: proximaSessao(notas.map((n) => n.titulo)),
      data: dataBr(new Date()),
      presentes: c ? alvos.personagens.map((p) => p.nome) : [],
    })
    criarAnotacao(campanhaId, pastaDestino, modelo.titulo)
      .then(async (n) => {
        await salvarAnotacao(n.id, modelo.titulo, modelo.texto)
        setNotas((l) => [...l, { ...n, titulo: modelo.titulo, texto: modelo.texto }])
        setEditarAoAbrir(n.id)
        setNotaId(n.id)
      })
      .catch(falhou)
  }
  const confirmarApagar = () => {
    const alvo = apagando
    setApagando(null)
    if (!alvo) return
    if (alvo.tipo === 'pasta') {
      apagarPasta(alvo.pasta.id)
        .then(() => {
          setPastas((l) => l.filter((p) => p.id !== alvo.pasta.id))
          setNotas((l) => l.filter((n) => n.pasta_id !== alvo.pasta.id))
          abrirPasta(null)
        })
        .catch(falhou)
    } else {
      apagarAnotacao(alvo.nota.id)
        .then(() => {
          setNotas((l) => l.filter((n) => n.id !== alvo.nota.id))
          setNotaId(null)
        })
        .catch(falhou)
    }
  }

  /** Arrastar e soltar: leva a anotação para a pasta (ou solta, com null). */
  const moverNota = (id: string, destino: string | null) => {
    setArrastando(null)
    setSobre(null)
    const n = notas.find((x) => x.id === id)
    const dono = destino ? pastas.find((p) => p.id === destino) : null
    if (!n || !minha(n.autor) || n.pasta_id === destino || (destino && !(dono && minha(dono.autor)))) return
    setNotas((l) => l.map((x) => (x.id === id ? { ...x, pasta_id: destino } : x)))
    ajustarAnotacao(id, { pasta_id: destino }).catch(falhou)
  }
  const alvoDeSoltar = (destino: string | null, chave: string) => ({
    onDragOver: (e: EventoDeArrastar) => {
      if (!arrastando) return
      e.preventDefault()
      setSobre(chave)
    },
    onDragLeave: () => setSobre((v) => (v === chave ? null : v)),
    onDrop: (e: EventoDeArrastar) => {
      e.preventDefault()
      if (arrastando) moverNota(arrastando, destino)
    },
  })
  // Sem mouse (celular, tablet), o arrastar do navegador não vale: a anotação é segurada por um instante e depois arrastada com o dedo.
  const arrastarNativo = useMemo(() => !window.matchMedia('(hover: none), (pointer: coarse)').matches, [])
  const ignorarClique = useRef(false)
  const segurar = (e: EventoDeCaneta<HTMLElement>, id: string) => {
    ignorarClique.current = false
    if (e.button !== 0) return
    const x0 = e.clientX
    const y0 = e.clientY
    let ativo = false
    const alvoEm = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-alvo]')?.dataset.alvo ?? null
    const travar = (ev: TouchEvent) => {
      if (ativo) ev.preventDefault()
    }
    const limpar = () => {
      window.clearTimeout(espera)
      document.removeEventListener('pointermove', mover)
      document.removeEventListener('pointerup', soltar)
      document.removeEventListener('pointercancel', cancelar)
      document.removeEventListener('touchmove', travar)
    }
    const mover = (ev: PointerEvent) => {
      if (!ativo) {
        // Mexeu antes de segurar: é rolagem da página, não arrastar.
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) limpar()
        return
      }
      setSobre(alvoEm(ev.clientX, ev.clientY))
    }
    const soltar = (ev: PointerEvent) => {
      const foiArrastar = ativo
      const alvo = foiArrastar ? alvoEm(ev.clientX, ev.clientY) : null
      limpar()
      if (!foiArrastar) return
      ignorarClique.current = true
      if (alvo) moverNota(id, alvo === 'raiz' ? null : alvo)
      else {
        setArrastando(null)
        setSobre(null)
      }
    }
    const cancelar = () => {
      limpar()
      setArrastando(null)
      setSobre(null)
    }
    const espera = window.setTimeout(() => {
      ativo = true
      setArrastando(id)
      navigator.vibrate?.(15)
    }, 350)
    document.addEventListener('pointermove', mover)
    document.addEventListener('pointerup', soltar)
    document.addEventListener('pointercancel', cancelar)
    document.addEventListener('touchmove', travar, { passive: false })
  }
  const notasDaPasta = (id: string | null) => notas.filter((n) => n.pasta_id === id)
  const compartilhadaNota = (n: Anotacao) => (n.pasta_id ? !!pastas.find((p) => p.id === n.pasta_id)?.compartilhada : !!n.compartilhada)

  const trilha = (
    <nav className="anotacoes__trilha" aria-label="Onde você está">
      <button
        type="button"
        data-alvo="raiz"
        className={`anotacoes__trecho${sobre === 'raiz' ? ' anotacoes__trecho--alvo' : ''}`}
        onClick={() => abrirPasta(null)}
        aria-current={!pasta && !nota ? 'location' : undefined}
        {...alvoDeSoltar(null, 'raiz')}
      >
        {pessoal ? 'Avulsas' : 'Anotações'}
      </button>
      {pasta && (
        <>
          <span aria-hidden="true">/</span>
          <button type="button" className="anotacoes__trecho" onClick={() => abrirPasta(pasta.id)} aria-current={!nota ? 'location' : undefined}>
            {pasta.nome}
          </button>
        </>
      )}
      {nota && (
        <>
          <span aria-hidden="true">/</span>
          <span className="anotacoes__trecho" aria-current="location">
            {nota.titulo || 'Sem título'}
          </span>
        </>
      )}
    </nav>
  )

  const item = (
    icone: 'pasta' | 'arquivo',
    nome: string,
    marca: string,
    aoAbrir: () => void,
    opcoes: { extra?: ReactNode; notaId?: string; pastaId?: string } = {},
  ) => {
    const levavel = !!opcoes.notaId && minha(notas.find((n) => n.id === opcoes.notaId)?.autor ?? '')
    const recebe = !!opcoes.pastaId && minha(pastas.find((p) => p.id === opcoes.pastaId)?.autor ?? '')
    return (
      <li key={opcoes.notaId ?? opcoes.pastaId}>
        <button
          type="button"
          className={`arquivo${opcoes.pastaId && sobre === opcoes.pastaId ? ' arquivo--alvo' : ''}${opcoes.notaId && arrastando === opcoes.notaId ? ' arquivo--levando' : ''}`}
          data-alvo={recebe ? opcoes.pastaId : undefined}
          onClick={() => {
            if (ignorarClique.current) {
              ignorarClique.current = false
              return
            }
            aoAbrir()
          }}
          {...(levavel && opcoes.notaId && !arrastarNativo
            ? {
                onPointerDown: (e: EventoDeCaneta<HTMLElement>) => segurar(e, opcoes.notaId!),
                onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
              }
            : {})}
          draggable={levavel && arrastarNativo}
          onDragStart={(e) => {
            if (!levavel || !opcoes.notaId) return
            e.dataTransfer.setData('text/plain', opcoes.notaId)
            e.dataTransfer.effectAllowed = 'move'
            setArrastando(opcoes.notaId)
          }}
          onDragEnd={() => {
            setArrastando(null)
            setSobre(null)
          }}
          {...(recebe && opcoes.pastaId ? alvoDeSoltar(opcoes.pastaId, opcoes.pastaId) : {})}
        >
          <span className="arquivo__icone">
            <Icone nome={icone} tamanho={28} />
          </span>
          <span className="arquivo__nome">{nome}</span>
          <span className="arquivo__marca">{marca}</span>
          {opcoes.extra}
        </button>
      </li>
    )
  }

  const marcaDe = (autor: string, compartilhada: boolean) =>
    pessoal ? '' : compartilhada ? (minha(autor) ? 'Compartilhada' : `De ${quem(autor)}`) : 'Só sua'

  const comandos = (
    <>
      <div className={`anotacoes__barra${pasta ? ' anotacoes__barra--pasta' : ''}`}>
        {(!pasta || minha(pasta.autor)) && (
          <button type="button" className="botao botao--primario" onClick={() => novaNota(pasta?.id ?? null)}>
            <Icone nome="arquivo" />
            Nova anotação
          </button>
        )}
        {(!pasta || minha(pasta.autor)) && (
          <button type="button" className="botao" disabled={!carga.dados} onClick={() => novoDiario(pasta?.id ?? null)}>
            <Icone nome="livro" />
            Diário de sessão
          </button>
        )}
        {!pasta && (
          <button type="button" className="botao" onClick={() => setNomeNovo('')}>
            <Icone nome="pasta" />
            Nova pasta
          </button>
        )}
        {pasta && minha(pasta.autor) && (
          <>
            {!pessoal && (
              <label className="opcao">
                <input
                  type="checkbox"
                  checked={pasta.compartilhada}
                  onChange={(e) => {
                    const compartilhada = e.target.checked
                    setPastas((l) => l.map((p) => (p.id === pasta.id ? { ...p, compartilhada } : p)))
                    alterarPasta(pasta.id, { compartilhada }).catch(falhou)
                  }}
                />
                <span>Compartilhar com a mesa</span>
              </label>
            )}
            <button type="button" className="botao botao--fantasma" onClick={() => setRenomeando(true)}>
              <Icone nome="editar" />
              Renomear
            </button>
            <button type="button" className="botao botao--fantasma" onClick={() => setApagando({ tipo: 'pasta', pasta })}>
              <Icone nome="lixo" />
              Apagar pasta
            </button>
          </>
        )}
        {pasta && !minha(pasta.autor) && <span className="suave">Pasta de {quem(pasta.autor)}, só leitura.</span>}
      </div>

      {pasta && minha(pasta.autor) && renomeando && (
        <NomeDaPasta
          pasta={pasta}
          aoFechar={() => setRenomeando(false)}
          aoMudar={(nome) => {
            setPastas((l) => l.map((p) => (p.id === pasta.id ? { ...p, nome } : p)))
            alterarPasta(pasta.id, { nome }).catch(falhou)
          }}
        />
      )}

      {!pasta && nomeNovo !== null && (
        <form
          className="anotacoes__nova"
          onSubmit={(e) => {
            e.preventDefault()
            criarNovaPasta()
          }}
        >
          <label className="campo">
            <span className="rotulo">Nome da pasta</span>
            <input autoFocus value={nomeNovo} maxLength={60} autoComplete="off" onChange={(e) => setNomeNovo(e.target.value)} />
          </label>
          <button type="submit" className="botao botao--primario" disabled={!nomeNovo.trim()}>
            Criar pasta
          </button>
          <button type="button" className="botao" onClick={() => setNomeNovo(null)}>
            Cancelar
          </button>
        </form>
      )}
    </>
  )

  return (
    <div className="anotacoes">
      {pessoal && !nota && <div className="anotacoes__comandos">{comandos}</div>}
      <section className="bloco" aria-labelledby="t-anotacoes">
        <h2 id="t-anotacoes" className={pessoal ? undefined : 'anotacoes__titulo-oculto'}>
          {pessoal ? 'Anotações avulsas' : 'Anotações'}
        </h2>
        {(!pessoal || pasta || nota) && (
          <div className="anotacoes__topo">
            {(pasta || nota) && (
              <button
                type="button"
                className="botao anotacoes__voltar"
                onClick={() => {
                  // Da anotação volta para a pasta dela (ou para a raiz, se for solta); da pasta volta para a raiz.
                  if (nota) setNotaId(null)
                  else abrirPasta(null)
                }}
              >
                <Icone nome="voltar" />
                Voltar
              </button>
            )}
            {trilha}
          </div>
        )}
        {carga.erro && (
          <p className="aviso" role="alert">
            {carga.erro}
          </p>
        )}
        {erro && (
          <p className="aviso" role="alert">
            {erro}
          </p>
        )}
        {aviso && (
          <p className="nota" role="status">
            {aviso}
          </p>
        )}

        {nota ? (
          <Editor
            key={nota.id}
            nota={nota}
            alvos={alvos}
            editarAoAbrir={editarAoAbrir === nota.id}
            editavel={minha(nota.autor)}
            pastas={pastas.filter((p) => minha(p.autor))}
            compartilhada={compartilhadaNota(nota)}
            pessoal={pessoal}
            campanhas={campanhas}
            aoLigar={(campanhaDestino) => {
              setNotas((l) => l.filter((n) => n.id !== nota.id))
              setNotaId(null)
              setPastaId(null)
              setAviso(
                `Anotação "${nota.titulo || 'Sem título'}" ligada à campanha ${campanhas.find((x) => x.id === campanhaDestino)?.nome ?? ''}. Ela fica na aba Anotações da campanha, só sua até você compartilhar.`,
              )
              ajustarAnotacao(nota.id, { campanha_id: campanhaDestino, pasta_id: null }).catch(falhou)
            }}
            podeApagar={minha(nota.autor) || (!!c?.souMestre && compartilhadaNota(nota))}
            aoSalvar={(titulo, texto) =>
              salvarAnotacao(nota.id, titulo, texto).then(() => setNotas((l) => l.map((n) => (n.id === nota.id ? { ...n, titulo, texto } : n))))
            }
            aoMudar={(mudanca) => {
              setNotas((l) => l.map((n) => (n.id === nota.id ? { ...n, ...mudanca } : n)))
              ajustarAnotacao(nota.id, mudanca).catch(falhou)
              if ('pasta_id' in mudanca) setPastaId(mudanca.pasta_id ?? null)
            }}
            aoApagar={() => setApagando({ tipo: 'nota', nota })}
          />
        ) : (
          <>
            {!pessoal && comandos}

            {notas.some((n) => n.etiqueta) && <FiltroDeEtiqueta valor={filtro} aoMudar={setFiltro} />}
            {carga.carregando && !carga.dados ? (
              <p className="suave">Carregando…</p>
            ) : (
              <ul className="arquivos" aria-label={pasta ? `Conteúdo de ${pasta.nome}` : 'Pastas e anotações'}>
                {!pasta &&
                  !filtro &&
                  pastas.map((p) =>
                    item('pasta', p.nome, marcaDe(p.autor, p.compartilhada), () => abrirPasta(p.id), {
                      pastaId: p.id,
                      extra: <span className="arquivo__conta">{notasDaPasta(p.id).length}</span>,
                    }),
                  )}
                {/* Com um filtro ligado na raiz, mostra as anotações de todas as pastas juntas. */}
                {filtrarPorEtiqueta(filtro && !pasta ? notas : notasDaPasta(pasta?.id ?? null), filtro).map((n) =>
                  item('arquivo', n.titulo || 'Sem título', pasta ? '' : marcaDe(n.autor, !!n.compartilhada), () => setNotaId(n.id), {
                    notaId: n.id,
                    extra: n.etiqueta ? <EtiquetaDeAnotacao id={n.etiqueta} /> : undefined,
                  }),
                )}
              </ul>
            )}
            {!carga.carregando && filtro && filtrarPorEtiqueta(pasta ? notasDaPasta(pasta.id) : notas, filtro).length === 0 && (
              <p className="suave">Nenhuma anotação com essa etiqueta.</p>
            )}
            {!carga.carregando &&
              !filtro &&
              (pasta ? notasDaPasta(pasta.id).length === 0 : pastas.length === 0 && notasDaPasta(null).length === 0) && (
                <p className="suave">{pasta ? 'Esta pasta está vazia.' : 'Nada aqui ainda. Crie uma pasta ou uma anotação.'}</p>
              )}
          </>
        )}
      </section>

      <Dialogo
        aberto={!!apagando}
        titulo={apagando?.tipo === 'pasta' ? 'Apagar pasta' : 'Apagar anotação'}
        aoFechar={() => setApagando(null)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setApagando(null)}>
              Cancelar
            </button>
            <button type="button" className="botao botao--perigo" onClick={confirmarApagar}>
              Apagar
            </button>
          </>
        }
      >
        <p>
          {apagando?.tipo === 'pasta'
            ? `A pasta "${apagando.pasta.nome}" e todas as anotações dentro dela somem para sempre.`
            : 'A anotação some para sempre.'}
        </p>
      </Dialogo>
    </div>
  )
}

function NomeDaPasta({ pasta, aoMudar, aoFechar }: { pasta: PastaDeAnotacoes; aoMudar: (nome: string) => void; aoFechar: () => void }) {
  const [nome, setNome] = useState(pasta.nome)
  useEffect(() => setNome(pasta.nome), [pasta.nome])
  return (
    <label className="campo anotacoes__renomear">
      <span className="rotulo">Renomear pasta</span>
      <input
        autoFocus
        value={nome}
        maxLength={60}
        onChange={(e) => setNome(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            setNome(pasta.nome)
            aoFechar()
          }
        }}
        onBlur={() => {
          const limpo = nome.trim()
          if (limpo && limpo !== pasta.nome) aoMudar(limpo)
          aoFechar()
        }}
      />
    </label>
  )
}

const FORMATOS: { formato: Formato; nome: string; rotulo: ReactNode }[] = [
  { formato: 'negrito', nome: 'Negrito', rotulo: <strong>N</strong> },
  { formato: 'italico', nome: 'Itálico', rotulo: <em>I</em> },
  { formato: 'titulo', nome: 'Cabeçalho', rotulo: 'Cabeçalho' },
  { formato: 'lista', nome: 'Lista', rotulo: 'Lista' },
  { formato: 'caixa', nome: 'Caixa de marcar', rotulo: 'Caixa' },
]

function Editor({
  nota,
  alvos,
  editarAoAbrir,
  editavel,
  pastas,
  compartilhada,
  pessoal,
  campanhas,
  aoLigar,
  podeApagar,
  aoSalvar,
  aoMudar,
  aoApagar,
}: {
  nota: Anotacao
  alvos: Alvos
  /** Abre já no modo de escrever, mesmo com texto (modelo de diário). */
  editarAoAbrir: boolean
  editavel: boolean
  /** Pastas minhas, para onde posso mover. */
  pastas: PastaDeAnotacoes[]
  compartilhada: boolean
  pessoal: boolean
  /** Campanhas a que posso ligar uma anotação pessoal. */
  campanhas: MinhaCampanha[]
  aoLigar: (campanhaId: string) => void
  podeApagar: boolean
  aoSalvar: (titulo: string, texto: string) => Promise<void>
  aoMudar: (m: Partial<Pick<Anotacao, 'pasta_id' | 'compartilhada' | 'etiqueta'>>) => void
  aoApagar: () => void
}) {
  const [titulo, setTitulo] = useState(nota.titulo)
  const [texto, setTexto] = useState(nota.texto)
  const [estado, setEstado] = useState('')
  // Anotação nova (vazia) abre direto para escrever; as com texto abrem lidas, com a formatação.
  const [editando, setEditando] = useState(editavel && (editarAoAbrir || !nota.texto))
  const campo = useRef<HTMLTextAreaElement>(null)
  const [imagens, setImagens] = useState<ImagemDeAnotacao[] | null>(null)
  const [imagemAberta, setImagemAberta] = useState<{ url: string; legenda: string } | null>(null)
  useEffect(() => {
    let vivo = true
    listarImagens(nota.id)
      .then((l) => vivo && setImagens(l))
      .catch(() => vivo && setImagens([]))
    return () => {
      vivo = false
    }
  }, [nota.id])
  const mapaDeImagens = useMemo(() => (imagens ? new Map(imagens.map((x) => [x.id, x.imagem])) : undefined), [imagens])
  const trocarTexto = (novo: string) => {
    setTexto(novo)
    gravar(titulo, novo)
  }
  const acrescentarImagem = async (arquivo: File | undefined) => {
    if (!arquivo) return
    if ((imagens?.length ?? 0) >= LIMITE_DE_IMAGENS) return setEstado(`Limite de ${LIMITE_DE_IMAGENS} imagens por anotação.`)
    try {
      setEstado('Preparando a imagem…')
      const url = await lerImagemDeAnotacao(arquivo, LIMITE_DA_IMAGEM)
      const legenda = arquivo.name.replace(/\.[^.]+$/, '').slice(0, 80)
      const nova = await adicionarImagem(nota.id, url, legenda)
      setImagens((l) => [...(l ?? []), nova])
      const marca = marcaDeImagem(nova.id, legenda)
      const pos = campo.current?.selectionStart ?? texto.length
      const antes = texto.slice(0, pos)
      const prefixo = antes && !antes.endsWith('\n') ? '\n' : ''
      trocarTexto(antes + prefixo + marca + '\n' + texto.slice(pos))
    } catch (e) {
      setEstado(e instanceof Error ? e.message : 'Não foi possível guardar a imagem.')
    }
  }
  const removerImagem = (img: ImagemDeAnotacao) => {
    apagarImagem(img.id)
      .then(() => {
        setImagens((l) => (l ?? []).filter((x) => x.id !== img.id))
        trocarTexto(tirarImagem(texto, img.id))
      })
      .catch((e: Error) => setEstado(e.message))
  }
  const [termoAberto, setTermoAberto] = useState<Termo | null>(null)
  const [cursor, setCursor] = useState(0)
  // Seleção a aplicar assim que o texto novo estiver no campo (antes de a pessoa continuar digitando).
  const selecionar = useRef<{ ini: number; fim: number } | null>(null)
  useLayoutEffect(() => {
    const alvo = selecionar.current
    const el = campo.current
    if (!alvo || !el) return
    selecionar.current = null
    el.focus()
    el.setSelectionRange(alvo.ini, alvo.fim)
  }, [texto])
  const sugestoes = editando ? sugerir(texto, cursor, alvos) : null
  const escolher = (item: { rotulo: string; inserir: string }) => {
    if (!sugestoes) return
    const r = aplicarSugestao(texto, sugestoes, item)
    setTexto(r.texto)
    setCursor(r.cursor)
    selecionar.current = { ini: r.cursor, fim: r.cursor }
  }
  const gravar = (t: string, x: string) => {
    setEstado('Salvando…')
    aoSalvar(t, x)
      .then(() => setEstado('Salvo.'))
      .catch((e: Error) => setEstado(e.message))
  }
  const salvar = () => {
    if (titulo === nota.titulo && texto === nota.texto) return
    gravar(titulo, texto)
  }
  const alternar = (linha: number) => {
    const novo = alternarCaixa(texto, linha)
    setTexto(novo)
    gravar(titulo, novo)
  }
  const formatar = (formato: Formato) => {
    const el = campo.current
    if (!el) return
    const r = aplicarFormato(texto, el.selectionStart, el.selectionEnd, formato)
    setTexto(r.texto)
    selecionar.current = { ini: r.ini, fim: r.fim }
  }
  return (
    <div className="anotacoes__editor">
      {podeApagar && (
        <div className="anotacoes__editor-topo">
          <button
            type="button"
            className="botao botao--fantasma botao--icone"
            onClick={aoApagar}
            aria-label="Apagar anotação"
            title="Apagar anotação"
          >
            <Icone nome="lixo" />
          </button>
        </div>
      )}
      <label className="campo">
        <span className="rotulo">Título</span>
        <input value={titulo} maxLength={80} readOnly={!editavel} onChange={(e) => setTitulo(e.target.value)} onBlur={salvar} />
      </label>
      {editando ? (
        <div className="campo">
          <label htmlFor={`texto-${nota.id}`} className="rotulo">
            Texto
          </label>
          <div className="formatacao__barra" role="toolbar" aria-label="Formatação">
            {FORMATOS.map((f) => (
              <button
                key={f.formato}
                type="button"
                className="botao botao--fantasma"
                onClick={() => formatar(f.formato)}
                aria-label={f.nome}
                title={f.nome}
              >
                {f.rotulo}
              </button>
            ))}
          </div>
          <div className="imagens-da-nota">
            <label className="botao">
              <Icone nome="mapa" />
              Adicionar imagem ou mapa
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  void acrescentarImagem(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
            {(imagens ?? []).map((img) => (
              <span key={img.id} className="imagens-da-nota__item">
                <img src={img.imagem} alt={img.legenda} />
                <button
                  type="button"
                  className="botao botao--fantasma botao--icone"
                  onClick={() => removerImagem(img)}
                  aria-label={`Apagar imagem ${img.legenda}`}
                >
                  <Icone nome="lixo" />
                </button>
              </span>
            ))}
          </div>
          <textarea
            id={`texto-${nota.id}`}
            ref={campo}
            rows={14}
            value={texto}
            maxLength={LIMITE_DO_TEXTO}
            onChange={(e) => {
              setTexto(e.target.value)
              setCursor(e.target.selectionStart)
            }}
            onSelect={(e) => setCursor(e.currentTarget.selectionStart)}
            onBlur={(e) => {
              // Tocar na barra de formatação não é "sair do campo".
              if (e.relatedTarget instanceof Element && e.relatedTarget.closest('.formatacao__barra')) return
              salvar()
            }}
          />
          {sugestoes && (
            <div className="sugestoes" role="group" aria-label="Sugestões de menção">
              {sugestoes.itens.map((it) => (
                <button key={it.inserir} type="button" className="botao" onPointerDown={(e) => e.preventDefault()} onClick={() => escolher(it)}>
                  {it.rotulo}
                </button>
              ))}
            </div>
          )}
          <span className="campo__ajuda" aria-live="polite">
            {estado ||
              'Salva ao sair do campo. Use ** para negrito, * para itálico, # para título, - para lista, @ para citar um personagem e [[ para ligar outra anotação.'}
          </span>
        </div>
      ) : (
        <div className="campo">
          <span className="rotulo">Texto</span>
          <Formatado
            texto={texto}
            alvos={alvos}
            imagens={mapaDeImagens}
            aoAlternar={editavel ? alternar : undefined}
            aoAbrirTermo={setTermoAberto}
            aoAbrirImagem={(url, legenda) => setImagemAberta({ url, legenda })}
          />
          <Dialogo aberto={!!imagemAberta} titulo={imagemAberta?.legenda || 'Imagem'} aoFechar={() => setImagemAberta(null)} larga>
            {imagemAberta && <img className="imagem-ampliada" src={imagemAberta.url} alt={imagemAberta.legenda} />}
          </Dialogo>
          <ResumoDeTermo termo={termoAberto} aoFechar={() => setTermoAberto(null)} />
          <span className="campo__ajuda" aria-live="polite">
            {estado}
          </span>
        </div>
      )}
      {editavel && (
        <button
          type="button"
          className="botao"
          onClick={() => {
            if (editando) salvar()
            setEditando(!editando)
          }}
        >
          {editando ? 'Pronto' : 'Editar texto'}
        </button>
      )}
      {editavel && (
        <div className="anotacoes__barra">
          <label className="campo anotacoes__mover">
            <span className="rotulo">Pasta</span>
            <select value={nota.pasta_id ?? ''} onChange={(e) => aoMudar({ pasta_id: e.target.value || null })}>
              <option value="">Solta (sem pasta)</option>
              {pastas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="campo anotacoes__mover">
            <span className="rotulo">Etiqueta</span>
            <select value={nota.etiqueta ?? ''} onChange={(e) => aoMudar({ etiqueta: (e.target.value || null) as EtiquetaId | null })}>
              <option value="">Sem etiqueta</option>
              {ETIQUETAS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nome}
                </option>
              ))}
            </select>
          </label>
          {nota.pasta_id && (
            <button type="button" className="botao" onClick={() => aoMudar({ pasta_id: null })}>
              <Icone nome="subir" />
              Tirar da pasta
            </button>
          )}
          {pessoal && campanhas.length > 0 && (
            <label className="campo anotacoes__mover">
              <span className="rotulo">Ligar a uma campanha</span>
              <select value="" onChange={(e) => e.target.value && aoLigar(e.target.value)}>
                <option value="">Só pessoal</option>
                {campanhas.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!pessoal && !nota.pasta_id && (
            <label className="opcao">
              <input type="checkbox" checked={compartilhada} onChange={(e) => aoMudar({ compartilhada: e.target.checked })} />
              <span>Compartilhar com a mesa</span>
            </label>
          )}
        </div>
      )}
    </div>
  )
}
