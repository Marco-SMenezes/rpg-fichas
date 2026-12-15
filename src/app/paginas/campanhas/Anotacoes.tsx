import { useEffect, useMemo, useRef, useState, type DragEvent as EventoDeArrastar, type PointerEvent as EventoDeCaneta, type ReactNode } from 'react'
import {
  ajustarAnotacao,
  alterarPasta,
  apagarAnotacao,
  apagarPasta,
  criarAnotacao,
  criarPasta,
  definirOrdem,
  listarAnotacoes,
  listarAnotacoesTodas,
  listarPastas,
  listarPastasTodas,
  salvarAnotacao,
  type Anotacao,
  type PastaDeAnotacoes,
} from '../../../nuvem/anotacoes'
import { mesaDaCampanha, type MinhaCampanha } from '../../../nuvem/campanhas'
import { usuarioAtual } from '../../../nuvem/nuvem'
import { ordenar } from '../../../anotacoes/ordem'
import type { Alvos } from '../../../anotacoes/formatacao'
import { dataBr, modeloDeSessao, proximaSessao } from '../../../anotacoes/diario'
import { EditorDeAnotacao } from './EditorDeAnotacao'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { filtrarPorEtiqueta, type EtiquetaId } from '../../../anotacoes/etiquetas'
import { EtiquetaDeAnotacao, FiltroDeEtiqueta } from '../../componentes/EtiquetaDeAnotacao'
import { useIndiceDeTermos } from '../../componentes/ResumoDeTermo'
import { usePersonagens } from '../../estado'
import { caminho } from '../../rotas'
import { useCarga } from './usarCarga'

/** "14 dez" para o ano corrente, "14 dez 2025" para os outros. */
function dataCurta(iso: string | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const mesmoAno = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', ...(mesmoAno ? {} : { year: 'numeric' }) }).replace(/\./g, '')
}

type Pedido = { tipo: 'pasta'; pasta: PastaDeAnotacoes } | { tipo: 'nota'; nota: Anotacao } | null

/**
 * Anotações da campanha, como num gerenciador de arquivos: a raiz mostra pastas e anotações soltas;
 * abrir uma pasta mostra as anotações dela; abrir uma anotação mostra o texto.
 * A pasta (e a anotação solta) é só de quem criou, até ser compartilhada com a mesa.
 */
export function Anotacoes({
  c,
  campanhas = [],
  abrirNota = null,
}: {
  c?: MinhaCampanha
  campanhas?: MinhaCampanha[]
  abrirNota?: string | null
}) {
  // Sem campanha é a página principal de anotações: as pessoais (sem compartilhar, dá para ligar a uma campanha)
  // e, em grupos, as de cada campanha, que abrem no mesmo painel.
  const todas = !c
  const [grupo, setGrupo] = useState<string | null>(null)
  /** Campanha do que se está vendo (null = anotações pessoais). */
  const campanhaId = c ? c.id : grupo
  const cc = c ?? campanhas.find((x) => x.id === campanhaId)
  const pessoal = !campanhaId
  const carga = useCarga(
    async () =>
      c
        ? { pastas: await listarPastas(c.id), notas: await listarAnotacoes(c.id) }
        : { pastas: await listarPastasTodas(), notas: await listarAnotacoesTodas() },
    [c?.id],
  )
  const mesa = useCarga(() => (campanhaId ? mesaDaCampanha(campanhaId) : Promise.resolve([])), [campanhaId])
  /** Grupos de campanha abertos na lista (página principal). */
  const [gruposAbertos, setGruposAbertos] = useState<Set<string>>(new Set())
  const [pastas, setPastas] = useState<PastaDeAnotacoes[]>([])
  const [notas, setNotas] = useState<Anotacao[]>([])
  const [pastaId, setPastaId] = useState<string | null>(null)
  const [notaId, setNotaId] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<EtiquetaId | null>(null)
  const [nomeNovo, setNomeNovo] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [renomeando, setRenomeando] = useState(false)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const [apagando, setApagando] = useState<Pedido>(null)
  /** Pastas com a lista de anotações aberta embaixo (computador). */
  const [abertas, setAbertas] = useState<Set<string>>(new Set())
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
    setGrupo(alvo.campanha_id)
    setPastaId(alvo.pasta_id)
    setNotaId(alvo.id)
  }, [abrirNota, carga.dados])

  useEffect(() => {
    if (todas && grupo) setGruposAbertos((a) => (a.has(grupo) ? a : new Set(a).add(grupo)))
  }, [todas, grupo])

  // Com o que @Nome e [[Título]] podem se ligar: as fichas (da mesa, ou as minhas se for pessoal) e as outras anotações daqui.
  const alvos = useMemo<Alvos>(
    () => ({
      termos,
      personagens: campanhaId
        ? (mesa.dados ?? []).flatMap((m) =>
            m.personagem_id && m.personagem_nome ? [{ nome: m.personagem_nome, href: caminho.fichaMesa(campanhaId, m.personagem_id) }] : [],
          )
        : minhasFichas.filter((f) => f.nome.trim()).map((f) => ({ nome: f.nome, href: caminho.ficha(f.id) })),
      notas: notas
        .filter((n) => n.titulo.trim() && n.campanha_id === campanhaId)
        .map((n) => ({ titulo: n.titulo, href: campanhaId ? caminho.campanha(campanhaId, 'anotacoes', n.id) : caminho.anotacoes(n.id) })),
    }),
    [campanhaId, mesa.dados, minhasFichas, notas, termos],
  )

  const pasta = pastas.find((p) => p.id === pastaId) ?? null
  const nota = notas.find((n) => n.id === notaId) ?? null
  const minha = (autor: string) => autor === eu
  const dosAutores = useMemo(() => {
    const m = new Map<string, string>()
    for (const x of mesa.dados ?? []) m.set(x.usuario, x.apelido || x.personagem_nome || 'Jogador')
    if (cc) m.set(cc.mestre, 'Mestre')
    return m
  }, [mesa.dados, cc])
  const quem = (autor: string) => (minha(autor) ? 'você' : (dosAutores.get(autor) ?? 'Jogador'))
  const falhou = (e: unknown) => setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')

  useEffect(() => {
    if (pastaId) setAbertas((a) => (a.has(pastaId) ? a : new Set(a).add(pastaId)))
  }, [pastaId])

  /** No computador: apertar a pasta abre ou fecha a lista dela, sem fechar a anotação que está aberta. */
  const alternarPasta = (id: string) => {
    setNomeNovo(null)
    setRenomeando(false)
    setErro('')
    setAviso('')
    if (abertas.has(id)) {
      setAbertas((a) => {
        const n = new Set(a)
        n.delete(id)
        return n
      })
      if (pastaId === id) setPastaId(null)
    } else {
      setPastaId(id)
      setGrupo(pastas.find((p) => p.id === id)?.campanha_id ?? null)
    }
  }

  const abrirPasta = (id: string | null, deGrupo?: string | null) => {
    if (id) setGrupo(pastas.find((p) => p.id === id)?.campanha_id ?? null)
    else if (deGrupo !== undefined) setGrupo(deGrupo)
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
      numero: proximaSessao(notas.filter((n) => n.campanha_id === campanhaId).map((n) => n.titulo)),
      data: dataBr(new Date()),
      presentes: campanhaId ? alvos.personagens.map((p) => p.nome) : [],
    })
    criarAnotacao(campanhaId, pastaDestino, modelo.titulo)
      .then(async (n) => {
        await salvarAnotacao(n.id, modelo.titulo, modelo.texto)
        setNotas((l) => [...l, { ...n, titulo: modelo.titulo, texto: modelo.texto }])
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
    if (!n || !minha(n.autor) || n.pasta_id === destino || (destino && !(dono && minha(dono.autor) && dono.campanha_id === n.campanha_id))) return
    setNotas((l) => l.map((x) => (x.id === id ? { ...x, pasta_id: destino } : x)))
    ajustarAnotacao(id, { pasta_id: destino }).catch(falhou)
  }
  /** Arrastar uma anotação para cima de outra da mesma pasta: ela toma o lugar da outra na lista. */
  const reposicionar = (id: string, outraId: string) => {
    setArrastando(null)
    setSobre(null)
    const n = notas.find((x) => x.id === id)
    const outra = notas.find((x) => x.id === outraId)
    if (!n || !outra || id === outraId || !minha(n.autor) || !minha(outra.autor) || n.pasta_id !== outra.pasta_id || n.campanha_id !== outra.campanha_id) return
    const atual = notasDaPasta(n.pasta_id, n.campanha_id).map((x) => x.id)
    const de = atual.indexOf(id)
    const para = atual.indexOf(outraId)
    atual.splice(de, 1)
    atual.splice(para, 0, id)
    const ids = atual
    aplicarOrdem(ids)
  }
  /** Solta o que está sendo levado em `alvo`: uma anotação (`nota:ID`), a raiz ou uma pasta. */
  const soltarEm = (id: string, alvo: string) => {
    if (alvo.startsWith('nota:')) reposicionar(id, alvo.slice(5))
    else moverNota(id, alvo === 'raiz' ? null : alvo)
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
      if (arrastando) soltarEm(arrastando, destino ?? 'raiz')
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
      if (alvo) soltarEm(id, alvo)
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
  /** Guarda a nova ordem (ids na ordem desejada); só as minhas são gravadas. */
  const aplicarOrdem = (ids: string[]) => {
    const novas = ids.map((id, ordem) => ({ id, ordem }))
    setNotas((l) => l.map((x) => ({ ...x, ordem: novas.find((p) => p.id === x.id)?.ordem ?? x.ordem })))
    definirOrdem(novas.filter((p) => minha(notas.find((x) => x.id === p.id)?.autor ?? ''))).catch(falhou)
  }
  const abrirNotaDaArvore = (n: Anotacao) => {
    setGrupo(n.campanha_id)
    setPastaId(n.pasta_id)
    setNotaId(n.id)
  }
  /** Anotações de uma pasta; para as soltas (id null), as da campanha `deCampanha` (null = pessoais). */
  const notasDaPasta = (id: string | null, deCampanha: string | null = campanhaId) =>
    ordenar(notas.filter((n) => n.pasta_id === id && (id !== null || n.campanha_id === deCampanha)))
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
        {cc ? (todas ? cc.nome : 'Anotações') : 'Avulsas'}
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
    opcoes: { extra?: ReactNode; notaId?: string; pastaId?: string; previa?: string; data?: string } = {},
  ) => {
    const levavel = !!opcoes.notaId && minha(notas.find((n) => n.id === opcoes.notaId)?.autor ?? '')
    const recebe = !!opcoes.pastaId && minha(pastas.find((p) => p.id === opcoes.pastaId)?.autor ?? '')
    const chaveDaNota = opcoes.notaId ? `nota:${opcoes.notaId}` : undefined
    return (
      <li key={opcoes.notaId ?? opcoes.pastaId}>
        <button
          type="button"
          className={`arquivo${opcoes.notaId ? ' arquivo--nota' : ''}${opcoes.notaId && opcoes.notaId === notaId ? ' arquivo--aberta' : ''}${(opcoes.pastaId && sobre === opcoes.pastaId) || (chaveDaNota && sobre === chaveDaNota && arrastando !== opcoes.notaId) ? ' arquivo--alvo' : ''}${opcoes.notaId && arrastando === opcoes.notaId ? ' arquivo--levando' : ''}`}
          data-alvo={recebe ? opcoes.pastaId : levavel ? chaveDaNota : undefined}
          aria-current={opcoes.notaId && opcoes.notaId === notaId ? 'true' : undefined}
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
          {...(recebe && opcoes.pastaId ? alvoDeSoltar(opcoes.pastaId, opcoes.pastaId) : levavel && chaveDaNota ? alvoDeSoltar(chaveDaNota, chaveDaNota) : {})}
        >
          <span className="arquivo__icone">
            <Icone nome={icone} tamanho={28} />
          </span>
          <span className="arquivo__nome">{nome}</span>
          {opcoes.previa && <span className="arquivo__previa">{opcoes.previa}</span>}
          <span className="arquivo__marca">{[marca, opcoes.data].filter(Boolean).join(' · ')}</span>
          {opcoes.extra}
        </button>
      </li>
    )
  }

  const linhaDaNota = (n: Anotacao) =>
    item('arquivo', n.titulo || 'Sem título', '', () => abrirNotaDaArvore(n), {
      notaId: n.id,
      data: n.mostrar_data === false ? undefined : dataCurta(n.atualizado_em),
      extra: n.etiqueta ? <EtiquetaDeAnotacao id={n.etiqueta} /> : undefined,
    })

  /** Abre ou fecha o grupo de uma campanha na lista da página principal. */
  const alternarGrupo = (id: string) => {
    setNomeNovo(null)
    setRenomeando(false)
    setErro('')
    setAviso('')
    if (gruposAbertos.has(id)) {
      setGruposAbertos((a) => {
        const n = new Set(a)
        n.delete(id)
        return n
      })
      if (grupo === id) {
        setGrupo(null)
        setPastaId(null)
      }
    } else {
      setGrupo(id)
      setPastaId(null)
    }
  }

  /** Pastas (que abrem a lista embaixo) e anotações soltas de uma campanha (null = pessoais). */
  const grupoDaArvore = (g: string | null) => {
    const aceitaSoltar = !todas || g === null
    return (
      <>
        {pastas
          .filter((p) => p.campanha_id === g)
          .map((p) => (
            <div key={p.id} className="anotacoes__grupo">
              <button
                type="button"
                data-alvo={minha(p.autor) ? p.id : undefined}
                className={`anotacoes__pasta${pasta?.id === p.id ? ' anotacoes__pasta--atual' : ''}${sobre === p.id ? ' anotacoes__pasta--alvo' : ''}`}
                aria-expanded={abertas.has(p.id)}
                onClick={() => alternarPasta(p.id)}
                {...(minha(p.autor) ? alvoDeSoltar(p.id, p.id) : {})}
              >
                <Icone nome="pasta" tamanho={18} />
                <span className="anotacoes__pasta-nome">{p.nome}</span>
                <span className="anotacoes__pasta-conta">{notasDaPasta(p.id, g).length}</span>
              </button>
              {abertas.has(p.id) && <ul className="arquivos anotacoes__dentro">{notasDaPasta(p.id, g).map(linhaDaNota)}</ul>}
            </div>
          ))}
        <div className="anotacoes__grupo">
          <button
            type="button"
            data-alvo={aceitaSoltar ? 'raiz' : undefined}
            className={`anotacoes__pasta${!pasta && campanhaId === g ? ' anotacoes__pasta--atual' : ''}${aceitaSoltar && sobre === 'raiz' ? ' anotacoes__pasta--alvo' : ''}`}
            onClick={() => abrirPasta(null, g)}
            {...(aceitaSoltar ? alvoDeSoltar(null, 'raiz') : {})}
          >
            <Icone nome="arquivo" tamanho={18} />
            <span className="anotacoes__pasta-nome">{todas && g === null ? 'Avulsas' : 'Soltas'}</span>
            <span className="anotacoes__pasta-conta">{notasDaPasta(null, g).length}</span>
          </button>
          <ul className="arquivos anotacoes__dentro">{notasDaPasta(null, g).map(linhaDaNota)}</ul>
        </div>
      </>
    )
  }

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
          <button type="button" className="botao anotacoes__aparte" onClick={() => setNomeNovo('')}>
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
            <button type="button" className="botao botao--fantasma anotacoes__aparte" onClick={() => setRenomeando(true)}>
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
    <div className={`anotacoes${nota ? ' anotacoes--com-nota' : ''}`}>
      {todas && <div className="anotacoes__comandos">{comandos}</div>}
      <section className="bloco" aria-labelledby="t-anotacoes">
        <h2 id="t-anotacoes" className={todas ? undefined : 'anotacoes__titulo-oculto'}>
          {todas ? 'Anotações avulsas' : 'Anotações'}
        </h2>
        {(!todas || pasta || nota) && (
          <div className={`anotacoes__topo${nota ? '' : ' anotacoes__topo--so-pasta'}`}>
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

        {!todas && (
          <a className="botao botao--fantasma anotacoes__minhas" href={caminho.anotacoes()}>
            <Icone nome="voltar" />
            Minhas anotações
          </a>
        )}
        {!todas && <div className="anotacoes__comandos">{comandos}</div>}

        <div className="anotacoes__painel">
          <div className="anotacoes__lista">
            {notas.some((n) => n.etiqueta) && <FiltroDeEtiqueta valor={filtro} aoMudar={setFiltro} />}
            {carga.carregando && !carga.dados ? (
              <p className="suave">Carregando…</p>
            ) : (
              <nav className="anotacoes__arvore" aria-label="Pastas e anotações">
                {filtro ? (
                  <ul className="arquivos" aria-label="Pastas e anotações">
                    {filtrarPorEtiqueta(notas, filtro).map(linhaDaNota)}
                  </ul>
                ) : todas ? (
                  <>
                    {grupoDaArvore(null)}
                    {campanhas.map((x) => {
                      const aberto = gruposAbertos.has(x.id)
                      return (
                        <div key={x.id} className="anotacoes__campanha">
                          <button
                            type="button"
                            className={`anotacoes__pasta anotacoes__pasta--campanha${campanhaId === x.id ? ' anotacoes__pasta--atual' : ''}`}
                            aria-expanded={aberto}
                            onClick={() => alternarGrupo(x.id)}
                          >
                            <Icone nome="mapa" tamanho={18} />
                            <span className="anotacoes__pasta-nome">{x.nome}</span>
                            <span className="anotacoes__pasta-conta">{notas.filter((n) => n.campanha_id === x.id).length}</span>
                          </button>
                          {aberto && grupoDaArvore(x.id)}
                        </div>
                      )
                    })}
                  </>
                ) : (
                  grupoDaArvore(c.id)
                )}
              </nav>
            )}
            {!carga.carregando && filtro && filtrarPorEtiqueta(pasta ? notasDaPasta(pasta.id) : notas, filtro).length === 0 && (
              <p className="suave">Nenhuma anotação com essa etiqueta.</p>
            )}
            {!carga.carregando &&
              !filtro &&
              (pasta
                ? notasDaPasta(pasta.id).length === 0
                : pastas.filter((p) => p.campanha_id === (todas ? null : campanhaId)).length === 0 &&
                  notasDaPasta(null, todas ? null : campanhaId).length === 0) && (
                <p className="suave">{pasta ? 'Esta pasta está vazia.' : 'Nada aqui ainda. Crie uma pasta ou uma anotação.'}</p>
              )}
          </div>
          <div className="anotacoes__detalhe">
            {nota ? (
              <EditorDeAnotacao
                key={nota.id}
                nota={nota}
                alvos={alvos}
                editavel={minha(nota.autor)}
                pastas={pastas.filter((p) => minha(p.autor) && p.campanha_id === nota.campanha_id)}
                compartilhada={compartilhadaNota(nota)}
                pessoal={!nota.campanha_id}
                campanhas={campanhas}
                aoLigar={(campanhaDestino) => {
                  setNotas((l) => l.map((n) => (n.id === nota.id ? { ...n, campanha_id: campanhaDestino, pasta_id: null } : n)))
                  setNotaId(null)
                  setPastaId(null)
                  setAviso(
                    `Anotação "${nota.titulo || 'Sem título'}" ligada à campanha ${campanhas.find((x) => x.id === campanhaDestino)?.nome ?? ''}. Ela fica na aba Anotações da campanha, só sua até você compartilhar.`,
                  )
                  ajustarAnotacao(nota.id, { campanha_id: campanhaDestino, pasta_id: null }).catch(falhou)
                }}
                podeApagar={minha(nota.autor) || (!!campanhas.concat(c ? [c] : []).find((x) => x.id === nota.campanha_id)?.souMestre && compartilhadaNota(nota))}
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
              <p className="anotacoes__vazio suave">Escolha uma anotação na lista ou crie uma nova.</p>
            )}
          </div>
        </div>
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
