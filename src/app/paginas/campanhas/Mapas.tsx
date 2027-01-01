/** Aba Mapas (só o mestre): os mapas salvos da campanha e o editor em grade. */
import { useEffect, useRef, useState } from 'react'
import {
  dentro,
  alternarCanto,
  apagarArea,
  apagarEm,
  type TipoDeParede,
  usarParede,
  vestir,
  cantoPossivel,
  bordaPerto,
  mapaVazio,
  MAX_LADO,
  MIN_LADO,
  pintarArea,
  porObjeto,
  miudo,
  lugarDoMiudo,
  tirarObjeto,
  redimensionar,
  perdeDesenho,
  revelarNoTamanhoNovo,
  type Mapa,
  type TipoDeObjeto,
  type Material,
  usarAbertura,
  type Abertura,
  previaDoToque,
  girarObjeto,
  moverAbertura,
  moverObjeto,
  paredePerto,
  pecaEm,
  CORES,
  corDaPeca,
  hexDaCor,
  limparPinturas,
  naBorda,
  pintarPeca,
  type Cor,
  type Peca,
  type TipoDePorta,
  type TipoDeJanela,
} from '../../../mapas/mapa'
import type { MinhaCampanha } from '../../../nuvem/campanhas'
import { carregarCombate, novoCombate } from '../../../nuvem/combate'
import {
  tirarFicha,
  moverFicha,
  apagarMapa,
  carregarMesa,
  criarMapa,
  listarMapas,
  listarRegioes,
  listarCidades,
  criarCidade,
  criarRegiao,
  porNaMesa,
  salvarMapa,
  tirarDaMesa,
  type MapaSalvo,
  publicarRegiao,
  type CidadeSalva,
} from '../../../nuvem/mapas'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { caminho } from '../../rotas'
import { regiaoVazia } from '../../../mapas/regiao'
import { EditorDeRegiao } from './Regiao'
import { EditorDeCidade } from './Cidade'
import { NovaCidade } from './NovaCidade'
import { SeletorDeCor } from './SeletorDeCor'
import { SeletorDeDefinicao } from './SeletorDeDefinicao'
import { DesenhoDoMapa, type Ponto } from './DesenhoDoMapa'
import { MenuDoMapa, type Ferramenta } from './MenuDoMapa'
import { useCarga } from './usarCarga'
import { gravacao } from './gravacao'
import { BotoesDoMapa, TopoDoMapa } from './TelaDoMapa'
import '../../estilos/mapas.css'

export function Mapas({ c, abrir }: { c: MinhaCampanha; abrir: string | null }) {
  const { dados, erro, recarregar } = useCarga(async () => {
    // Saindo de um editor, o que ele acabou de gravar já tem de vir.
    await gravacao.ultima
    const listas = await Promise.all([listarMapas(c.id), listarRegioes(c.id), listarCidades(c.id)])
    return { de: abrir, listas }
  }, [c.id, abrir])
  // O que foi lido para outro endereço está velho: um editor não pode abrir com ele.
  const [mapas, regioes, cidades] = dados?.de === abrir ? dados.listas : []
  const [criandoCidade, setCriandoCidade] = useState(false)
  const [excluindo, setExcluindo] = useState<{ id: string; nome: string } | null>(null)
  const [falha, setFalha] = useState('')
  const aberto = mapas?.find((m) => m.id === abrir)
  const regiao = regioes?.find((m) => m.id === abrir)
  const cidade = cidades?.find((m) => m.id === abrir)

  const interiores = Object.fromEntries((mapas ?? []).map((m) => [m.id, m.dados]))
  // Os interiores de casa não entram na lista: chega-se a eles pela casa, no mapa da cidade.
  const deCasa = new Set((cidades ?? []).flatMap((m) => m.dados.pecas.flatMap((p) => (p.interior ? [p.interior] : []))))

  if (aberto) {
    const dona = cidades?.find((m) => m.dados.pecas.some((p) => p.interior === aberto.id))
    return <Editor key={aberto.id} c={c} salvo={aberto} dona={dona} interiores={interiores} />
  }
  if (regiao) return <EditorDeRegiao key={regiao.id} c={c} salva={regiao} mapas={mapas!} cidades={cidades!} />
  if (cidade) return <EditorDeCidade key={cidade.id} c={c} salva={cidade} mapas={interiores} regioes={regioes!} />

  const novo = async (criar: () => Promise<{ id: string }>) => {
    try {
      const m = await criar()
      await recarregar()
      location.hash = caminho.campanha(c.id, 'mapas', m.id)
    } catch (e) {
      setFalha(e instanceof Error ? e.message : 'Não foi possível criar o mapa.')
    }
  }
  const soltos = (mapas ?? []).filter((m) => !deCasa.has(m.id))
  const total = soltos.length + (regioes?.length ?? 0) + (cidades?.length ?? 0)
  const lista = [
    ...(regioes ?? []).map((m) => ({ id: m.id, nome: m.nome, sobre: 'Região' })),
    ...(cidades ?? []).map((m) => ({ id: m.id, nome: m.nome, sobre: 'Cidade' })),
    ...soltos.map((m) => ({ id: m.id, nome: m.nome, sobre: `${m.dados.largura} × ${m.dados.altura}` })),
  ]

  return (
    <section className={`bloco mapas${dados && !total ? ' mapas--vazio' : ''}`} aria-labelledby="t-mapas">
      <h2 id="t-mapas">Mapas</h2>
      {(erro || falha) && (
        <p className="aviso" role="alert">
          {erro || falha}
        </p>
      )}
      <div className="mapa__linha">
        <button
          type="button"
          className="botao botao--primario"
          disabled={!mapas}
          onClick={() => void novo(() => criarMapa(c.id, `Mapa ${(mapas?.length ?? 0) + 1}`, mapaVazio(20, 20)))}
        >
          <Icone nome="mais" />
          Novo mapa
        </button>
        <button
          type="button"
          className="botao"
          disabled={!mapas}
          onClick={() => void novo(() => criarRegiao(c.id, `Região ${(regioes?.length ?? 0) + 1}`, regiaoVazia()))}
        >
          <Icone nome="mais" />
          Nova região
        </button>
        <button type="button" className="botao" disabled={!mapas} onClick={() => setCriandoCidade(true)}>
          <Icone nome="mais" />
          Nova cidade
        </button>
      </div>
      {!mapas ? (
        !erro && <p className="suave">Carregando os mapas…</p>
      ) : !total ? (
        <p className="suave">Nenhum mapa salvo.</p>
      ) : (
        <ul className="mapas__lista">
          {lista.map((m) => (
            <li key={m.id}>
              <a className="mapas__item" href={caminho.campanha(c.id, 'mapas', m.id)}>
                <strong>{m.nome}</strong>
                <span className="suave numeros">{m.sobre}</span>
              </a>
              <button type="button" className="botao botao--fantasma" aria-label={`Excluir ${m.nome}`} title="Excluir" onClick={() => setExcluindo(m)}>
                <Icone nome="lixo" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialogo
        aberto={!!excluindo}
        titulo={`Apagar ${excluindo?.nome ?? ''}?`}
        aoFechar={() => setExcluindo(null)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setExcluindo(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--primario"
              onClick={() => {
                const { id } = excluindo!
                setExcluindo(null)
                void apagarMapa(id).then(recarregar, (e) => setFalha(e.message))
              }}
            >
              Apagar
            </button>
          </>
        }
      >
        <p>O desenho não volta.</p>
      </Dialogo>
      <NovaCidade
        aberto={criandoCidade}
        aoFechar={() => setCriandoCidade(false)}
        aoCriar={(d) => {
          setCriandoCidade(false)
          void novo(() => criarCidade(c.id, `Cidade ${(cidades?.length ?? 0) + 1}`, d))
        }}
      />
    </section>
  )
}

const AREA: Ferramenta[] = ['sala', 'agua', 'apagar']

function Editor({
  c,
  salvo,
  dona,
  interiores,
}: {
  c: MinhaCampanha
  salvo: MapaSalvo
  /** A cidade, quando este mapa é o interior de uma casa dela. */
  dona?: CidadeSalva
  interiores: Record<string, Mapa>
}) {
  const [ajustes, setAjustes] = useState(false)
  const [mapa, setMapa] = useState(salvo.dados)
  const [nome, setNome] = useState(salvo.nome)
  const [ferramenta, setFerramenta] = useState<Ferramenta>('sala')
  const [objeto, setObjeto] = useState<TipoDeObjeto | 'tirar'>('pilar')
  const [piso, setPiso] = useState<Material>('p')
  const [liquido, setLiquido] = useState<Material>('a')
  const [porta, setPorta] = useState<TipoDePorta>('madeira')
  const [janela, setJanela] = useState<TipoDeJanela>('arco')
  // A parede escolhida é a dos próximos muros; os que já existem não mudam.
  const [muro, setMuro] = useState<TipoDeParede>(salvo.dados.muro ?? 'pedra')
  const [arraste, setArraste] = useState<{ a: Ponto; b: Ponto } | null>(null)
  // Quanto o desenho já andou desde que o editor abriu (crescer por cima ou pela esquerda empurra tudo).
  const [origem, setOrigem] = useState({ x: 0, y: 0 })
  const area = useRef<HTMLDivElement>(null)
  const [passado, setPassado] = useState<{ mapa: Mapa; origem: { x: number; y: number } }[]>([])
  const [ladoX, setLadoX] = useState<'esquerda' | 'direita'>('direita')
  const [ladoY, setLadoY] = useState<'cima' | 'baixo'>('baixo')
  const [corte, setCorte] = useState<{ mapa: Mapa; dx: number; dy: number } | null>(null)
  const [zoom, setZoom] = useState(30)
  // Ajustar: a peça marcada e, enquanto o dedo arrasta, o mapa com ela no lugar novo.
  const [marcada, setMarcada] = useState<Peca | null>(null)
  // Numa parede, a cor vai para o trecho tocado ou para todas as paredes.
  const [todas, setTodas] = useState(false)
  // Na barra: os botões, as cores ou as três barras da cor à escolha.
  const [aba, setAba] = useState<'' | 'cores' | 'outra'>('')
  const [pega, setPega] = useState<{ peca: Peca; dx: number; dy: number; mapa: Mapa; agora: Peca } | null>(null)
  const [estado, setEstado] = useState<'' | 'Salvando…' | 'Salvo' | 'Não salvou'>('')
  const [erro, setErro] = useState('')
  const [apagando, setApagando] = useState(false)

  // Mudou o tamanho: o mapa inteiro cabe no quadro. Senão a parte à vista fica igual e parece que nada mudou.
  const medidas = useRef(`${mapa.largura}x${mapa.altura}`)
  useEffect(() => {
    const novas = `${mapa.largura}x${mapa.altura}`
    if (novas === medidas.current) return
    medidas.current = novas
    const quadro = area.current!.querySelector<HTMLElement>('.mapa__quadro')!
    setZoom(Math.min(30, Math.floor(Math.min(quadro.clientWidth / mapa.largura, quadro.clientHeight / mapa.altura))))
    quadro.scrollTo(0, 0)
    quadro.scrollIntoView({ block: 'nearest' })
  }, [mapa.largura, mapa.altura])

  const mudar = (novo: Mapa) => {
    if (novo === mapa) return
    setPassado((p) => [...p, { mapa, origem }].slice(-50))
    // Cor de parede ou porta que saiu não volta quando outra é posta no lugar.
    setMapa(limparPinturas(novo))
  }
  const andar = (novo: Mapa, dx: number, dy: number) => {
    mudar(novo)
    setOrigem((o) => ({ x: o.x + dx, y: o.y + dy }))
  }
  const mudarTamanho = (largura: number, altura: number) => {
    const dx = ladoX === 'esquerda' ? largura - mapa.largura : 0
    const dy = ladoY === 'cima' ? altura - mapa.altura : 0
    const novo = redimensionar(mapa, largura, altura, dx, dy)
    if (perdeDesenho(mapa, novo)) setCorte({ mapa: novo, dx, dy })
    else andar(novo, dx, dy)
  }

  // Salva sozinho um instante depois da última mudança, e na hora ao sair da tela.
  const atual = useRef({ nome: salvo.nome, mapa: salvo.dados, origem })
  const gravado = useRef(atual.current)
  atual.current = { nome, mapa, origem }
  const fila = useRef(Promise.resolve())
  const gravar = useRef(() => {
    fila.current = fila.current.then(async () => {
      const v = atual.current
      if (v.nome === gravado.current.nome && v.mapa === gravado.current.mapa) return
      const dx = v.origem.x - gravado.current.origem.x
      const dy = v.origem.y - gravado.current.origem.y
      setEstado('Salvando…')
      try {
        await salvarMapa(salvo.id, v.nome, v.mapa)
        // Casa sem teto: os jogadores veem o interior no mapa da cidade.
        if (dona?.dados.jogadores && dona.dados.pecas.some((p) => p.interior === salvo.id && p.semTeto))
          await publicarRegiao(c.id, dona.id, dona.nome, dona.dados, { ...interiores, [salvo.id]: v.mapa })
        gravado.current = v
        // Se este mapa está na mesa, a mesa recebe a mudança.
        const combate = (await carregarCombate(c.id)).combate
        const mesa = combate ? await carregarMesa(combate.id) : null
        if (combate && mesa?.naMesa?.mapa_id === salvo.id) {
          const { revelado: r, largura } = mesa.naMesa.vista
          await porNaMesa(combate.id, salvo.id, v.mapa, r && revelarNoTamanhoNovo(r, largura, v.mapa, dx, dy))
          // As fichas andam junto com o desenho; a que ficou fora do mapa sai dele.
          if (dx || dy)
            for (const [id, p] of Object.entries(mesa.posicoes)) {
              const casa = { x: p.x + dx, y: p.y + dy }
              await (dentro(v.mapa, casa) ? moverFicha(id, combate.id, casa) : tirarFicha(id))
            }
        }
        setEstado('Salvo')
        setErro('')
      } catch (e) {
        setEstado('Não salvou')
        setErro(e instanceof Error ? e.message : 'Não foi possível salvar o mapa.')
      }
    })
    gravacao.ultima = fila.current
    return fila.current
  }).current
  useEffect(() => {
    const t = setTimeout(() => void gravar(), 700)
    return () => clearTimeout(t)
  }, [nome, mapa, gravar])
  useEffect(() => () => void gravar(), [gravar])

  // A marca some junto com a peça (apagada, desfeita ou fora do mapa menor).
  const noMapa = marcada && ('objeto' in marcada ? mapa.objetos.includes(marcada.objeto) : naBorda(mapa, marcada.chave) !== null)
  const peca = ferramenta !== 'ajustar' ? null : pega ? pega.agora : noMapa ? marcada : null

  const arrastarPeca = (p: Ponto) =>
    setPega((g) => {
      if (!g) return g
      if ('objeto' in g.peca) {
        // O miúdo e o móvel andam de casa em casa.
        const para = miudo(g.peca.objeto.tipo) ? lugarDoMiudo(mapa, p.fx - g.dx, p.fy - g.dy) : { x: p.x - g.dx, y: p.y - g.dy }
        const novo = moverObjeto(mapa, g.peca.objeto, para)
        // Onde não cabe, ela espera no último lugar em que coube.
        if (novo === mapa) return para.x === g.peca.objeto.x && para.y === g.peca.objeto.y ? { ...g, mapa, agora: g.peca } : g
        const objeto = novo.objetos[mapa.objetos.indexOf(g.peca.objeto)]!
        const antes = (g.agora as { objeto: typeof objeto }).objeto
        return antes.x === objeto.x && antes.y === objeto.y ? g : { ...g, mapa: novo, agora: { objeto } }
      }
      // Parede não se arrasta.
      if (naBorda(mapa, g.peca.chave) === 'muro') return g
      const chave = paredePerto(mapa, p.fx, p.fy, g.peca.chave)
      if (!chave || chave === (g.agora as { chave: string }).chave) return g
      return { ...g, mapa: moverAbertura(mapa, g.peca.chave, chave), agora: { chave } }
    })

  const girar = () => {
    if (!peca || !('objeto' in peca)) return
    const r = girarObjeto(mapa, peca.objeto)
    mudar(r.mapa)
    setMarcada({ objeto: r.objeto })
  }

  const pintar = (cor: Cor | undefined) => {
    if (!peca) return
    const r = pintarPeca(mapa, peca, cor, todas)
    mudar(r.mapa)
    setMarcada(r.peca)
  }

  // O que as ferramentas Porta e Janela põem na parede.
  const abertura: Abertura = ferramenta === 'janela' ? `janela-${janela}` : porta
  const tocar = (p: Ponto) => {
    if (ferramenta === 'ajustar') {
      const tocada = pecaEm(mapa, p)
      setMarcada(tocada)
      const origem = tocada && 'objeto' in tocada ? tocada.objeto : p
      const solto = tocada && 'objeto' in tocada && miudo(tocada.objeto.tipo)
      // No miúdo, a distância do dedo ao centro dele; no resto, em casas inteiras.
      const [dx, dy] = solto ? [p.fx - origem.x - 0.5, p.fy - origem.y - 0.5] : [p.x - origem.x, p.y - origem.y]
      setPega(tocada && { peca: tocada, dx, dy, mapa, agora: tocada })
    } else if (AREA.includes(ferramenta)) setArraste({ a: p, b: p })
    else if (ferramenta === 'objeto') mudar(objeto === 'tirar' ? tirarObjeto(mapa, p) : porObjeto(mapa, p, objeto))
    else if (ferramenta === 'porta' || ferramenta === 'janela') mudar(vestir(mapa, usarAbertura(mapa, bordaPerto(p).chave, abertura), muro))
    else if (ferramenta === 'parede') {
      const { chave, distancia } = bordaPerto(p)
      // Parede tocada no meio de uma casa de canto corta o canto na diagonal.
      if (distancia > 0.3 && cantoPossivel(mapa, p)) mudar(vestir(mapa, alternarCanto(mapa, p), muro))
      else mudar(usarParede(mapa, chave, muro))
    }
  }
  // Peça, porta e janela aparecem transparentes onde vão entrar.
  const mirar =
    ferramenta === 'objeto' && objeto !== 'tirar'
      ? (p: Ponto) => previaDoToque(mapa, p, { objeto })
      : ferramenta === 'porta' || ferramenta === 'janela'
        ? (p: Ponto) => previaDoToque(mapa, p, { abertura })
        : undefined
  const soltar = () => {
    if (pega) {
      setPega(null)
      mudar(pega.mapa)
      setMarcada(pega.agora)
    }
    if (!arraste) return
    const { a, b } = arraste
    setArraste(null)
    if (ferramenta !== 'apagar') mudar(vestir(mapa, pintarArea(mapa, a, b, ferramenta === 'agua' ? liquido : piso), muro))
    // Um toque tira uma coisa por vez; arrastar leva a área inteira.
    else mudar(a.x === b.x && a.y === b.y ? apagarEm(mapa, a) : apagarArea(mapa, a, b))
  }

  async function usarNoCombate() {
    try {
      await gravar()
      let combate = (await carregarCombate(c.id)).combate
      if (!combate) {
        await novoCombate(c.id)
        combate = (await carregarCombate(c.id)).combate
      }
      if (!combate) return
      const naMesa = (await carregarMesa(combate.id)).naMesa
      // Outro mapa estava na mesa: as posições dele não valem neste.
      if (naMesa && naMesa.mapa_id !== salvo.id) await tirarDaMesa(combate.id)
      const r = naMesa?.mapa_id === salvo.id && naMesa.vista.revelado
      await porNaMesa(combate.id, salvo.id, mapa, r ? revelarNoTamanhoNovo(r, naMesa!.vista.largura, mapa) : null)
      location.hash = caminho.campanha(c.id, 'combate')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível levar o mapa ao combate.')
    }
  }

  const medida = (rotulo: string, valor: number, aplicar: (n: number) => void) => (
    <label>
      {rotulo}
      <select value={valor} onChange={(e) => aplicar(Number(e.target.value))}>
        {[...new Set([MIN_LADO, 10, 15, 20, 25, 30, 35, MAX_LADO, valor])]
          .sort((a, b) => a - b)
          .map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
      </select>
    </label>
  )

  /** De que lado o mapa ganha ou perde casas. */
  const lados = <L extends string>(rotulo: string, opcoes: L[], escolhido: L, escolher: (l: L) => void) => (
    <div className="editor-mapa__grupo">
      <span aria-hidden="true">Muda o lado</span>
      <div className="segmentos segmentos--iguais" role="group" aria-label={rotulo}>
        {opcoes.map((l) => (
          <button key={l} type="button" aria-pressed={escolhido === l} onClick={() => escolher(l)}>
            {l[0]!.toUpperCase() + l.slice(1)}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <section data-ajustes={ajustes || undefined} className="bloco mapas editor-mapa" aria-label={`Editor do mapa ${nome}`}>
      <TopoDoMapa
        voltar={dona ? caminho.campanha(c.id, 'mapas', dona.id) : caminho.campanha(c.id, 'mapas')}
        nome={nome}
        aoRenomear={setNome}
        estado={estado}
        ajustes={ajustes}
        aoAjustar={() => setAjustes((v) => !v)}
      >
        <BotoesDoMapa
          podeDesfazer={!!passado.length}
          aoDesfazer={() => {
            setMapa(passado[passado.length - 1]!.mapa)
            setOrigem(passado[passado.length - 1]!.origem)
            setPassado((p) => p.slice(0, -1))
          }}
          podeDiminuir={zoom > 15}
          aoDiminuir={() => setZoom((z) => z - 5)}
          podeAumentar={zoom < 60}
          aoAumentar={() => setZoom((z) => z + 5)}
        />
      </TopoDoMapa>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      <div className="editor-mapa__corpo">
        <div className="mapa__area" ref={area}>
          <DesenhoDoMapa
            mapa={pega?.mapa ?? mapa}
            marcada={peca}
            zoom={zoom}
            rotulo={`Mapa ${nome}`}
            desenhando={ferramenta !== 'mover'}
            previa={arraste}
            bordaDoToque={ferramenta === 'parede' ? (p) => bordaPerto(p).chave : undefined}
            mirar={mirar}
            aoApontar={tocar}
            aoArrastar={(p) => (pega ? arrastarPeca(p) : setArraste((a) => a && { a: a.a, b: p }))}
            aoSoltar={soltar}
            aoCancelar={() => {
              setArraste(null)
              setPega(null)
            }}
          />
          {peca && (
            <div className="mapa__ajuste" role="group" aria-label="Ajustar a peça">
              {!aba && (
                <>
                  {'objeto' in peca && (
                    <button type="button" className="botao mapa__girar" onClick={girar}>
                      Girar
                    </button>
                  )}
                  {'chave' in peca && naBorda(mapa, peca.chave) === 'muro' && (
                    <div className="segmentos" role="group" aria-label="Onde pintar">
                      <button type="button" aria-pressed={!todas} onClick={() => setTodas(false)}>
                        Este trecho
                      </button>
                      <button type="button" aria-pressed={todas} onClick={() => setTodas(true)}>
                        Todas
                      </button>
                    </div>
                  )}
                  {!('objeto' in peca && miudo(peca.objeto.tipo)) && (
                    <button type="button" className="botao mapa__abrir-cores" onClick={() => setAba('cores')}>
                      <span
                        className={`mapa__cor${corDaPeca(mapa, peca) ? '' : ' mapa__cor--original'}`}
                        style={corDaPeca(mapa, peca) ? { background: hexDaCor(corDaPeca(mapa, peca)!) } : undefined}
                      />
                      Cor
                    </button>
                  )}
                </>
              )}
              {aba && (
                <button
                  type="button"
                  className="botao mapa__voltar"
                  aria-label={aba === 'outra' ? 'Voltar às cores' : 'Fechar as cores'}
                  onClick={() => setAba(aba === 'outra' ? 'cores' : '')}
                >
                  <Icone nome="voltar" />
                </button>
              )}
              {aba === 'outra' && (
                <SeletorDeCor key={corDaPeca(mapa, peca) ?? ''} cor={hexDaCor(corDaPeca(mapa, peca) ?? '#2f6f73')} aoEscolher={pintar} />
              )}
              {aba === 'cores' && (
                <div className="mapa__cores" role="group" aria-label="Cor">
                  <button
                    type="button"
                    className="mapa__cor mapa__cor--original"
                    aria-label="Cor original"
                    title="Cor original"
                    aria-pressed={!corDaPeca(mapa, peca)}
                    onClick={() => pintar(undefined)}
                  />
                  {CORES.map((k) => (
                    <button
                      key={k.tipo}
                      type="button"
                      className="mapa__cor"
                      style={{ background: k.hex }}
                      aria-label={k.nome}
                      title={k.nome}
                      aria-pressed={corDaPeca(mapa, peca) === k.tipo}
                      onClick={() => pintar(k.tipo)}
                    />
                  ))}
                  <button
                    type="button"
                    className={`mapa__cor mapa__cor--outra${corDaPeca(mapa, peca)?.startsWith('#') ? ' mapa__cor--marcada' : ''}`}
                    style={corDaPeca(mapa, peca)?.startsWith('#') ? { background: corDaPeca(mapa, peca) } : undefined}
                    aria-label="Outra cor"
                    title="Outra cor"
                    onClick={() => setAba('outra')}
                  >
                    <Icone nome="mais" />
                  </button>
                </div>
              )}
            </div>
          )}
          <MenuDoMapa
            ferramenta={ferramenta}
            objeto={objeto}
            piso={piso}
            liquido={liquido}
            muro={muro}
            porta={porta}
            aoEscolherPorta={setPorta}
            janela={janela}
            aoEscolherJanela={setJanela}
            aoEscolherPiso={setPiso}
            aoEscolherLiquido={setLiquido}
            aoEscolherMuro={setMuro}
            fundo={mapa.fundo ?? 'rocha'}
            estilo={mapa.estilo ?? 'pintado'}
            aoEscolherEstilo={(estilo) => mudar({ ...mapa, estilo: estilo === 'pintado' ? undefined : estilo })}
            aoEscolher={(f) => {
              setFerramenta(f)
              setAjustes(false)
            }}
            aoEscolherObjeto={setObjeto}
            aoEscolherFundo={(fundo) => mudar({ ...mapa, fundo: fundo === 'rocha' ? undefined : fundo })}
          />
        </div>
        <div className="mapa__controles">
          <div className="editor-mapa__ajustes">
            <SeletorDeDefinicao />
            <div className="mapa__medidas">
              <div className="mapa__medida">
                {medida('Largura', mapa.largura, (n) => mudarTamanho(n, mapa.altura))}
                {lados('Lado que muda na horizontal', ['esquerda', 'direita'], ladoX, setLadoX)}
              </div>
              <div className="mapa__medida">
                {medida('Altura', mapa.altura, (n) => mudarTamanho(mapa.largura, n))}
                {lados('Lado que muda na vertical', ['cima', 'baixo'], ladoY, setLadoY)}
              </div>
            </div>
            <button type="button" className="botao botao--primario" onClick={() => void usarNoCombate()}>
              Usar no combate
            </button>
            <button type="button" className="botao botao--fantasma mapas__apagar" onClick={() => setApagando(true)}>
              <Icone nome="lixo" />
              Apagar mapa
            </button>
          </div>
        </div>
      </div>
      <Dialogo
        aberto={!!corte}
        titulo="Diminuir apaga parte do desenho"
        aoFechar={() => setCorte(null)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setCorte(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--primario"
              onClick={() => {
                andar(corte!.mapa, corte!.dx, corte!.dy)
                setCorte(null)
              }}
            >
              Diminuir
            </button>
          </>
        }
      >
        <p>O que está na beira que vai sair some do mapa.</p>
      </Dialogo>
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
                void apagarMapa(salvo.id).then(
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
