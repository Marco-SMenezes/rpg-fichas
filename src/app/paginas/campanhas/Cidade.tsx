/** Editor do mapa de cidade (só o mestre): põe, move, gira e personaliza construções; traça ruas, rio e muralha. */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import {
  ALTURA_DA_CIDADE,
  CONSTRUCOES,
  formatosDe,
  LARGURA_DA_CIDADE,
  PAREDES,
  TAMANHOS,
  TELHADOS,
  TIPOS_DE_PECA,
  VISOES,
  apagarNaCidade,
  encaixar,
  gerarCidade,
  ocupado,
  pecaEm,
  porPeca,
  tracarNaCidade,
  tracoNaGrade,
  type Cidade,
  type Peca,
  type TipoDePeca,
} from '../../../mapas/cidade'
import { desenharCidade } from '../../../mapas/desenhoCidade'
import type { Ponto } from '../../../mapas/regiao'
import type { MinhaCampanha } from '../../../nuvem/campanhas'
import { apagarMapa, publicarRegiao, salvarMapa, type CidadeSalva } from '../../../nuvem/mapas'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { caminho } from '../../rotas'
import { sortear } from './NovaCidade'
import { useTelaLarga } from '../../useTelaLarga'
import { BotoesDoMapa, TopoDoMapa } from './TelaDoMapa'
import { useZoomDaFolha } from './usarZoomDaFolha'

const FERRAMENTAS = [
  { id: 'mover', nome: 'Mover' },
  { id: 'peca', nome: 'Construir' },
  { id: 'ruas', nome: 'Rua' },
  { id: 'rios', nome: 'Rio' },
  { id: 'muralhas', nome: 'Muralha' },
  { id: 'apagar', nome: 'Apagar' },
] as const
type Ferramenta = (typeof FERRAMENTAS)[number]['id']
const ESPESSURA = { ruas: 35, rios: 70, muralhas: 12 }

export function EditorDeCidade({ c, salva }: { c: MinhaCampanha; salva: CidadeSalva }) {
  const larga = useTelaLarga()
  const [ajustes, setAjustes] = useState(false)
  const [cidade, setCidade] = useState(salva.dados)
  const [nome, setNome] = useState(salva.nome)
  const [ferramenta, setFerramenta] = useState<Ferramenta>(salva.dados.pecas.length ? 'mover' : 'peca')
  const [tipo, setTipo] = useState<TipoDePeca>('casa')
  const [traco, setTraco] = useState<Ponto[]>([])
  const [passado, setPassado] = useState<Cidade[]>([])
  const [marcada, setMarcada] = useState<Peca | null>(null)
  const [zoom, setZoom] = useState(1)
  const [estado, setEstado] = useState<'' | 'Salvando…' | 'Salvo' | 'Não salvou'>('')
  const [erro, setErro] = useState('')
  const [naoCoube, setNaoCoube] = useState(false)
  const [apagando, setApagando] = useState(false)
  const [pronto, setPronto] = useState(false)
  const tela = useRef<HTMLCanvasElement>(null)
  const quadro = useRef<HTMLDivElement>(null)
  const folha = useRef<HTMLDivElement>(null)
  // A peça que o dedo está levando, e se já saiu do lugar.
  const levando = useRef<{ peca: Peca; antes: Cidade; dx: number; dy: number; andou: boolean } | null>(null)
  const { mouse, pincou, toque, aproximar } = useZoomDaFolha(quadro, folha, zoom, setZoom, ferramenta === 'mover', () => cancelou())

  useEffect(() => {
    let vivo = true
    void document.fonts.load('700 22px Alegreya').then(() => vivo && setPronto(true))
    return () => {
      vivo = false
    }
  }, [])
  const escolhida = marcada && cidade.pecas.includes(marcada) ? marcada : null
  useEffect(() => {
    if (!pronto) return
    const q = requestAnimationFrame(() => {
      desenharCidade(tela.current!, cidade, escolhida, cidade.grade)
      setTraco((t) => (t.length ? [] : t))
    })
    return () => cancelAnimationFrame(q)
  }, [cidade, pronto, escolhida])

  const mudar = (nova: Cidade) => {
    if (nova === cidade) return false
    setNaoCoube(false)
    setPassado((p) => [...p, cidade].slice(-30))
    setCidade(nova)
    return true
  }

  // Salva sozinho um instante depois da última mudança, e na hora ao sair da tela.
  const atual = useRef({ nome: salva.nome, cidade: salva.dados })
  const gravado = useRef(atual.current)
  atual.current = { nome, cidade }
  const fila = useRef(Promise.resolve())
  const gravar = useRef(() => {
    fila.current = fila.current.then(async () => {
      const v = atual.current
      if (v.nome === gravado.current.nome && v.cidade === gravado.current.cidade) return
      setEstado('Salvando…')
      try {
        await salvarMapa(salva.id, v.nome, v.cidade)
        // Os jogadores recebem a mudança, ou perdem o mapa se o mestre desmarcou.
        if (v.cidade.jogadores || gravado.current.cidade.jogadores) await publicarRegiao(salva.campanha_id, salva.id, v.nome, v.cidade)
        gravado.current = v
        setEstado('Salvo')
        setErro('')
      } catch (e) {
        setEstado('Não salvou')
        setErro(e instanceof Error ? e.message : 'Não foi possível salvar o mapa.')
      }
    })
    return fila.current
  }).current
  useEffect(() => {
    const t = setTimeout(() => void gravar(), 700)
    return () => clearTimeout(t)
  }, [nome, cidade, gravar])
  useEffect(() => () => void gravar(), [gravar])

  const ponto = (e: PointerEvent): Ponto => {
    const q = tela.current!.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(LARGURA_DA_CIDADE, ((e.clientX - q.left) / q.width) * LARGURA_DA_CIDADE)),
      y: Math.max(0, Math.min(ALTURA_DA_CIDADE, ((e.clientY - q.top) / q.height) * ALTURA_DA_CIDADE)),
    }
  }
  const tracando = ferramenta === 'ruas' || ferramenta === 'rios' || ferramenta === 'muralhas'

  const baixou = (e: PointerEvent) => {
    if (e.isPrimary) pincou.current = false
    if (!e.isPrimary || e.button !== 0 || ferramenta === 'mover') return
    const p = ponto(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    if (tracando) setTraco([p])
    else if (ferramenta === 'peca') {
      const tocada = pecaEm(cidade, p)
      // A praça é chão: tocar nela põe uma construção em cima.
      levando.current =
        tocada && (tocada.tipo !== 'praca' || tipo === 'praca')
          ? { peca: tocada, antes: cidade, dx: p.x - tocada.x, dy: p.y - tocada.y, andou: false }
          : null
    }
  }
  const andou = (e: PointerEvent) => {
    if (!e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const p = ponto(e)
    if (tracando) return setTraco((t) => (t.length ? [...t, p] : t))
    const l = levando.current
    if (!l || (!l.andou && Math.hypot(p.x - l.peca.x - l.dx, p.y - l.peca.y - l.dy) < 14)) return
    const solto = { x: Math.round(p.x - l.dx), y: Math.round(p.y - l.dy) }
    const nova = { ...l.peca, ...(cidade.grade ? encaixar(solto, l.peca) : solto) }
    const velha = l.peca
    setCidade((c) => ({ ...c, pecas: c.pecas.map((x) => (x === velha ? nova : x)) }))
    l.peca = nova
    l.andou = true
    setMarcada(nova)
  }
  const soltou = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || mouse.arrastou() || pincou.current) return
    const p = ponto(e)
    if (ferramenta === 'mover') {
      // Dois toques seguidos aproximam, e mais dois voltam.
      const a = toque.current
      if (a && e.timeStamp - a.t < 300 && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 48) {
        toque.current = null
        aproximar(zoom > 1 ? 1 / zoom : 2.5, e.clientX, e.clientY, e.pointerType === 'touch')
      } else toque.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }
      return setMarcada(pecaEm(cidade, p))
    }
    if (tracando) {
      if (!traco.length) return
      if (!mudar(tracarNaCidade(cidade, ferramenta, [...traco, p]))) setTraco([])
    } else if (ferramenta === 'apagar') {
      mudar(apagarNaCidade(cidade, p))
      setMarcada(null)
    } else {
      const l = levando.current
      levando.current = null
      if (l?.andou) {
        // No quadriculado, soltar em cima de outra peça devolve ao lugar.
        if (cidade.grade && ocupado(cidade, l.peca, l.peca)) {
          setCidade(l.antes)
          setMarcada(null)
          setNaoCoube(true)
        } else setPassado((h) => [...h, l.antes].slice(-30))
      } else if (l) setMarcada(l.peca)
      else {
        const nova = porPeca(cidade, { ...p, tipo, semente: sortear() })
        if (mudar(nova)) setMarcada(nova.pecas[nova.pecas.length - 1]!)
        else setNaoCoube(!!cidade.grade)
      }
    }
  }
  const cancelou = () => {
    setTraco([])
    if (levando.current) setCidade(levando.current.antes)
    levando.current = null
  }

  const trocar = (mudanca: Partial<Peca>) => {
    if (!escolhida) return
    const nova = { ...escolhida, ...mudanca }
    // Outro tamanho ocupa outros quadrados.
    if (cidade.grade && (mudanca.tamanho || mudanca.tipo)) Object.assign(nova, encaixar(nova, nova))
    // Sem valor, a chave sai: o banco guarda o mesmo que a tela.
    for (const k of Object.keys(mudanca) as (keyof Peca)[]) if (nova[k] === undefined) delete nova[k]
    mudar({ ...cidade, pecas: cidade.pecas.map((x) => (x === escolhida ? nova : x)) })
    setMarcada(nova)
  }

  const segmentos = <T extends string>(rotulo: string, opcoes: readonly { valor: T; nome: string }[], atual: T, escolher: (v: T) => void) => (
    <div className="segmentos regiao__opcoes" role="group" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button key={o.valor} type="button" aria-pressed={atual === o.valor} onClick={() => escolher(o.valor)}>
          {o.nome}
        </button>
      ))}
    </div>
  )

  const cores = (rotulo: string, lista: readonly { cor: string; nome: string }[], atual: number | undefined, escolher: (v?: number) => void) => (
    <div className="cidade__cores" role="group" aria-label={rotulo}>
      <span aria-hidden="true">{rotulo}</span>
      {lista.map((x, i) => (
        <button
          key={x.cor}
          type="button"
          aria-label={x.nome}
          title={x.nome}
          aria-pressed={atual === i}
          style={{ background: x.cor }}
          onClick={() => escolher(atual === i ? undefined : i)}
        />
      ))}
    </div>
  )

  const ferramentas = (
    <>
      {segmentos(
        'Ferramentas',
        FERRAMENTAS.map((f) => ({ valor: f.id, nome: f.nome })),
        ferramenta,
        (f) => {
          setFerramenta(f)
          setAjustes(false)
          // Trocar de ferramenta fecha a ficha: o mapa volta a ficar grande.
          setMarcada(null)
        },
      )}
      {segmentos(
        'Construção',
        [
          { valor: 'livre', nome: 'Livre' },
          { valor: 'grade', nome: 'Quadriculado' },
        ],
        cidade.grade ? 'grade' : 'livre',
        (modo) => {
          if ((modo === 'grade') === !!cidade.grade) return
          mudar({ ...cidade, grade: modo === 'grade' || undefined })
        },
      )}
      {naoCoube && (
        <p className="suave editor-mapa__aviso" role="status">
          Não cabe aí: já tem algo nesses quadrados.
        </p>
      )}
    </>
  )
  const oQueConstruir =
    ferramenta === 'peca' &&
    segmentos(
      'O que construir',
      TIPOS_DE_PECA.map((t) => ({ valor: t.tipo, nome: t.nome })),
      tipo,
      setTipo,
    )
  const passoDoGiro = cidade.grade ? 90 : 15

  const construcao = escolhida && CONSTRUCOES.includes(escolhida.tipo)
  const nomeDoTipo = escolhida && TIPOS_DE_PECA.find((t) => t.tipo === escolhida.tipo)!.nome
  const ficha = escolhida && (
    <div className="regiao__ficha" role="region" aria-label={escolhida.nome || nomeDoTipo!}>
      <div className="regiao__titulo">
        <h3>{escolhida.nome || nomeDoTipo}</h3>
        <button type="button" className="botao botao--fantasma botao--icone" aria-label="Fechar a construção" onClick={() => setMarcada(null)}>
          <Icone nome="fechar" />
        </button>
      </div>
      <div className="regiao__campos">
        {construcao && (
          <>
            <label>
              Nome
              <input value={escolhida.nome} maxLength={40} onChange={(e) => trocar({ nome: e.target.value })} />
            </label>
            <label>
              O que é
              <select value={escolhida.tipo} onChange={(e) => trocar({ tipo: e.target.value as TipoDePeca })}>
                {TIPOS_DE_PECA.filter((t) => CONSTRUCOES.includes(t.tipo)).map((t) => (
                  <option key={t.tipo} value={t.tipo}>
                    {t.nome}
                  </option>
                ))}
              </select>
            </label>
            {segmentos(
              'Formato',
              formatosDe(escolhida.tipo).map((f) => ({ valor: f.tipo, nome: f.nome })),
              escolhida.formato,
              (formato) => trocar({ formato }),
            )}
            {cores('Telhado', TELHADOS, escolhida.telhado, (telhado) => trocar({ telhado }))}
            {cores('Paredes', PAREDES, escolhida.parede, (parede) => trocar({ parede }))}
          </>
        )}
        {segmentos(
          'Tamanho',
          TAMANHOS.map((t) => ({ valor: t.tipo, nome: t.nome })),
          escolhida.tamanho,
          (tamanho) => trocar({ tamanho }),
        )}
        {construcao && (
          <label>
            Descrição
            <textarea
              rows={2}
              maxLength={300}
              value={escolhida.descricao ?? ''}
              onChange={(e) => trocar({ descricao: e.target.value || undefined })}
            />
          </label>
        )}
        {construcao && (
          <label className="mapa__marca">
            <input type="checkbox" checked={!!escolhida.revelado} onChange={(e) => trocar({ revelado: e.target.checked || undefined })} />
            Nome e descrição revelados aos jogadores
          </label>
        )}
      </div>
      <div className="mapa__linha">
        <button type="button" className="botao" onClick={() => trocar({ giro: (escolhida.giro + 360 - passoDoGiro) % 360 })}>
          Girar ↺
        </button>
        <button type="button" className="botao" onClick={() => trocar({ giro: (escolhida.giro + passoDoGiro) % 360 })}>
          Girar ↻
        </button>
        <button type="button" className="botao" onClick={() => trocar({ semente: sortear() })}>
          Outro desenho
        </button>
        <button
          type="button"
          className="botao botao--fantasma"
          onClick={() => {
            mudar({ ...cidade, pecas: cidade.pecas.filter((x) => x !== escolhida) })
            setMarcada(null)
          }}
        >
          Tirar do mapa
        </button>
      </div>
    </div>
  )

  return (
    <section data-ajustes={ajustes || undefined} className="bloco mapas regiao editor-mapa" aria-label={`Editor do mapa ${nome}`}>
      <TopoDoMapa
        voltar={caminho.campanha(c.id, 'mapas')}
        nome={nome}
        aoRenomear={setNome}
        estado={estado}
        ajustes={ajustes}
        aoAjustar={() => setAjustes((v) => !v)}
      >
        <BotoesDoMapa
          podeDesfazer={!!passado.length}
          aoDesfazer={() => {
            setCidade(passado[passado.length - 1]!)
            setPassado((p) => p.slice(0, -1))
            setMarcada(null)
          }}
          podeDiminuir={zoom > 1}
          aoDiminuir={() => setZoom((z) => Math.max(1, z - 0.5))}
          podeAumentar={zoom < 3}
          aoAumentar={() => setZoom((z) => Math.min(3, z + 0.5))}
        />
      </TopoDoMapa>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      {!larga && <div className="editor-mapa__ferramentas">{ferramentas}</div>}
      <div className="editor-mapa__corpo">
        <div className="editor-mapa__area">
          <div className={`regiao__quadro${ferramenta === 'mover' ? ' regiao__quadro--mao' : ''}`} ref={quadro}>
            <div
              className="regiao__folha"
              ref={folha}
              style={{ '--proporcao': LARGURA_DA_CIDADE / ALTURA_DA_CIDADE, '--zoom': zoom } as CSSProperties}
            >
              <canvas
                ref={tela}
                className={`regiao__tela${ferramenta === 'mover' ? '' : ' regiao__tela--desenhando'}`}
                width={LARGURA_DA_CIDADE}
                height={ALTURA_DA_CIDADE}
                role="img"
                aria-label={`Mapa ${nome}`}
                onPointerDown={baixou}
                onPointerMove={andou}
                onPointerUp={soltou}
                onPointerCancel={cancelou}
              />
              {traco.length > 0 && ferramenta !== 'mover' && ferramenta !== 'peca' && ferramenta !== 'apagar' && (
                <svg className="regiao__risco" viewBox={`0 0 ${LARGURA_DA_CIDADE} ${ALTURA_DA_CIDADE}`} aria-hidden="true">
                  <polyline
                    points={[...(cidade.grade ? tracoNaGrade(traco) : traco), ...(cidade.grade ? tracoNaGrade(traco) : traco).slice(-1)]
                      .map((p) => `${p.x},${p.y}`)
                      .join(' ')}
                    style={{ strokeWidth: ESPESSURA[ferramenta] }}
                  />
                </svg>
              )}
            </div>
          </div>
        </div>
        <div className="mapa__controles">
          {larga && ferramentas}
          {ficha}
          {oQueConstruir}
          <div className="editor-mapa__ajustes">
            {segmentos(
              'Visual',
              VISOES.map((v) => ({ valor: v.tipo, nome: v.nome })),
              cidade.visao,
              (visao) => mudar(visao === cidade.visao ? cidade : { ...cidade, visao }),
            )}
            {cidade.gerada && (
              <button
                type="button"
                className="botao"
                onClick={() => {
                  mudar({
                    ...gerarCidade({ ...cidade.gerada!, visao: cidade.visao }, sortear()),
                    jogadores: cidade.jogadores,
                    grade: cidade.grade,
                    mapaTodo: cidade.mapaTodo,
                  })
                  setMarcada(null)
                }}
              >
                Gerar de novo
              </button>
            )}
            <label className="mapa__marca">
              <input type="checkbox" checked={!!cidade.jogadores} onChange={(e) => mudar({ ...cidade, jogadores: e.target.checked || undefined })} />
              Os jogadores podem ver este mapa
            </label>
            {cidade.jogadores && (
              <label className="mapa__marca">
                <input type="checkbox" checked={!!cidade.mapaTodo} onChange={(e) => mudar({ ...cidade, mapaTodo: e.target.checked || undefined })} />
                Mostrar o mapa todo, com todos os nomes
              </label>
            )}
            <button type="button" className="botao botao--fantasma mapas__apagar" onClick={() => setApagando(true)}>
              <Icone nome="lixo" />
              Apagar mapa
            </button>
          </div>
        </div>
      </div>
      <Dialogo
        aberto={apagando}
        titulo={`Apagar ${nome}?`}
        aoFechar={() => setApagando(false)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setApagando(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--primario"
              onClick={() =>
                void apagarMapa(salva.id).then(
                  () => {
                    gravado.current = atual.current
                    location.hash = caminho.campanha(c.id, 'mapas')
                  },
                  (e) => setErro(e.message),
                )
              }
            >
              Apagar
            </button>
          </>
        }
      >
        <p>O desenho não volta.</p>
      </Dialogo>
    </section>
  )
}
