/**
 * Ataque do mestre: os dados rolam na mesa, então aqui ele só diz como a criatura atacou, quem foi acertado e quanto
 * de dano saiu. A resistência, a vulnerabilidade e a imunidade dos monstros entram sozinhas. Rolar o dano pelo app
 * continua possível, para quem quiser.
 */
import { useState } from 'react'
import type { AtaqueDeCombate } from '../../../combate/ataques'
import { danoComEfeito, efeitoDoDano, NOME_DO_EFEITO } from '../../../combate/dano'
import { registrarAtaqueDoMestre, type Participante } from '../../../nuvem/combate'
import { sinal } from '../../../rolagem/rolagem'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { useRolador } from '../../componentes/Rolador'
import type { AlvoDeArea } from './DanoEmArea'

interface Props {
  aberto: boolean
  aoFechar: () => void
  atacante: Participante
  /** Os ataques do bloco do monstro ou da ficha; vazio quando não há (aliado sem ficha). */
  ataques: AtaqueDeCombate[]
  alvos: AlvoDeArea[]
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
  const [critico, setCritico] = useState(false)
  const [magico, setMagico] = useState(false)
  const [escolhidos, setEscolhidos] = useState<Set<string>>(new Set())
  const [abertoAntes, setAbertoAntes] = useState(false)

  // Cada vez que abre é um ataque novo.
  if (aberto !== abertoAntes) {
    setAbertoAntes(aberto)
    if (aberto) {
      const primeiro = ataques.length ? 0 : OUTRO
      setQual(primeiro)
      setNomeLivre('')
      setTipo(tipoUnico(ataques[0]))
      setDano(0)
      setCritico(false)
      setMagico(false)
      setEscolhidos(new Set())
    }
  }

  const ataque = qual === OUTRO ? undefined : ataques[qual]
  const arma = ataque ? ataque.nome : nomeLivre.trim() || 'Ataque'

  const escolherAtaque = (i: number) => {
    setQual(i)
    setTipo(i === OUTRO ? '' : tipoUnico(ataques[i]))
  }
  const alternar = (id: string) => {
    const novo = new Set(escolhidos)
    if (novo.has(id)) novo.delete(id)
    else novo.add(id)
    setEscolhidos(novo)
  }

  const calculos = alvos
    .filter((a) => escolhidos.has(a.p.id))
    .map((a) => {
      const efeito = a.monstro ? efeitoDoDano(a.monstro, tipo, magico) : null
      return { ...a, efeito, n: danoComEfeito(dano, efeito) }
    })
  const temCondicional = calculos.some((c) => c.monstro && /não mágic|armas? não/i.test(`${c.monstro.resistencias} ${c.monstro.imunidades} ${c.monstro.vulnerabilidades}`))

  const rolarNoApp = () => {
    if (!ataque?.dano) return
    const r = rolar(ataque.dano, { rotulo: `${atacante.nome}: ${arma} (dano)`, critico })
    if (r) setDano(Math.max(0, r.total))
  }

  const aplicarTudo = () => {
    const lista = calculos
    aoFechar()
    acao(async () => {
      for (const c of lista) {
        if (c.n > 0) await aplicar(c.p, c.n)
        // O histórico é um extra: se falhar, o dano já valeu.
        await registrarAtaqueDoMestre(atacante.id, c.p.id, arma, true, c.n).catch(() => undefined)
      }
    })
  }

  return (
    <Dialogo
      aberto={aberto}
      titulo={`Atacar com ${atacante.nome}`}
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="button" className="botao botao--primario" disabled={calculos.length === 0 || dano <= 0} onClick={aplicarTudo}>
            <Icone nome="espada" />
            Aplicar em {calculos.length || 'ninguém'}
          </button>
        </>
      }
    >
      <div className="dano-area">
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
        {qual === OUTRO && (
          <label className="campo">
            <span className="rotulo">Nome do ataque</span>
            <input value={nomeLivre} onChange={(e) => setNomeLivre(e.target.value)} placeholder="Ataque" />
          </label>
        )}
        <label className="campo">
          <span className="rotulo">Tipo de dano</span>
          <input list="tipos-de-dano-ataque" value={tipo} onChange={(e) => setTipo(e.target.value)} placeholder="opcional" />
          <datalist id="tipos-de-dano-ataque">
            {TIPOS.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </label>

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
            {ataque?.dano && (
              <button type="button" className="botao" onClick={rolarNoApp}>
                <Icone nome="d20" />
                Rolar {ataque.dano}
              </button>
            )}
          </span>
        </div>
        {ataque?.dano && (
          <label className="alternar">
            <input type="checkbox" checked={critico} onChange={(e) => setCritico(e.target.checked)} />
            Crítico (ao rolar aqui, os dados dobram)
          </label>
        )}
        {temCondicional && (
          <label className="alternar">
            <input type="checkbox" checked={magico} onChange={(e) => setMagico(e.target.checked)} />
            Ataque mágico
          </label>
        )}

        <fieldset className="dano-area__alvos">
          <legend className="rotulo">Quem foi acertado</legend>
          {alvos.length === 0 && <p className="suave">Ninguém mais no combate.</p>}
          <ul>
            {alvos.map((a) => {
              const c = calculos.find((x) => x.p.id === a.p.id)
              return (
                <li key={a.p.id}>
                  <label className="alternar">
                    <input type="checkbox" checked={escolhidos.has(a.p.id)} onChange={() => alternar(a.p.id)} />
                    {a.p.nome}
                  </label>
                  {c && (
                    <span className="suave numeros">
                      {c.n} de dano{c.efeito ? ` (${NOME_DO_EFEITO[c.efeito]} a ${tipo})` : ''}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </fieldset>
      </div>
    </Dialogo>
  )
}
