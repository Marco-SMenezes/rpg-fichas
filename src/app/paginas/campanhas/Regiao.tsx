/** Editor do mapa de região (só o mestre): pinta o terreno, traça rios e estradas e põe lugares ligados. */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, useMemo } from 'react'
import { CELULA, ESCALA_DO_RASCUNHO, caminhoNaTela, desenharRegiao, lugarNaTela, visaoDe, PORTE } from '../../../mapas/desenhoRegiao'
import { LADOS, desenharPovoado } from '../../../mapas/casas'
import { useTraco } from './usarTraco'
import { FantasmaNoMapa } from './FantasmaNoMapa'
import { aMao, ligar, naEstrada, type Tracado } from '../../../mapas/ligar'
import {
  colunasDe,
  ESTILOS_DE_REGIAO,
  linhasDe,
  redimensionarRegiao,
  tamanhoDaRegiao,
  ehPorCima,
  TIPOS_DE_LUGAR,
  apagarCaminho,
  encaixarLugar,
  riscar,
  lugarEm,
  numerados,
  pintar,
  porPorCima,
  porLugar,
  tracar,
  type Lugar,
  type PorCima,
  type Ponto,
  type Regiao,
  type Terreno,
  type TipoDeLugar,
} from '../../../mapas/regiao'
import { listarAnotacoes } from '../../../nuvem/anotacoes'
import type { MinhaCampanha } from '../../../nuvem/campanhas'
import { apagarMapa, criarCidade, publicarRegiao, salvarMapa, type CidadeSalva, type MapaSalvo, type RegiaoSalva } from '../../../nuvem/mapas'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { caminho } from '../../rotas'
import { BarraDaRegiao, MenuDaRegiao, PINCEIS } from './MenuDaRegiao'
import { NovaCidade } from './NovaCidade'
import { daRegiao, naCidade } from '../../../mapas/ligacao'
import { TamanhoDoMapa } from './TamanhoDoMapa'
import { RosaDosVentos } from './RosaDosVentos'
import { ListaDeNumeros } from './ListaDeNumeros'
import { useCarga } from './usarCarga'
import { useZoomDaFolha } from './usarZoomDaFolha'
import { useTelaLarga } from '../../useTelaLarga'
import { BotoesDoMapa, TopoDoMapa } from './TelaDoMapa'

const FERRAMENTAS = [
  { id: 'mover', nome: 'Mover' },
  { id: 'terreno', nome: 'Terreno' },
  { id: 'rios', nome: 'Rio' },
  { id: 'estradas', nome: 'Estrada' },
  { id: 'lugar', nome: 'Lugar' },
  { id: 'apagar', nome: 'Apagar' },
] as const
type Ferramenta = (typeof FERRAMENTAS)[number]['id']

/** O lugar na janela; `antigo` é o que está sendo mudado. */
type Edicao = { antigo: Lugar | null; lugar: Lugar }

export function EditorDeRegiao({ c, salva, mapas, cidades }: { c: MinhaCampanha; salva: RegiaoSalva; mapas: MapaSalvo[]; cidades: CidadeSalva[] }) {
  const larga = useTelaLarga()
  const [gaveta, setGaveta] = useState(false)
  const [ajustes, setAjustes] = useState(false)
  const [regiao, setRegiao] = useState(salva.dados)
  const [nome, setNome] = useState(salva.nome)
  const [ferramenta, setFerramenta] = useState<Ferramenta>(salva.dados.lugares.length ? 'mover' : 'terreno')
  const [terreno, setTerreno] = useState<Terreno | PorCima>('a')
  const [raio, setRaio] = useState(2.2)
  const [tipo, setTipo] = useState<TipoDeLugar>('vila')
  const risco = useTraco<Ponto>()
  const { traco } = risco
  const [passado, setPassado] = useState<Regiao[]>([])
  const [marcado, setMarcado] = useState<Lugar | null>(null)
  const [tracado, setTracado] = useState<Tracado>('terreno')
  // O primeiro lugar tocado com a Estrada: o segundo toque em outro liga os dois.
  const [origem, setOrigem] = useState<Lugar | null>(null)
  // Onde o lugar entraria, para a prévia.
  const [sobre, setSobre] = useState<Ponto | null>(null)
  const [edicao, setEdicao] = useState<Edicao | null>(null)
  const [zoom, setZoom] = useState(1)
  const LARGURA = colunasDe(regiao) * CELULA
  const ALTURA = linhasDe(regiao) * CELULA
  // Mapa maior aproxima mais, para o detalhe chegar ao mesmo tamanho.
  const zoomMaximo = 3 * Math.max(1, colunasDe(regiao) / 40, linhasDe(regiao) / 52)
  // Aproximado, o modo "Ao aproximar" escreve todos os nomes.
  const perto = regiao.nomes === 'zoom' && zoom >= 1.5
  const [estado, setEstado] = useState<'' | 'Salvando…' | 'Salvo' | 'Não salvou'>('')
  const [erro, setErro] = useState('')
  const [apagando, setApagando] = useState(false)
  const [pronto, setPronto] = useState(false)
  const notas = useCarga(() => listarAnotacoes(c.id), [c.id])
  const tela = useRef<HTMLCanvasElement>(null)
  const quadro = useRef<HTMLDivElement>(null)
  const folha = useRef<HTMLDivElement>(null)
  // O lugar que o dedo está levando, e se já saiu do lugar.
  const levando = useRef<{ lugar: Lugar; antes: Regiao; andou: boolean } | null>(null)
  const { mouse, pincou, toque, aproximar } = useZoomDaFolha(
    quadro,
    folha,
    zoom,
    setZoom,
    ferramenta === 'mover',
    () => {
      cancelou()
      levando.current = null
    },
    undefined,
    zoomMaximo,
  )

  useEffect(() => {
    let vivo = true
    // Os nomes do mapa usam a letra do site: espera ela chegar antes de desenhar.
    void Promise.all([document.fonts.load('700 30px Alegreya'), document.fonts.load('italic 400 30px Alegreya')]).then(() => vivo && setPronto(true))
    return () => {
      vivo = false
    }
  }, [])
  const miniaturas = useMemo(() => Object.fromEntries(cidades.map((m) => [m.id, m.dados])), [cidades])
  useEffect(() => {
    if (!pronto) return
    const q = requestAnimationFrame(() => {
      desenharRegiao(tela.current!, regiao, origem ?? marcado, levando.current?.andou ? ESCALA_DO_RASCUNHO : undefined, true, perto, miniaturas)
      risco.desenhado()
    })
    return () => cancelAnimationFrame(q)
  }, [regiao, pronto, marcado, origem, perto, miniaturas])

  const mudar = (nova: Regiao) => {
    if (nova === regiao) return false
    setPassado((p) => [...p, regiao].slice(-30))
    setRegiao(nova)
    return true
  }

  // Salva sozinho um instante depois da última mudança, e na hora ao sair da tela.
  const atual = useRef({ nome: salva.nome, regiao: salva.dados })
  const gravado = useRef(atual.current)
  atual.current = { nome, regiao }
  const fila = useRef(Promise.resolve())
  /** O que mudou de rio, estrada ou mar em volta de um lugar vai para o mapa da cidade dele. */
  const ligadas = useRef(cidades)
  const levarAsCidades = async (antes: Regiao, depois: Regiao) => {
    for (const lugar of depois.lugares) {
      const cidade = lugar.cidadeId && ligadas.current.find((m) => m.id === lugar.cidadeId)
      const velho = antes.lugares.find((l) => l.cidadeId === lugar.cidadeId)
      if (!cidade || !velho) continue
      const nova = naCidade(cidade.dados, daRegiao(antes, velho, cidade.dados), daRegiao(depois, lugar, cidade.dados))
      if (nova === cidade.dados) continue
      await salvarMapa(cidade.id, cidade.nome, nova)
      if (nova.jogadores) await publicarRegiao(c.id, cidade.id, cidade.nome, nova, Object.fromEntries(mapas.map((m) => [m.id, m.dados])))
      ligadas.current = ligadas.current.map((m) => (m === cidade ? { ...m, dados: nova } : m))
    }
  }
  const gravar = useRef(() => {
    fila.current = fila.current.then(async () => {
      const v = atual.current
      if (v.nome === gravado.current.nome && v.regiao === gravado.current.regiao) return
      setEstado('Salvando…')
      try {
        await salvarMapa(salva.id, v.nome, v.regiao)
        // Os jogadores recebem a mudança, ou perdem o mapa se o mestre desmarcou.
        if (v.regiao.jogadores || gravado.current.regiao.jogadores) await publicarRegiao(c.id, salva.id, v.nome, v.regiao)
        await levarAsCidades(gravado.current.regiao, v.regiao)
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
  }, [nome, regiao, gravar])
  useEffect(() => () => void gravar(), [gravar])

  const ponto = (e: PointerEvent): Ponto => {
    const q = tela.current!.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(colunasDe(regiao), ((e.clientX - q.left) / q.width) * colunasDe(regiao))),
      y: Math.max(0, Math.min(linhasDe(regiao), ((e.clientY - q.top) / q.height) * linhasDe(regiao))),
    }
  }
  const usar = (f: Ferramenta) => {
    setFerramenta(f)
    setAjustes(false)
    setMarcado(null)
    setOrigem(null)
  }
  const quadricular = () => mudar({ ...regiao, grade: !regiao.grade || undefined })
  // Apagar também risca: o traço na cor mostra o que vai sair.
  const tracando = ferramenta === 'terreno' || ferramenta === 'rios' || ferramenta === 'estradas' || ferramenta === 'apagar'
  const comPincel = ferramenta === 'terreno' || ferramenta === 'apagar'

  const baixou = (e: PointerEvent) => {
    if (e.isPrimary) pincou.current = false
    setGaveta(false)
    if (!e.isPrimary || e.button !== 0 || ferramenta === 'mover') return
    const p = ponto(e)
    setSobre(p)
    e.currentTarget.setPointerCapture(e.pointerId)
    if (tracando) risco.comecar(p)
    else if (ferramenta === 'lugar') {
      const lugar = lugarEm(regiao, p)
      levando.current = lugar && { lugar, antes: regiao, andou: false }
    }
  }
  const andou = (e: PointerEvent) => {
    if (e.isPrimary && (e.pointerType !== 'touch' || e.currentTarget.hasPointerCapture(e.pointerId))) setSobre(ponto(e))
    if (!e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const p = ponto(e)
    if (tracando) return risco.seguir(p)
    const l = levando.current
    if (!l || (!l.andou && Math.hypot(p.x - l.lugar.x, p.y - l.lugar.y) < 1)) return
    const novo = { ...l.lugar, ...encaixarLugar(regiao, p, l.lugar.tipo) }
    // No quadriculado, um lugar não entra no quadrado de outro.
    if (regiao.grade && regiao.lugares.some((x) => x !== l.lugar && x.x === novo.x && x.y === novo.y)) return
    // Guardado antes: o React pode rodar a troca só depois, quando `l.lugar` já é o novo.
    const antigo = l.lugar
    setRegiao((r) => ({ ...r, lugares: r.lugares.map((x) => (x === antigo ? novo : x)) }))
    l.lugar = novo
    l.andou = true
  }
  const soltou = (e: PointerEvent) => {
    if (e.pointerType === 'touch') setSobre(null)
    // Arrastar o mapa não escolhe lugar, e o botão do meio só arrasta.
    if (!e.isPrimary) return
    if (e.button !== 0 || mouse.arrastou() || pincou.current) return risco.limpar()
    risco.soltar()
    const p = ponto(e)
    if (ferramenta === 'mover') {
      // Dois toques seguidos aproximam, e mais dois voltam.
      const a = toque.current
      if (a && e.timeStamp - a.t < 300 && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 48) {
        toque.current = null
        aproximar(zoom > 1 ? 1 / zoom : 2.5, e.clientX, e.clientY, e.pointerType === 'touch')
      } else toque.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }
      return setMarcado(lugarEm(regiao, p))
    }
    if (tracando) {
      if (!traco.length) return
      // Um toque num lugar com a Estrada escolhe as pontas; riscar continua desenhando à mão.
      if (ferramenta === 'estradas' && tracado !== 'livre') {
        const gesto = [...traco, p]
        const parado = gesto.every((q) => Math.hypot(q.x - gesto[0]!.x, q.y - gesto[0]!.y) < 1)
        const lugar = parado ? lugarEm(regiao, p) : null
        if (lugar && lugar.tipo !== 'nome' && lugar.tipo !== 'navio') {
          risco.limpar()
          if (!origem || !regiao.lugares.includes(origem)) return setOrigem(lugar)
          if (lugar !== origem)
            mudar(tracar(regiao, 'estradas', ligar(regiao, lugarNaTela(regiao, origem), lugarNaTela(regiao, lugar), tracado), 0.1))
          return setOrigem(null)
        }
        // O segundo toque numa estrada liga o lugar escolhido a ela.
        const ponta = parado && origem && regiao.lugares.includes(origem) ? naEstrada(regiao, p) : null
        if (ponta) {
          risco.limpar()
          mudar(tracar(regiao, 'estradas', ligar(regiao, lugarNaTela(regiao, origem!), ponta, tracado), 0.1))
          return setOrigem(null)
        }
        setOrigem(null)
      }
      const caminhoDoDedo = [...traco, p]
      // A estrada riscada perto de um lugar chega até ele.
      const povoados = () => regiao.lugares.filter((l) => l.tipo !== 'nome' && l.tipo !== 'navio').map((l) => lugarNaTela(regiao, l))
      const mudou = mudar(
        ferramenta === 'apagar'
          ? apagarCaminho(
              regiao,
              caminhoDoDedo,
              raio,
              (q) => caminhoNaTela(regiao, q),
              (l) => lugarNaTela(regiao, l),
            )
          : ferramenta === 'rios'
            ? riscar(regiao, 'rios', caminhoDoDedo)
            : ferramenta === 'estradas'
              ? riscar(regiao, 'estradas', aMao(caminhoDoDedo, povoados(), regiao), povoados())
              : ehPorCima(terreno)
                ? porPorCima(regiao, caminhoDoDedo, terreno, raio)
                : pintar(regiao, caminhoDoDedo, terreno, raio),
      )
      if (ferramenta === 'apagar') setMarcado(null)
      // O risco do dedo fica na tela até o mapa novo ser desenhado.
      if (!mudou) risco.limpar()
    } else {
      const l = levando.current
      levando.current = null
      if (l?.andou) {
        setPassado((h) => [...h, l.antes].slice(-30))
        setMarcado(l.lugar)
      } else if (l) setEdicao({ antigo: l.lugar, lugar: l.lugar })
      else setEdicao({ antigo: null, lugar: { ...p, tipo, nome: '' } })
    }
  }
  const cancelou = () => {
    risco.limpar()
    if (levando.current) setRegiao(levando.current.antes)
    levando.current = null
  }

  const guardarLugar = () => {
    const { antigo, lugar } = edicao!
    const limpo = { ...lugar, nome: lugar.nome.trim() }
    if (antigo) mudar({ ...regiao, lugares: regiao.lugares.map((l) => (l === antigo ? limpo : l)) })
    else mudar(porLugar(regiao, { ...limpo, ...encaixarLugar(regiao, limpo, limpo.tipo) }))
    setTipo(limpo.tipo)
    setMarcado(null)
    setEdicao(null)
  }
  const campo = (mudanca: Partial<Lugar>) => setEdicao((e) => e && { ...e, lugar: { ...e.lugar, ...mudanca } })
  const escolhido = marcado && regiao.lugares.includes(marcado) ? marcado : null
  const [criandoCidade, setCriandoCidade] = useState<Lugar | null>(null)
  const dela = escolhido?.cidadeId && cidades.find((m) => m.id === escolhido.cidadeId)
  const povoado = escolhido && (escolhido.tipo === 'cidade' || escolhido.tipo === 'vila' || escolhido.tipo === 'aldeia')

  // A cidade nasce ligada ao lugar, e o mapa de região é guardado antes de sair dele.
  const criarDoLugar = async (lugar: Lugar, dados: Parameters<typeof criarCidade>[2]) => {
    try {
      const nova = await criarCidade(c.id, lugar.nome || `Cidade ${cidades.length + 1}`, dados)
      const ligada = { ...regiao, lugares: regiao.lugares.map((l) => (l === lugar ? { ...l, cidadeId: nova.id } : l)) }
      atual.current = { nome, regiao: ligada }
      setRegiao(ligada)
      await gravar()
      location.hash = caminho.campanha(c.id, 'mapas', nova.id)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível criar a cidade.')
    }
  }
  const nota = escolhido?.anotacaoId && notas.dados?.find((n) => n.id === escolhido.anotacaoId)
  const batalha = escolhido?.mapaId && mapas.find((m) => m.id === escolhido.mapaId)

  const menu = {
    ferramentas: FERRAMENTAS,
    ferramenta,
    terreno,
    tipo,
    estilo: regiao.estilo,
    visao: visaoDe(regiao),
    tracado,
    aoEscolherTracado: (t: Tracado) => {
      setTracado(t)
      setOrigem(null)
    },
    aoEscolher: usar,
    aoEscolherTerreno: setTerreno,
    aoEscolherTipo: setTipo,
    grade: !!regiao.grade,
    aoQuadricular: quadricular,
  }

  const segmentos = <T extends string | number>(
    rotulo: string,
    opcoes: readonly { valor: T; nome: string }[],
    atual: T,
    escolher: (v: T) => void,
  ) => (
    <div className="segmentos regiao__opcoes" role="group" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button key={o.valor} type="button" aria-pressed={atual === o.valor} onClick={() => escolher(o.valor)}>
          {o.nome}
        </button>
      ))}
    </div>
  )

  // Nos Ajustes, cada grupo de botões leva o nome por cima: só as opções não dizem o que mudam.
  const ajuste = <T extends string>(
    titulo: string,
    opcoes: readonly { valor: T; nome: string }[],
    atual: T,
    escolher: (v: T) => void,
    rotulo = titulo,
  ) => (
    <div className="editor-mapa__grupo">
      <span aria-hidden="true">{titulo}</span>
      {segmentos(rotulo, opcoes, atual, escolher)}
    </div>
  )

  const ficha = escolhido && (
    <div className="regiao__ficha" role="region" aria-label={escolhido.nome || 'Lugar sem nome'}>
      <div className="regiao__titulo">
        <h3>{escolhido.nome || 'Lugar sem nome'}</h3>
        <button type="button" className="botao botao--fantasma botao--icone" aria-label="Fechar o lugar" onClick={() => setMarcado(null)}>
          <Icone nome="fechar" />
        </button>
      </div>
      {escolhido.descricao && <p>{escolhido.descricao}</p>}
      <div className="mapa__linha">
        {nota && (
          <a className="botao" href={caminho.campanha(c.id, 'anotacoes', nota.id)}>
            Abrir anotação
          </a>
        )}
        {batalha && (
          <a className="botao botao--primario" href={caminho.campanha(c.id, 'mapas', batalha.id)}>
            Abrir o mapa
          </a>
        )}
        {dela ? (
          <a className="botao botao--primario" href={caminho.campanha(c.id, 'mapas', dela.id)}>
            Abrir a cidade
          </a>
        ) : (
          povoado && (
            <button type="button" className="botao" onClick={() => setCriandoCidade(escolhido)}>
              Criar a cidade
            </button>
          )
        )}
        <button type="button" className="botao" onClick={() => setEdicao({ antigo: escolhido, lugar: escolhido })}>
          Editar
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
        aoAjustar={() => {
          setAjustes((v) => !v)
          setGaveta(false)
        }}
      >
        <BotoesDoMapa
          podeDesfazer={!!passado.length}
          aoDesfazer={() => {
            setRegiao(passado[passado.length - 1]!)
            setPassado((p) => p.slice(0, -1))
            setMarcado(null)
            setOrigem(null)
          }}
          podeDiminuir={zoom > 1}
          aoDiminuir={() => setZoom((z) => Math.max(1, z - 0.5))}
          podeAumentar={zoom < zoomMaximo}
          aoAumentar={() => setZoom((z) => Math.min(zoomMaximo, z + 0.5))}
        />
      </TopoDoMapa>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      <div className="editor-mapa__corpo">
        <div className="editor-mapa__area">
          <div className="regiao__janela">
            <div className={`regiao__quadro${ferramenta === 'mover' ? ' regiao__quadro--mao' : ''}`} ref={quadro}>
              <div className="regiao__folha" ref={folha} style={{ '--proporcao': LARGURA / ALTURA, '--zoom': zoom } as CSSProperties}>
                <canvas
                  ref={tela}
                  className={`regiao__tela${ferramenta === 'mover' ? '' : ' regiao__tela--desenhando'}`}
                  width={LARGURA}
                  height={ALTURA}
                  role="img"
                  aria-label={`Mapa ${nome}`}
                  onPointerDown={baixou}
                  onPointerMove={andou}
                  onPointerUp={soltou}
                  onPointerCancel={cancelou}
                  onLostPointerCapture={risco.perdeu}
                  onPointerLeave={() => setSobre(null)}
                />
                {ferramenta === 'lugar' && tipo !== 'nome' && sobre && !levando.current && !lugarEm(regiao, sobre) && (
                  <FantasmaNoMapa
                    x={encaixarLugar(regiao, sobre, tipo).x * CELULA}
                    y={encaixarLugar(regiao, sobre, tipo).y * CELULA}
                    lado={Math.round(LADOS[tipo] * PORTE * 1.3)}
                    largura={LARGURA}
                    altura={ALTURA}
                    desenhar={(g) => {
                      g.scale(PORTE, PORTE)
                      desenharPovoado(g, tipo, visaoDe(regiao), 0, -6, 4242, 2)
                    }}
                  />
                )}
                {traco.length > 0 && (
                  <svg className="regiao__risco" viewBox={`0 0 ${LARGURA} ${ALTURA}`} aria-hidden="true">
                    <polyline
                      points={[...traco, traco[traco.length - 1]!].map((p) => `${p.x * CELULA},${p.y * CELULA}`).join(' ')}
                      style={{ strokeWidth: comPincel ? raio * 2 * CELULA : 9 }}
                    />
                  </svg>
                )}
              </div>
            </div>
            <RosaDosVentos estilo={regiao.estilo} pronto={pronto} />
          </div>
          <ListaDeNumeros lugares={regiao.nomes === 'numeros' ? numerados(regiao) : []} marcado={marcado} aoTocar={setMarcado} />
          {larga && <MenuDaRegiao {...menu} />}
        </div>
        <div className="mapa__controles">
          {ficha}
          {larga && comPincel && (
            <div className="editor-mapa__campo">
              <span aria-hidden="true">Traço</span>
              {segmentos(
                'Pincel',
                PINCEIS.map((p) => ({ valor: p.raio, nome: p.nome })),
                raio,
                setRaio,
              )}
            </div>
          )}
          <div className="editor-mapa__ajustes">
            {ajuste(
              'Estilo',
              ESTILOS_DE_REGIAO.map((e) => ({ valor: e.tipo, nome: e.nome })),
              regiao.estilo,
              (estilo) => mudar(estilo === regiao.estilo ? regiao : { ...regiao, estilo }),
              'Estilo do mapa',
            )}
            {ajuste(
              'Vista',
              [
                { valor: 'pintado', nome: 'Com fachada' },
                { valor: 'cima', nome: 'De cima' },
              ],
              regiao.casas ?? 'pintado',
              (v) => mudar(v === (regiao.casas ?? 'pintado') ? regiao : { ...regiao, casas: v === 'cima' ? 'cima' : undefined }),
            )}
            {regiao.estilo === 'pintado' &&
              ajuste(
                'Montanhas',
                [
                  { valor: 'relevo', nome: 'Em relevo' },
                  { valor: 'desenhadas', nome: 'Desenhadas' },
                ],
                regiao.montanhas ?? 'relevo',
                (v) => mudar(v === (regiao.montanhas ?? 'relevo') ? regiao : { ...regiao, montanhas: v === 'desenhadas' ? 'desenhadas' : undefined }),
              )}
            {ajuste(
              'Nomes',
              [
                { valor: 'arrumados', nome: 'Arrumados' },
                { valor: 'numeros', nome: 'Números' },
                { valor: 'zoom', nome: 'Ao aproximar' },
              ],
              regiao.nomes ?? 'arrumados',
              (v) =>
                mudar(v === (regiao.nomes ?? 'arrumados') ? regiao : { ...regiao, nomes: v === 'arrumados' ? undefined : (v as 'numeros' | 'zoom') }),
            )}
            <TamanhoDoMapa
              tamanho={tamanhoDaRegiao(regiao)}
              redimensionar={(para, x, y) => {
                const r = redimensionarRegiao(regiao, para, x, y)
                return { novo: r.regiao, perdeu: r.perdeu }
              }}
              aoMudar={(nova) => {
                mudar(nova)
                setMarcado(null)
                setOrigem(null)
              }}
            />
            <label className="mapa__marca">
              <input type="checkbox" checked={!!regiao.jogadores} onChange={(e) => mudar({ ...regiao, jogadores: e.target.checked || undefined })} />
              Os jogadores podem ver este mapa
            </label>
            {regiao.jogadores && (
              <label className="mapa__marca">
                <input type="checkbox" checked={!!regiao.mapaTodo} onChange={(e) => mudar({ ...regiao, mapaTodo: e.target.checked || undefined })} />
                Mostrar o mapa todo
              </label>
            )}
            <button type="button" className="botao botao--fantasma mapas__apagar" onClick={() => setApagando(true)}>
              <Icone nome="lixo" />
              Apagar mapa
            </button>
          </div>
        </div>
      </div>
      {!larga && (
        <BarraDaRegiao
          {...menu}
          aberta={gaveta}
          aoAbrir={(aberta) => {
            setGaveta(aberta)
            if (aberta) setAjustes(false)
          }}
          raio={raio}
          aoEscolherRaio={setRaio}
        />
      )}
      <Dialogo
        aberto={!!edicao}
        titulo={edicao?.antigo ? 'Editar lugar' : 'Novo lugar'}
        aoFechar={() => setEdicao(null)}
        rodape={
          <>
            {edicao?.antigo && (
              <button
                type="button"
                className="botao botao--fantasma"
                onClick={() => {
                  mudar({ ...regiao, lugares: regiao.lugares.filter((l) => l !== edicao.antigo) })
                  setMarcado(null)
                  setEdicao(null)
                }}
              >
                Tirar do mapa
              </button>
            )}
            <button
              type="button"
              className="botao botao--primario"
              disabled={edicao?.lugar.tipo === 'nome' && !edicao.lugar.nome.trim()}
              onClick={guardarLugar}
            >
              Guardar
            </button>
          </>
        }
      >
        {edicao && (
          <div className="regiao__campos">
            <label>
              Nome do lugar
              <input value={edicao.lugar.nome} maxLength={40} onChange={(e) => campo({ nome: e.target.value })} />
            </label>
            <label className="mapa__marca">
              <input type="checkbox" checked={!edicao.lugar.semNome} onChange={(e) => campo({ semNome: !e.target.checked || undefined })} />
              Mostrar o nome no mapa
            </label>
            <label>
              Tipo
              <select value={edicao.lugar.tipo} onChange={(e) => campo({ tipo: e.target.value as TipoDeLugar })}>
                {TIPOS_DE_LUGAR.map((t) => (
                  <option key={t.tipo} value={t.tipo}>
                    {t.nome}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Descrição
              <textarea
                rows={3}
                maxLength={300}
                value={edicao.lugar.descricao ?? ''}
                onChange={(e) => campo({ descricao: e.target.value || undefined })}
              />
            </label>
            <label className="mapa__marca">
              <input type="checkbox" checked={!!edicao.lugar.revelado} onChange={(e) => campo({ revelado: e.target.checked || undefined })} />
              Revelado para os jogadores
            </label>
            <label>
              Anotação ligada
              <select value={edicao.lugar.anotacaoId ?? ''} onChange={(e) => campo({ anotacaoId: e.target.value || undefined })}>
                <option value="">Nenhuma</option>
                {notas.dados?.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.titulo || 'Sem título'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Mapa de batalha ligado
              <select value={edicao.lugar.mapaId ?? ''} onChange={(e) => campo({ mapaId: e.target.value || undefined })}>
                <option value="">Nenhum</option>
                {mapas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </Dialogo>
      {criandoCidade && (
        <NovaCidade
          aberto
          tamanhoInicial={criandoCidade.tipo === 'cidade' ? 'cidade' : criandoCidade.tipo === 'aldeia' ? 'aldeia' : 'vila'}
          visaoInicial={regiao.estilo === 'pergaminho' ? 'mao' : 'pintado'}
          deCimaInicial={regiao.casas === 'cima'}
          da={daRegiao(regiao, criandoCidade)}
          aoFechar={() => setCriandoCidade(null)}
          aoCriar={(d) => {
            setCriandoCidade(null)
            void criarDoLugar(criandoCidade, d)
          }}
        />
      )}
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
