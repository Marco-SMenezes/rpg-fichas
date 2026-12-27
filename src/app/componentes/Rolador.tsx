import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { interpretar, rolar as rolarExpressao, type Modo, type Rolagem } from '../../rolagem/rolagem'
import {
  desvantagensPara,
  modoDeD20,
  vantagensPara,
  type AlvoComDesvantagem,
  type DesvantagemAtiva,
  type VantagemAtiva,
} from '../../regras/dnd5e/motor/vantagens'
import { comExtrasDeD20, type ExtraDeD20 } from '../../regras/dnd5e/motor/efeitosAtivos'
import { Contador } from './Contador'
import { Dialogo } from './Dialogo'
import { Icone } from './Icone'

const CHAVE_HISTORICO = 'tomo:historico:v1'
const MAX_HISTORICO = 50

type OpcoesDoD20 = { sortudo?: boolean; minimoNoD20?: number }

interface OpcoesRolar {
  rotulo?: string
  modo?: Modo
  critico?: boolean
  extraNoCritico?: string
  /** Sortudo, Talento Confiável e Armas Grandes: ver `rolagem.ts`. */
  sortudo?: boolean
  minimoNoD20?: number
  dadosDaArma?: { rerolar: number } | { minimo: number }
  /** Não vai para a mesa (rolagens do mestre). */
  secreta?: boolean
}

type Aplicadas = { vant: VantagemAtiva[]; desv: DesvantagemAtiva[] }

interface Contexto {
  /** Rola, mostra o resultado e devolve a rolagem (ou null se a expressão for inválida). */
  rolar: (expressao: string, opcoes?: OpcoesRolar) => Rolagem | null
  /**
   * Rola um teste da ficha aplicando as vantagens das habilidades: as que sempre valem entram sozinhas;
   * as que dependem da situação abrem uma pergunta curta antes de rolar.
   */
  rolarTeste: (
    fonte: { vantagens: VantagemAtiva[]; desvantagens: DesvantagemAtiva[]; dadosExtras?: ExtraDeD20[]; sortudo?: boolean; periciasConfiaveis?: string[] },
    alvo: AlvoComDesvantagem,
    expressao: string,
    rotulo: string,
  ) => void
  modo: Modo
  setModo: (m: Modo) => void
  historico: Rolagem[]
  limparHistorico: () => void
  /** Rolagens do mestre que não vão para a mesa (escudo e combate). */
  secretaPorPadrao: boolean
  definirSecretaPorPadrao: (v: boolean) => void
}

const RoladorContexto = createContext<Contexto | null>(null)

export function useRolador(): Contexto {
  const c = useContext(RoladorContexto)
  if (!c) throw new Error('useRolador fora do RoladorProvider')
  return c
}

function lerHistorico(): Rolagem[] {
  try {
    const bruto = localStorage.getItem(CHAVE_HISTORICO)
    const lista: unknown = bruto ? JSON.parse(bruto) : []
    return Array.isArray(lista) ? (lista as Rolagem[]) : []
  } catch {
    return []
  }
}

function gravarHistorico(lista: Rolagem[]) {
  try {
    localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(lista))
  } catch {
    /* sem armazenamento: histórico só nesta sessão */
  }
}

const NOME_MODO: Record<Modo, string> = { normal: 'Normal', vantagem: 'Vantagem', desvantagem: 'Desvantagem' }

export function RoladorProvider({
  children,
  mostrarBarra = true,
  aoRolar,
  chaveDaTela,
}: {
  children: ReactNode
  mostrarBarra?: boolean
  /** Ao mudar (outra ficha, outra tela), o aviso da última rolagem some. */
  chaveDaTela?: string
  /** Chamado a cada rolagem (ex.: compartilhar com a campanha). */
  aoRolar?: (r: Rolagem) => void
}) {
  const [historico, setHistorico] = useState<Rolagem[]>(lerHistorico)
  const [modo, setModo] = useState<Modo>('normal')
  const [ultima, setUltima] = useState<Rolagem | null>(null)
  const [painel, setPainel] = useState(false)
  const [secretaPorPadrao, definirSecretaPorPadrao] = useState(false)

  useEffect(() => gravarHistorico(historico), [historico])
  useEffect(() => setUltima(null), [chaveDaTela])

  // Sem a barra, o espaço reservado para ela no rodapé some (variável --barra-inferior).
  useEffect(() => {
    document.documentElement.classList.toggle('sem-barra-dados', !mostrarBarra)
  }, [mostrarBarra])

  const rolar = useCallback(
    (expressao: string, opcoes: OpcoesRolar = {}) => {
      const usaD20 = interpretar(expressao)?.dados.some((d) => d.lados === 20 && d.quantidade === 1) ?? false
      const modoUsado = opcoes.modo ?? (usaD20 ? modo : 'normal')
      const r = rolarExpressao(expressao, { rotulo: opcoes.rotulo, modo: modoUsado, critico: opcoes.critico, extraNoCritico: opcoes.extraNoCritico, sortudo: opcoes.sortudo, minimoNoD20: opcoes.minimoNoD20, dadosDaArma: opcoes.dadosDaArma, secreta: opcoes.secreta ?? secretaPorPadrao })
      if (!r) return null
      setUltima(r)
      setHistorico((h) => [r, ...h].slice(0, MAX_HISTORICO))
      aoRolar?.(r)
      // Vantagem/desvantagem vale para uma rolagem de d20 e depois volta ao normal.
      if (usaD20 && !opcoes.modo) setModo('normal')
      return r
    },
    [modo, aoRolar, secretaPorPadrao],
  )

  const [pergunta, setPergunta] = useState<{
    expressao: string
    rotulo: string
    sempre: Aplicadas
    d20: OpcoesDoD20
    condV: VantagemAtiva[]
    condD: DesvantagemAtiva[]
  } | null>(null)

  const rolarAplicando = useCallback(
    (expressao: string, rotulo: string, a: Aplicadas, d20: OpcoesDoD20) => {
      const origens = [...a.vant, ...a.desv].map((x) => x.origem)
      if (origens.length === 0) {
        rolar(expressao, { rotulo, ...d20 })
        return
      }
      const usaD20 = interpretar(expressao)?.dados.some((d) => d.lados === 20 && d.quantidade === 1) ?? false
      rolar(expressao, {
        rotulo: `${rotulo} (${[...new Set(origens)].join(', ')})`,
        modo: usaD20 ? modoDeD20(modo, a.vant.length > 0, a.desv.length > 0) : 'normal',
        ...d20,
      })
      if (usaD20) setModo('normal')
    },
    [rolar, modo],
  )

  const rolarTeste = useCallback<Contexto['rolarTeste']>(
    (fonte, alvo, base, nome) => {
      // Efeitos ligados (Bênção, inspiração…) somam dados nesta rolagem e aparecem no nome dela.
      const extra = comExtrasDeD20(base, fonte.dadosExtras ?? [], alvo.em === 'ataque' ? 'ataque' : alvo.em === 'resistencia' || alvo.em === 'morte' ? 'resistencia' : 'teste', alvo.pericia)
      const expressao = extra.expressao
      const rotulo = extra.origens.length ? `${nome} (+ ${extra.origens.join(', ')})` : nome
      const v = vantagensPara(fonte.vantagens, alvo)
      const d = desvantagensPara(fonte.desvantagens, alvo)
      const sempre = { vant: v.sempre, desv: d.sempre }
      const confiavel = !!alvo.pericia && !!fonte.periciasConfiaveis?.includes(alvo.pericia)
      const d20: OpcoesDoD20 = { sortudo: fonte.sortudo, minimoNoD20: confiavel ? 10 : undefined }
      if (v.condicionais.length + d.condicionais.length === 0) rolarAplicando(expressao, rotulo, sempre, d20)
      else setPergunta({ expressao, rotulo, sempre, d20, condV: v.condicionais, condD: d.condicionais })
    },
    [rolarAplicando],
  )

  const responder = (escolhida?: { vant?: VantagemAtiva; desv?: DesvantagemAtiva }) => {
    const p = pergunta
    setPergunta(null)
    if (!p) return
    const aplicadas = {
      vant: escolhida?.vant ? [...p.sempre.vant, escolhida.vant] : p.sempre.vant,
      desv: escolhida?.desv ? [...p.sempre.desv, escolhida.desv] : p.sempre.desv,
    }
    // Espera o diálogo fechar, para o resultado não ser desenhado dentro dele.
    setTimeout(() => rolarAplicando(p.expressao, p.rotulo, aplicadas, p.d20), 0)
  }

  const limparHistorico = useCallback(() => setHistorico([]), [])
  const valor = useMemo(
    () => ({ rolar, rolarTeste, modo, setModo, historico, limparHistorico, secretaPorPadrao, definirSecretaPorPadrao }),
    [rolar, rolarTeste, modo, historico, limparHistorico, secretaPorPadrao],
  )

  return (
    <RoladorContexto.Provider value={valor}>
      {children}
      <ResultadoFlutuante rolagem={ultima} aoFechar={() => setUltima(null)} />
      <Dialogo aberto={pergunta !== null} titulo={pergunta?.rotulo ?? 'Vantagem'} aoFechar={() => setPergunta(null)}>
        <div className="pergunta-vantagem">
          {pergunta?.condV.map((v) => (
            <button key={`v-${v.origem}-${v.contra}`} type="button" className="botao botao--primario" onClick={() => responder({ vant: v })}>
              Vantagem contra {v.contra} <span className="suave">{v.origem}</span>
            </button>
          ))}
          {pergunta?.condD.map((d) => (
            <button key={`d-${d.origem}-${d.contra}`} type="button" className="botao botao--primario" onClick={() => responder({ desv: d })}>
              Desvantagem: {d.contra} <span className="suave">{d.origem}</span>
            </button>
          ))}
          <button type="button" className="botao" onClick={() => responder()}>
            {pergunta?.condD.length ? 'Normal' : 'Sem vantagem'}
          </button>
        </div>
      </Dialogo>
      {mostrarBarra && (
      <nav className="barra-dados" aria-label="Rolador de dados">
        <div className="barra-dados__dentro">
          <div className="segmentos" role="group" aria-label="Próxima rolagem de d20">
            {(['desvantagem', 'normal', 'vantagem'] as const).map((m) => (
              <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)}>
                {m === 'normal' ? 'Normal' : m === 'vantagem' ? 'Vant.' : 'Desv.'}
              </button>
            ))}
          </div>
          <button type="button" className="botao botao--primario" onClick={() => setPainel(true)}>
            <Icone nome="d20" />
            Dados
          </button>
        </div>
      </nav>
      )}
      <PainelRolador
        aberto={painel}
        aoFechar={() => setPainel(false)}
        historico={historico}
        aoLimpar={() => setHistorico([])}
        aoRolar={(e) => rolar(e, { rotulo: 'Rolagem livre' })}
        modo={modo}
      />
    </RoladorContexto.Provider>
  )
}

export function DetalheDados({ r }: { r: Rolagem }) {
  return (
    <span className="rolagem__dados numeros">
      {r.dados.map((d, i) => (
        <span
          key={i}
          className={[
            'dado',
            d.descartado ? 'dado--descartado' : '',
            d.lados === 20 && d.valor === 20 && !d.descartado ? 'dado--max' : '',
            d.lados === 20 && d.valor === 1 && !d.descartado ? 'dado--min' : '',
          ].join(' ')}
          title={`d${d.lados}`}
        >
          {d.valor}
        </span>
      ))}
      {r.modificador !== 0 && (
        <span className="rolagem__mod">
          {r.modificador > 0 ? '+' : '−'}
          {Math.abs(r.modificador)}
        </span>
      )}
    </span>
  )
}

function descricao(r: Rolagem): string {
  const partes = [r.expressao]
  if (r.sucessos) partes.push(r.total === 1 ? '1 sucesso' : `${r.total} sucessos`)
  if (r.modo !== 'normal') partes.push(NOME_MODO[r.modo].toLowerCase())
  if (r.critico) partes.push('crítico')
  return partes.join(' · ')
}

/**
 * Com um diálogo aberto (ex.: a janela de ataque), o resultado é desenhado
 * dentro dele: assim fica na frente e o botão de fechar continua tocável.
 * Nesse caso vai para o topo da tela, para não cobrir os botões de rolar.
 */
function ResultadoFlutuante({ rolagem, aoFechar }: { rolagem: Rolagem | null; aoFechar: () => void }) {
  const [destino, setDestino] = useState<HTMLElement | null>(null)

  useEffect(() => {
    setDestino(rolagem ? document.querySelector<HTMLElement>('dialog[open]') : null)
  }, [rolagem])

  if (!rolagem) return <div className="visualmente-oculto" aria-live="polite" />
  const natural = rolagem.d20 === 20 ? '20 natural' : rolagem.d20 === 1 ? '1 natural' : null
  const conteudo = (
    <div key={rolagem.total + rolagem.rotulo} className={`resultado ${destino ? 'resultado--topo' : ''}`} role="status" aria-live="polite">
      <div className="resultado__texto">
        <span className="resultado__rotulo">{rolagem.rotulo || 'Rolagem'}</span>
        <span className="resultado__descricao">{descricao(rolagem)}</span>
        <DetalheDados r={rolagem} />
      </div>
      <div className={`resultado__total numeros ${natural ? (rolagem.d20 === 20 ? 'e-max' : 'e-min') : ''}`}>
        {rolagem.total}
        {natural && <span className="resultado__natural">{natural}</span>}
      </div>
      <button type="button" className="botao botao--fantasma botao--icone" onClick={aoFechar} aria-label="Fechar resultado">
        <Icone nome="fechar" />
      </button>
    </div>
  )
  return destino ? createPortal(conteudo, destino) : conteudo
}

const DADOS = [4, 6, 8, 10, 12, 20, 100]

type TipoResultado = 'soma' | 'maior' | 'menor' | 'maiores' | 'menores' | 'sucessos'
const RESULTADOS: [TipoResultado, string][] = [
  ['soma', 'Soma'],
  ['maior', 'Maior'],
  ['menor', 'Menor'],
  ['maiores', 'N maiores'],
  ['menores', 'N menores'],
  ['sucessos', 'Sucessos'],
]
const AJUDA_RESULTADO: Record<TipoResultado, string> = {
  soma: 'Soma todos os dados. Na expressão: 4d6.',
  maior: 'Fica só com o maior dado. Na expressão: 4d6kh1.',
  menor: 'Fica só com o menor dado. Na expressão: 4d6kl1.',
  maiores: 'Soma só os maiores (ex.: 4d6, os 3 maiores, para criar atributos). Na expressão: 4d6kh3.',
  menores: 'Soma só os menores. Na expressão: 4d6kl2.',
  sucessos: 'Conta quantos dados chegaram ao valor escolhido; o modificador não entra. Na expressão: 6d6>=5.',
}

function PainelRolador({
  aberto,
  aoFechar,
  ...resto
}: {
  aberto: boolean
  aoFechar: () => void
} & PropsConteudo) {
  return (
    <Dialogo aberto={aberto} titulo="Rolador de dados" aoFechar={aoFechar}>
      <ConteudoRolador {...resto} />
    </Dialogo>
  )
}

interface PropsConteudo {
  historico: Rolagem[]
  aoLimpar: () => void
  aoRolar: (expressao: string) => void
  modo: Modo
  /** A aba Dados mostra o histórico em outro lugar. */
  semHistorico?: boolean
  /** Quantidade, modificador e modo de contar ficam atrás de "Opções". */
  opcoesRecolhidas?: boolean
}

/** Dados, expressão livre e histórico: usado no painel do rodapé e na aba Dados. */
export function ConteudoRolador({ historico, aoLimpar, aoRolar, modo, semHistorico = false, opcoesRecolhidas = false }: PropsConteudo) {
  const [quantidade, setQuantidade] = useState(1)
  const [modificador, setModificador] = useState(0)
  const [resultado, setResultado] = useState<TipoResultado>('soma')
  const [quantos, setQuantos] = useState(2)
  const [alvo, setAlvo] = useState(5)
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')

  const montar = (lados: number) => {
    const n = Math.min(quantos, quantidade)
    const regra = {
      soma: '',
      maior: 'kh1',
      menor: 'kl1',
      maiores: `kh${n}`,
      menores: `kl${n}`,
      sucessos: `>=${Math.min(alvo, lados)}`,
    }[resultado]
    const mod = resultado === 'sucessos' || modificador === 0 ? '' : modificador > 0 ? `+${modificador}` : `${modificador}`
    return `${quantidade}d${lados}${quantidade > 1 || resultado === 'sucessos' ? regra : ''}${mod}`
  }

  return (
    <>
      <div className="painel-dados">
        {opcoesRecolhidas ? (
          <details className="painel-dados__opcoes">
            <summary>Opções: quantidade, modificador e como contar</summary>
            <div className="painel-dados__opcoes-corpo">
        <div className="painel-dados__ajustes">
              <div className="campo">
                <span className="rotulo">Quantidade</span>
                <Contador rotulo="quantidade de dados" valor={quantidade} min={1} max={20} aoMudar={setQuantidade} />
              </div>
              <div className="campo">
                <span className="rotulo">Modificador</span>
                <Contador rotulo="modificador" valor={modificador} min={-20} max={20} aoMudar={setModificador} />
              </div>
            </div>
            <div className="campo">
              <span className="rotulo">Resultado</span>
              <div className="segmentos segmentos--cheio" role="group" aria-label="Como contar o resultado">
                {RESULTADOS.map(([id, nome]) => (
                  <button key={id} type="button" aria-pressed={resultado === id} onClick={() => setResultado(id)}>
                    {nome}
                  </button>
                ))}
              </div>
              <span className="campo__ajuda">{AJUDA_RESULTADO[resultado]}</span>
            </div>
            {(resultado === 'maiores' || resultado === 'menores') && (
              <div className="campo">
                <span className="rotulo">Quantos dados ficam</span>
                <Contador rotulo="quantos dados ficam" valor={quantos} min={1} max={20} aoMudar={setQuantos} />
              </div>
            )}
            {resultado === 'sucessos' && (
              <div className="campo">
                <span className="rotulo">Sucesso a partir de</span>
                <Contador rotulo="valor mínimo para sucesso" valor={alvo} min={1} max={100} aoMudar={setAlvo} />
              </div>
            )}
            </div>
          </details>
        ) : (
          <>
        <div className="painel-dados__ajustes">
              <div className="campo">
                <span className="rotulo">Quantidade</span>
                <Contador rotulo="quantidade de dados" valor={quantidade} min={1} max={20} aoMudar={setQuantidade} />
              </div>
              <div className="campo">
                <span className="rotulo">Modificador</span>
                <Contador rotulo="modificador" valor={modificador} min={-20} max={20} aoMudar={setModificador} />
              </div>
            </div>
            <div className="campo">
              <span className="rotulo">Resultado</span>
              <div className="segmentos segmentos--cheio" role="group" aria-label="Como contar o resultado">
                {RESULTADOS.map(([id, nome]) => (
                  <button key={id} type="button" aria-pressed={resultado === id} onClick={() => setResultado(id)}>
                    {nome}
                  </button>
                ))}
              </div>
              <span className="campo__ajuda">{AJUDA_RESULTADO[resultado]}</span>
            </div>
            {(resultado === 'maiores' || resultado === 'menores') && (
              <div className="campo">
                <span className="rotulo">Quantos dados ficam</span>
                <Contador rotulo="quantos dados ficam" valor={quantos} min={1} max={20} aoMudar={setQuantos} />
              </div>
            )}
            {resultado === 'sucessos' && (
              <div className="campo">
                <span className="rotulo">Sucesso a partir de</span>
                <Contador rotulo="valor mínimo para sucesso" valor={alvo} min={1} max={100} aoMudar={setAlvo} />
              </div>
            )}
          </>
        )}
        <div className="painel-dados__grade">
          {DADOS.map((lados) => (
            <button key={lados} type="button" className="botao botao-dado" onClick={() => aoRolar(montar(lados))}>
              <span className="numeros">d{lados}</span>
            </button>
          ))}
        </div>
        {modo !== 'normal' && (
          <p className="nota">A próxima rolagem de 1d20 será com {NOME_MODO[modo].toLowerCase()}.</p>
        )}
        <form
          className="painel-dados__livre"
          onSubmit={(e) => {
            e.preventDefault()
            if (!interpretar(texto)) {
              setErro('Use o formato 2d6+3, 1d8+1d6, 4d6kh3 (3 maiores), 2d20kl1 (menor) ou 6d6>=5 (sucessos).')
              return
            }
            setErro('')
            aoRolar(texto)
          }}
        >
          <label className="campo">
            <span className="rotulo">Expressão</span>
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="2d6+3…"
              autoComplete="off"
              spellCheck={false}
              inputMode="text"
              aria-invalid={!!erro}
              aria-describedby="erro-expressao"
            />
          </label>
          <button type="submit" className="botao botao--primario">
            Rolar
          </button>
        </form>
        <p id="erro-expressao" className="campo__ajuda" aria-live="polite">
          {erro}
        </p>
      </div>
      {!semHistorico && <Historico historico={historico} aoLimpar={aoLimpar} />}
    </>
  )
}

/** A lista das últimas rolagens, com os dados de cada uma. */
export function Historico({ historico, aoLimpar }: { historico: Rolagem[]; aoLimpar: () => void }) {
  return (
    <section className="historico" aria-labelledby="titulo-historico">
      <div className="bloco__cabeca">
        <h3 id="titulo-historico">Histórico</h3>
        {historico.length > 0 && (
          <button type="button" className="botao botao--fantasma" onClick={aoLimpar}>
            Limpar
          </button>
        )}
      </div>
      {historico.length === 0 ? (
        <p className="suave">Nenhuma rolagem ainda.</p>
      ) : (
        <ol className="historico__lista">
          {historico.map((r, i) => (
            <li key={i} className="historico__item">
              <div className="historico__texto">
                <span className="historico__rotulo">{r.rotulo || 'Rolagem'}</span>
                <span className="suave">{descricao(r)}</span>
                <DetalheDados r={r} />
              </div>
              <span className="historico__total numeros">{r.total}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** A última rolagem em destaque: o número grande e os dados que saíram. */
export function UltimaRolagem({ rolagem }: { rolagem: Rolagem | null }) {
  if (!rolagem)
    return (
      <section className="ultima" aria-label="Última rolagem">
        <p className="suave">Role um dado: o resultado aparece aqui, grande.</p>
      </section>
    )
  const natural = rolagem.d20 === 20 ? '20 natural' : rolagem.d20 === 1 ? '1 natural' : null
  return (
    <section className="ultima" aria-label="Última rolagem">
      <div className="ultima__texto">
        <span className="rotulo">Última rolagem</span>
        <span className="ultima__rotulo">{rolagem.rotulo || 'Rolagem'}</span>
        <span className="suave">{descricao(rolagem)}</span>
        <DetalheDados r={rolagem} />
      </div>
      <div key={`${rolagem.total}-${rolagem.expressao}`} className={`ultima__total numeros ${natural ? (rolagem.d20 === 20 ? 'e-max' : 'e-min') : ''}`} role="status" aria-live="polite">
        {rolagem.total}
        {natural && <span className="resultado__natural">{natural}</span>}
      </div>
    </section>
  )
}
