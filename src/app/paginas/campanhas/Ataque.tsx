/** O ataque da ficha que corresponde ao escolhido (na Forma Selvagem, o da fera, sem atributo nem arma). */
function ataqueNaFicha(ficha: Personagem, f: ReturnType<typeof calcularFicha>, qual: number, a: AtaqueDeCombate): Ataque | undefined {
  if (!ficha.estado.forma) return f.ataques[qual]
  return {
    uid: `fera-${qual}`,
    nome: a.nome,
    bonusAtaque: a.bonus,
    dano: a.dano,
    danoVersatil: null,
    tipoDano: a.tipo,
    proficiente: true,
    atributo: 'for',
    alcance: '',
    propriedades: [],
    furtivo: false,
  }
}

/**
 * Ataque do jogador contra um monstro: escolhe o ataque e o alvo, rola contra a CA e manda o dano.
 * O banco confere a CA secreta do monstro e recebe o dano do acerto (uma vez). O mestre ataca por outro
 * caminho (DanoDoAtaque): os dados rolam na mesa e ele só informa o dano.
 */
import { useEffect, useState } from 'react'
import { type AtaqueDeCombate, type Resultado } from '../../../combate/ataques'
import { efeitoDasCondicoesDoAlvo } from '../../../combate/condicoesDoAlvo'
import { calcularFicha, type Ataque } from '../../../regras/dnd5e/motor/ficha'
import type { Personagem } from '../../../regras/dnd5e/tipos'
import { useOpcoesDoAtaque } from '../ficha/blocos/opcoesDoAtaque'
import { atacarMonstro, causarDano, condicoesDoAlvo, type Participante } from '../../../nuvem/combate'
import { modoDeD20 } from '../../../regras/dnd5e/motor/vantagens'
import { sinal, type Modo } from '../../../rolagem/rolagem'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { useRolador } from '../../componentes/Rolador'
import { personagens } from '../../estado'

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
  /** A ficha de quem ataca, quando é o jogador: o ataque soma o mesmo que a janela da ficha. */
  ficha?: Personagem | null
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

export function DialogoAtaque({ aberto, aoFechar, atacante, ataques, alvos, margemCritico = 20, ficha }: Props) {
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
  const f = ficha ? calcularFicha(ficha) : null
  const fera = !!ficha?.estado.forma
  const daFicha = aberto && ficha && f && ataque ? (ataqueNaFicha(ficha, f, ataques[qual] ? qual : 0, ataque) ?? null) : null
  // O que o alvo está sofrendo muda o ataque (caído, atordoado…). Sem resposta do banco, nada muda.
  const alvoEscolhido = (alvos.find((a) => a.p.id === alvoId) ?? alvos[0])?.p.id
  const [doAlvo, setDoAlvo] = useState<{ id: string; condicoes: string[] }>({ id: '', condicoes: [] })
  useEffect(() => {
    if (!aberto || !alvoEscolhido) return
    let vale = true
    condicoesDoAlvo(alvoEscolhido)
      .then((condicoes) => vale && setDoAlvo({ id: alvoEscolhido, condicoes }))
      .catch(() => vale && setDoAlvo({ id: '', condicoes: [] }))
    return () => {
      vale = false
    }
  }, [aberto, alvoEscolhido])
  const efeitoNoAlvo = efeitoDasCondicoesDoAlvo(doAlvo.id === alvoEscolhido ? doAlvo.condicoes : [], daFicha ? !daFicha.aDistancia : null)
  const motivosDoAlvo = [
    efeitoNoAlvo.vantagem.length ? `Vantagem: ${efeitoNoAlvo.vantagem.join(', ')}.` : '',
    efeitoNoAlvo.desvantagem.length ? `Desvantagem: ${efeitoNoAlvo.desvantagem.join(', ')}.` : '',
    efeitoNoAlvo.acertoCritico ? 'Acerto é crítico.' : '',
  ]
    .filter(Boolean)
    .join(' ')
  const opcoes = useOpcoesDoAtaque({
    ataque: daFicha,
    furtivo: fera ? null : (f?.ataqueFurtivo ?? null),
    assassino: ficha?.subclasseId === 'assassino' && ficha.nivel >= 3,
    // A armadura do druida não atrapalha a fera: ficam só as desvantagens que valem para qualquer atributo.
    desvantagens: [
      ...(f?.desvantagens ?? []).filter((d) => !fera || !d.atributos),
      ...efeitoNoAlvo.desvantagem.map((origem) => ({ em: 'ataque' as const, origem })),
    ],
    extras: f?.dadosExtras ?? [],
    danosExtras: fera ? [] : (f?.danosExtras ?? []),
    dicas: fera ? [] : (f?.dicasDeAtaque ?? []),
    vantagemDe: [...(f?.vantagemNosAtaques ?? []), ...efeitoNoAlvo.vantagem],
    p: ficha ?? null,
    espacos: f?.conjuracao?.espacos ?? [],
    atualizar: (novo) => void personagens.salvar(novo),
    criticoNaMao: false,
    sortudo: f?.sortudo,
  })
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
    const j = opcoes.jogada()
    const r = j ? rolar(j.expressao, { rotulo: `${rotulo}${j.sufixo}`, modo: j.modo, sortudo: j.sortudo }) : rolar(`1d20${sinal(ataque!.bonus)}`, {
          rotulo,
          modo: modoDeD20(modo, efeitoNoAlvo.vantagem.length > 0, efeitoNoAlvo.desvantagem.length > 0),
          sortudo: f?.sortudo,
        })
    if (!r) return
    setEstado('ocupado')
    try {
      const resp = await atacarMonstro(atacante.id, alvo!.p.id, arma, r.total, r.d20 ?? 0)
      const resultado: Resultado = resp.acertou
        ? opcoes.surpreso || efeitoNoAlvo.acertoCritico || (r.d20 ?? 0) >= margemCritico
          ? 'critico'
          : 'acerto'
        : r.d20 === 1
          ? 'falha-critica'
          : 'erro'
      setRolado({ total: r.total, d20: r.d20, resultado, pendente: resp.ataque })
      setEstado(resp.acertou ? 'livre' : 'feito')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível atacar.')
      setEstado('livre')
    }
  }

  function rolarDano() {
    const d = opcoes.dano()
    const r = rolar(d?.expressao ?? ataque!.dano, { rotulo: `${rotulo} (dano)${d?.sufixo ?? ''}`, critico: rolado?.resultado === 'critico', extraNoCritico: d?.extraNoCritico, dadosDaArma: d?.dadosDaArma })
    if (!r) return
    setDano(r.total)
    d?.gastar()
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

        {motivosDoAlvo && (
          <p className="nota" role="status">
            {motivosDoAlvo}
          </p>
        )}

        {!rolado ? (
          <>
            {daFicha ? (
              opcoes.lista('antes')
            ) : (
              <div className="segmentos" role="group" aria-label="Vantagem">
                {(['desvantagem', 'normal', 'vantagem'] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)}>
                    {m === 'normal' ? 'Normal' : m === 'vantagem' ? 'Vantagem' : 'Desvantagem'}
                  </button>
                ))}
              </div>
            )}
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
                  <>
                    {daFicha && opcoes.lista('depois')}
                    <button type="button" className="botao botao--primario" onClick={rolarDano}>
                      <Icone nome="d20" />
                      Rolar dano ({opcoes.dano()?.expressao ?? ataque.dano}
                      {rolado.resultado === 'critico' ? ', crítico' : ''})
                    </button>
                  </>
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
