/**
 * Dano em área (só o mestre): um dano, vários alvos. Quem passa na salvaguarda toma metade; a resistência, a vulnerabilidade
 * e a imunidade dos monstros entram sozinhas (a área é de magia ou de sopro, então vale como ataque mágico).
 */
import { useState } from 'react'
import { danoComEfeito, danoDaSalvaguarda, efeitoDoDano, NOME_DO_EFEITO } from '../../../combate/dano'
import type { Participante } from '../../../nuvem/combate'
import type { Monstro } from '../../../regras/dnd5e/dados/monstros/tipos'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { useRolador } from '../../componentes/Rolador'

export interface AlvoDeArea {
  p: Participante
  monstro: Monstro | null
}

interface Props {
  aberto: boolean
  aoFechar: () => void
  alvos: AlvoDeArea[]
  /** Tira a vida de um alvo; devolve quando terminar de gravar. */
  aplicar: (alvo: Participante, dano: number) => Promise<void>
  /** Roda a gravação com a trava de toques repetidos da tela. */
  acao: (f: () => Promise<unknown>) => void
}

const TIPOS = [
  'ácido',
  'contundente',
  'cortante',
  'elétrico',
  'fogo',
  'frio',
  'necrótico',
  'perfurante',
  'psíquico',
  'radiante',
  'trovejante',
  'veneno',
  'energético',
]

export function DialogoDeArea({ aberto, aoFechar, alvos, aplicar, acao }: Props) {
  const { rolar } = useRolador()
  const [expressao, setExpressao] = useState('')
  const [dano, setDano] = useState(0)
  const [tipo, setTipo] = useState('')
  const [escolhidos, setEscolhidos] = useState<Set<string>>(new Set())
  const [passaram, setPassaram] = useState<Set<string>>(new Set())

  const alternar = (conjunto: Set<string>, id: string, mudar: (s: Set<string>) => void) => {
    const novo = new Set(conjunto)
    if (novo.has(id)) novo.delete(id)
    else novo.add(id)
    mudar(novo)
  }

  const calculos = alvos
    .filter((a) => escolhidos.has(a.p.id))
    .map((a) => {
      const efeito = a.monstro ? efeitoDoDano(a.monstro, tipo, true) : null
      const n = danoComEfeito(danoDaSalvaguarda(dano, passaram.has(a.p.id)), efeito)
      return { ...a, efeito, n }
    })

  const rolarDano = () => {
    const r = rolar(expressao.replace(/\s+/g, ''), { rotulo: `Dano em área${tipo ? ` (${tipo})` : ''}`, secreta: true })
    if (r) setDano(Math.max(0, r.total))
  }

  const aplicarTudo = () => {
    const lista = calculos.filter((c) => c.n > 0)
    aoFechar()
    setEscolhidos(new Set())
    setPassaram(new Set())
    if (lista.length)
      acao(async () => {
        for (const c of lista) await aplicar(c.p, c.n)
      })
  }

  return (
    <Dialogo
      aberto={aberto}
      titulo="Dano em área"
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="button" className="botao botao--primario" disabled={!calculos.some((c) => c.n > 0)} onClick={aplicarTudo}>
            <Icone nome="area" />
            Aplicar em {calculos.filter((c) => c.n > 0).length || 'ninguém'}
          </button>
        </>
      }
    >
      <div className="dano-area">
        <div className="campo">
          <label className="rotulo" htmlFor="expressao-de-dano-em-area">
            Dano (ex.: 8d6)
          </label>
          <span className="dano-area__rolar">
            <input id="expressao-de-dano-em-area" value={expressao} onChange={(e) => setExpressao(e.target.value)} placeholder="8d6" spellCheck={false} />
            <button type="button" className="botao" disabled={!expressao.trim()} onClick={rolarDano}>
              <Icone nome="d20" />
              Rolar
            </button>
          </span>
        </div>
        <label className="campo">
          <span className="rotulo">Dano total</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={dano}
            onChange={(e) => setDano(Math.max(0, Math.trunc(Number(e.target.value) || 0)))}
          />
        </label>
        <label className="campo">
          <span className="rotulo">Tipo de dano</span>
          <input list="tipos-de-dano-area" value={tipo} onChange={(e) => setTipo(e.target.value)} placeholder="opcional" />
          <datalist id="tipos-de-dano-area">
            {TIPOS.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </label>

        <fieldset className="dano-area__alvos">
          <legend className="rotulo">Alvos</legend>
          {alvos.length === 0 && <p className="suave">Ninguém no combate.</p>}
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
      </div>
    </Dialogo>
  )
}
