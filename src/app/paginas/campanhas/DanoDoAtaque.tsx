/**
 * Ataque ou dano do mestre: os dados rolam na mesa, então aqui ele só diz como a criatura atacou, quem foi acertado e
 * quanto de dano saiu. A resistência, a vulnerabilidade e a imunidade dos monstros entram sozinhas. Com "Dano em área"
 * marcado, vários alvos de uma vez (quem passa na salvaguarda toma metade). Sem atacante (botão do alto da tela) o
 * diálogo é só de dano em área, para armadilhas e magias de fora. Rolar o dano pelo app continua possível.
 */
import { useEffect, useState } from 'react'
import type { AtaqueDeCombate } from '../../../combate/ataques'
import { avisoDoAlvo } from '../../../combate/condicoesDoAlvo'
import { danoComEfeito, danoDaSalvaguarda, efeitoDoDano, NOME_DO_EFEITO } from '../../../combate/dano'
import { lerFichaDaMesa } from '../../../nuvem/campanhas'
import { registrarAtaqueDoMestre, type Participante } from '../../../nuvem/combate'
import { calcularFicha } from '../../../regras/dnd5e/motor/ficha'
import type { Monstro } from '../../../regras/dnd5e/dados/monstros/tipos'
import { sinal } from '../../../rolagem/rolagem'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { useRolador } from '../../componentes/Rolador'

export interface AlvoDoDano {
  p: Participante
  /** O bloco do monstro, para a resistência, a vulnerabilidade e a imunidade valerem sozinhas. */
  monstro: Monstro | null
  /** Condições do alvo, para o aviso de vantagem (monstro: do segredo; jogador: da linha). */
  condicoes: string[]
}

type Defesas = Pick<Monstro, 'resistencias' | 'vulnerabilidades' | 'imunidades'>

interface Props {
  aberto: boolean
  aoFechar: () => void
  /** Quem ataca; null no botão "Dano em área" do alto da tela. */
  atacante: Participante | null
  /** Os ataques do bloco do monstro ou da ficha; vazio quando não há (aliado sem ficha). */
  ataques: AtaqueDeCombate[]
  alvos: AlvoDoDano[]
  /** Tira a vida de um alvo; devolve quando terminar de gravar. */
  aplicar: (alvo: Participante, dano: number) => Promise<void>
  /** Roda a gravação com a trava de toques repetidos da tela. */
  acao: (f: () => Promise<unknown>) => void
}

const OUTRO = -1
const TIPOS = ['ácido', 'contundente', 'cortante', 'elétrico', 'fogo', 'frio', 'necrótico', 'perfurante', 'psíquico', 'radiante', 'trovejante', 'veneno', 'energético']

/** O tipo só vale sozinho: um ataque com dois tipos numa rolagem só fica por conta do mestre. */
const tipoUnico = (a: AtaqueDeCombate | undefined) => (a && a.tipo && !a.tipo.includes('+') ? a.tipo : '')

export function DialogoDoAtaque({ aberto, aoFechar, atacante, ataques, alvos, aplicar, acao }: Props) {
  const { rolar } = useRolador()
  const [qual, setQual] = useState(0)
  const [nomeLivre, setNomeLivre] = useState('')
  const [tipo, setTipo] = useState('')
  const [dano, setDano] = useState(0)
  const [expressao, setExpressao] = useState('')
  const [critico, setCritico] = useState(false)
  const [magico, setMagico] = useState(false)
  const [emArea, setEmArea] = useState(false)
  const [alvoId, setAlvoId] = useState('')
  const [escolhidos, setEscolhidos] = useState<Set<string>>(new Set())
  const [passaram, setPassaram] = useState<Set<string>>(new Set())
  const [abertoAntes, setAbertoAntes] = useState(false)

  // Resistências e imunidades dos jogadores (espécie, classe, fúria ligada) saem da ficha de cada um.
  const [dosJogadores, setDosJogadores] = useState<Record<string, Defesas>>({})
  const jogadores = alvos.filter((a) => !a.monstro && a.p.personagem_id).map((a) => `${a.p.id} ${a.p.personagem_id}`).join(',')
  useEffect(() => {
    if (!aberto || !jogadores) return
    let vale = true
    for (const par of jogadores.split(',')) {
      const [id, personagem] = par.split(' ') as [string, string]
      lerFichaDaMesa(personagem)
        .then((ficha) => {
          if (!vale || ficha?.tipo !== 'dnd5e') return
          const f = calcularFicha(ficha.personagem)
          const d = { resistencias: f.resistenciasDano.join('; '), imunidades: f.imunidadesDano.join('; '), vulnerabilidades: '' }
          setDosJogadores((antes) => ({ ...antes, [id]: d }))
        })
        // Sem a ficha, o dano entra inteiro e o mestre ajusta.
        .catch(() => undefined)
    }
    return () => {
      vale = false
    }
  }, [aberto, jogadores])

  // Cada vez que abre é um ataque novo.
  if (aberto !== abertoAntes) {
    setAbertoAntes(aberto)
    if (aberto) {
      setQual(ataques.length ? 0 : OUTRO)
      setNomeLivre('')
      setTipo(tipoUnico(ataques[0]))
      setDano(0)
      setExpressao('')
      setCritico(false)
      setMagico(false)
      setEmArea(atacante === null)
      setAlvoId(alvos[0]?.p.id ?? '')
      setEscolhidos(new Set())
      setPassaram(new Set())
    }
  }

  const ataque = atacante && qual !== OUTRO ? ataques[qual] : undefined
  const arma = ataque ? ataque.nome : nomeLivre.trim() || 'Ataque'
  const expressaoDeDano = ataque?.dano || expressao.trim()

  const escolherAtaque = (i: number) => {
    setQual(i)
    setTipo(i === OUTRO ? '' : tipoUnico(ataques[i]))
  }
  const alternar = (conjunto: Set<string>, id: string, mudar: (s: Set<string>) => void) => {
    const novo = new Set(conjunto)
    if (novo.has(id)) novo.delete(id)
    else novo.add(id)
    mudar(novo)
  }

  const atingidos = emArea ? alvos.filter((a) => escolhidos.has(a.p.id)) : alvos.filter((a) => a.p.id === alvoId)
  const calculos = atingidos.map((a) => {
    const defesas = a.monstro ?? dosJogadores[a.p.id]
    let efeito = defesas ? efeitoDoDano(defesas, tipo, magico || emArea) : null
    // Petrificado resiste a todo dano (LdJ p. 291).
    if (!efeito && a.condicoes.includes('Petrificado')) efeito = 'resistencia'
    const base = emArea ? danoDaSalvaguarda(dano, passaram.has(a.p.id)) : dano
    return { ...a, efeito, n: danoComEfeito(base, efeito) }
  })
  const temCondicional =
    !emArea && calculos.some((c) => c.monstro && /não mágic|armas? não/i.test(`${c.monstro.resistencias} ${c.monstro.imunidades} ${c.monstro.vulnerabilidades}`))

  const rolarNoApp = () => {
    if (!expressaoDeDano) return
    const quem = atacante ? `${atacante.nome}: ${arma}` : 'Dano em área'
    const r = rolar(expressaoDeDano.replace(/\s+/g, ''), { rotulo: `${quem} (dano)`, critico })
    if (r) setDano(Math.max(0, r.total))
  }

  const aplicarTudo = () => {
    const lista = calculos
    aoFechar()
    acao(async () => {
      for (const c of lista) {
        if (c.n > 0) await aplicar(c.p, c.n)
        // O histórico é um extra: se falhar, o dano já valeu.
        if (atacante) await registrarAtaqueDoMestre(atacante.id, c.p.id, arma, true, c.n).catch(() => undefined)
      }
    })
  }

  const rotuloDoBotao = emArea ? `Aplicar em ${calculos.length || 'ninguém'}` : `Aplicar em ${calculos[0]?.p.nome ?? 'ninguém'}`

  return (
    <Dialogo
      aberto={aberto}
      titulo={atacante ? `Atacar com ${atacante.nome}` : 'Dano em área'}
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="button" className="botao botao--primario" disabled={calculos.length === 0 || dano <= 0} onClick={aplicarTudo}>
            <Icone nome="espada" />
            {rotuloDoBotao}
          </button>
        </>
      }
    >
      <div className="dano-area">
        {atacante && (
          <label className="campo">
            <span className="rotulo">Como atacou</span>
            <select value={qual} onChange={(e) => escolherAtaque(Number(e.target.value))}>
              {ataques.map((a, i) => (
                <option key={i} value={i}>
                  {a.nome}
                  {a.dano ? ` (${sinal(a.bonus)} · ${a.dano})` : ''}
                </option>
              ))}
              <option value={OUTRO}>Outro ataque</option>
            </select>
          </label>
        )}
        {atacante && qual === OUTRO && (
          <label className="campo">
            <span className="rotulo">Nome do ataque</span>
            <input value={nomeLivre} onChange={(e) => setNomeLivre(e.target.value)} placeholder="Ataque" />
          </label>
        )}
        <div className="campo">
          <label className="rotulo" htmlFor="tipo-do-dano">
            Tipo de dano
          </label>
          <select id="tipo-do-dano" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Sem tipo</option>
            {!TIPOS.includes(tipo) && tipo && <option value={tipo}>{tipo}</option>}
            {TIPOS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label className="rotulo" htmlFor="dano-do-ataque">
            Dano
          </label>
          <span className="dano-area__rolar">
            <input
              id="dano-do-ataque"
              type="number"
              inputMode="numeric"
              min={0}
              value={dano || ''}
              placeholder="0"
              onChange={(e) => setDano(Math.max(0, Math.trunc(Number(e.target.value) || 0)))}
            />
            {expressaoDeDano && (
              <button type="button" className="botao" onClick={rolarNoApp}>
                <Icone nome="d20" />
                Rolar {expressaoDeDano}
              </button>
            )}
          </span>
        </div>
        {!ataque?.dano && (
          <div className="campo">
            <label className="rotulo" htmlFor="expressao-do-dano">
              Rolar aqui em vez de digitar (opcional)
            </label>
            <input id="expressao-do-dano" value={expressao} onChange={(e) => setExpressao(e.target.value)} placeholder="ex.: 8d6" spellCheck={false} />
          </div>
        )}

        <div className="dano-area__opcoes">
          {expressaoDeDano && (
            <label className="alternar">
              <input type="checkbox" checked={critico} onChange={(e) => setCritico(e.target.checked)} />
              Crítico
            </label>
          )}
          {atacante && (
            <label className="alternar">
              <input type="checkbox" checked={emArea} onChange={(e) => setEmArea(e.target.checked)} />
              Dano em área
            </label>
          )}
          {temCondicional && (
            <label className="alternar">
              <input type="checkbox" checked={magico} onChange={(e) => setMagico(e.target.checked)} />
              Ataque mágico
            </label>
          )}
        </div>

        {emArea ? (
          <fieldset className="dano-area__alvos">
            <legend className="rotulo">Quem foi acertado</legend>
            {alvos.length === 0 && <p className="suave">Ninguém mais no combate.</p>}
            <ul>
              {alvos.map((a) => {
                const marcado = escolhidos.has(a.p.id)
                const c = calculos.find((x) => x.p.id === a.p.id)
                return (
                  <li key={a.p.id}>
                    <label className="alternar">
                      <input type="checkbox" checked={marcado} onChange={() => alternar(escolhidos, a.p.id, setEscolhidos)} />
                      {a.p.nome}
                    </label>
                    {marcado && (
                      <>
                        <label className="alternar">
                          <input type="checkbox" checked={passaram.has(a.p.id)} onChange={() => alternar(passaram, a.p.id, setPassaram)} />
                          Passou na salvaguarda
                        </label>
                        {c && (
                          <span className="suave numeros">
                            {c.n} de dano{c.efeito ? ` (${NOME_DO_EFEITO[c.efeito]} a ${tipo})` : ''}
                          </span>
                        )}
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
          </fieldset>
        ) : (
          <>
            <div className="campo">
              <label className="rotulo" htmlFor="alvo-do-dano">
                Alvo
              </label>
              <select id="alvo-do-dano" value={alvoId} onChange={(e) => setAlvoId(e.target.value)}>
                {alvos.map((a) => (
                  <option key={a.p.id} value={a.p.id}>
                    {a.p.nome}
                  </option>
                ))}
              </select>
            </div>
            {calculos[0] && avisoDoAlvo(calculos[0].condicoes) && (
              <p className="nota" role="status">
                {avisoDoAlvo(calculos[0].condicoes)}
              </p>
            )}
            {calculos[0] && dano > 0 && (
              <p className="suave numeros" role="status">
                {calculos[0].n} de dano{calculos[0].efeito ? ` (${NOME_DO_EFEITO[calculos[0].efeito]} a ${tipo})` : ''}
              </p>
            )}
          </>
        )}
      </div>
    </Dialogo>
  )
}
