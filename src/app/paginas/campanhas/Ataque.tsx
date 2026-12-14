/**
 * Ataque do jogador contra um monstro: escolhe o ataque e o alvo, rola contra a CA e manda o dano.
 * O banco confere a CA secreta do monstro e recebe o dano do acerto (uma vez). O mestre ataca por outro
 * caminho (DanoDoAtaque): os dados rolam na mesa e ele só informa o dano.
 */
import { useState } from 'react'
import { type AtaqueDeCombate, type Resultado } from '../../../combate/ataques'
import { atacarMonstro, causarDano, type Participante } from '../../../nuvem/combate'
import { sinal, type Modo } from '../../../rolagem/rolagem'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { useRolador } from '../../componentes/Rolador'

export interface Alvo {
  p: Participante
}

interface Props {
  aberto: boolean
  aoFechar: () => void
  atacante: Participante
  ataques: AtaqueDeCombate[]
  alvos: Alvo[]
  /** Menor resultado do d20 que é crítico quando o ataque acerta (19 para o campeão; padrão 20). */
  margemCritico?: number
}

interface Rolado {
  total: number
  d20: number | null
  resultado: Resultado
  /** O acerto conferido pelo banco, para mandar o dano. */
  pendente: number | null
}

const TEXTO: Record<Resultado, string> = {
  critico: 'Acerto crítico!',
  acerto: 'Acertou!',
  erro: 'Errou.',
  'falha-critica': 'Errou (1 natural).',
}

export function DialogoAtaque({ aberto, aoFechar, atacante, ataques, alvos, margemCritico = 20 }: Props) {
  const { rolar, modo: modoGlobal } = useRolador()
  const [qual, setQual] = useState(0)
  const [alvoId, setAlvoId] = useState('')
  const [modo, setModo] = useState<Modo>('normal')
  const [rolado, setRolado] = useState<Rolado | null>(null)
  const [dano, setDano] = useState<number | null>(null)
  const [estado, setEstado] = useState<'livre' | 'ocupado' | 'feito'>('livre')
  const [erro, setErro] = useState('')
  const [abertoAntes, setAbertoAntes] = useState(false)

  // Cada vez que abre é um ataque novo.
  if (aberto !== abertoAntes) {
    setAbertoAntes(aberto)
    if (aberto) {
      setRolado(null)
      setDano(null)
      setEstado('livre')
      setErro('')
      setModo(modoGlobal)
      if (!alvos.some((a) => a.p.id === alvoId)) setAlvoId(alvos[0]?.p.id ?? '')
    }
  }

  const ataque = ataques[qual] ?? ataques[0]
  const alvo = alvos.find((a) => a.p.id === alvoId) ?? alvos[0]
  if (!ataque || !alvo)
    return (
      <Dialogo aberto={aberto} titulo={`Atacar com ${atacante.nome}`} aoFechar={aoFechar}>
        <p className="suave">{!ataque ? 'Nenhum ataque com jogada de acerto nesta ficha.' : 'Ninguém para atacar.'}</p>
      </Dialogo>
    )

  const arma = ataque.nome
  const rotulo = `${atacante.nome} → ${alvo.p.nome}: ${arma}`
  const acertou = rolado?.resultado === 'acerto' || rolado?.resultado === 'critico'

  async function rolarAtaque() {
    setErro('')
    const r = rolar(`1d20${sinal(ataque!.bonus)}`, { rotulo, modo })
    if (!r) return
    setEstado('ocupado')
    try {
      const resp = await atacarMonstro(atacante.id, alvo!.p.id, arma, r.total, r.d20 ?? 0)
      const resultado: Resultado = resp.acertou ? ((r.d20 ?? 0) >= margemCritico ? 'critico' : 'acerto') : r.d20 === 1 ? 'falha-critica' : 'erro'
      setRolado({ total: r.total, d20: r.d20, resultado, pendente: resp.ataque })
      setEstado(resp.acertou ? 'livre' : 'feito')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível atacar.')
      setEstado('livre')
    }
  }

  function rolarDano() {
    const r = rolar(ataque!.dano, { rotulo: `${rotulo} (dano)`, critico: rolado?.resultado === 'critico' })
    if (r) setDano(r.total)
  }

  async function aplicar() {
    const n = Math.max(0, Math.trunc(dano ?? 0))
    setEstado('ocupado')
    setErro('')
    try {
      if (rolado?.pendente) await causarDano(rolado.pendente, n)
      setEstado('feito')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível aplicar o dano.')
      setEstado('livre')
    }
  }

  return (
    <Dialogo aberto={aberto} titulo={`Atacar com ${atacante.nome}`} aoFechar={aoFechar}>
      <div className="ataque-alvo">
        <label className="campo">
          <span className="rotulo">Ataque</span>
          <select value={qual} disabled={!!rolado} onChange={(e) => setQual(Number(e.target.value))}>
            {ataques.map((a, i) => (
              <option key={i} value={i}>
                {a.nome} ({sinal(a.bonus)}
                {a.dano ? ` · ${a.dano}` : ''})
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span className="rotulo">Alvo</span>
          <select value={alvo.p.id} disabled={!!rolado} onChange={(e) => setAlvoId(e.target.value)}>
            {alvos.map((a) => (
              <option key={a.p.id} value={a.p.id}>
                {a.p.nome}
              </option>
            ))}
          </select>
        </label>

        {!rolado ? (
          <>
            <div className="segmentos" role="group" aria-label="Vantagem">
              {(['desvantagem', 'normal', 'vantagem'] as const).map((m) => (
                <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)}>
                  {m === 'normal' ? 'Normal' : m === 'vantagem' ? 'Vantagem' : 'Desvantagem'}
                </button>
              ))}
            </div>
            <button type="button" className="botao botao--primario" disabled={estado === 'ocupado'} onClick={() => void rolarAtaque()}>
              <Icone nome="d20" />
              Rolar ataque ({sinal(ataque.bonus)})
            </button>
          </>
        ) : (
          <div className="ataque-alvo__resultado" role="status">
            <p>
              <strong className="numeros">{rolado.total}</strong>
              {' · '}
              <strong className={acertou ? 'ataque-alvo__acerto' : 'ataque-alvo__erro'}>{TEXTO[rolado.resultado]}</strong>
            </p>
            {acertou && estado !== 'feito' && (
              <>
                {ataque.dano && dano === null ? (
                  <button type="button" className="botao botao--primario" onClick={rolarDano}>
                    <Icone nome="d20" />
                    Rolar dano ({ataque.dano}
                    {rolado.resultado === 'critico' ? ', crítico' : ''})
                  </button>
                ) : (
                  <>
                    <label className="campo">
                      <span className="rotulo">Dano{ataque.tipo ? ` (${ataque.tipo})` : ''}</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={dano ?? 0}
                        onChange={(e) => setDano(Math.max(0, Math.trunc(Number(e.target.value) || 0)))}
                      />
                    </label>
                    <button type="button" className="botao botao--primario" disabled={estado === 'ocupado'} onClick={() => void aplicar()}>
                      <Icone nome="espada" />
                      Aplicar {dano ?? 0} de dano em {alvo.p.nome}
                    </button>
                  </>
                )}
              </>
            )}
            {estado === 'feito' && acertou && <p className="suave">Dano aplicado.</p>}
          </div>
        )}
        {erro && (
          <p className="aviso" role="alert">
            {erro}
          </p>
        )}
        {rolado && (estado === 'feito' || !acertou) && (
          <div className="acoes">
            <button type="button" className="botao" onClick={() => (setRolado(null), setDano(null), setEstado('livre'))}>
              Outro ataque
            </button>
            <button type="button" className="botao botao--fantasma" onClick={aoFechar}>
              Fechar
            </button>
          </div>
        )}
      </div>
    </Dialogo>
  )
}
