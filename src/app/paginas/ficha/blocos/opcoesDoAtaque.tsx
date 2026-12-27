import { edicaoDaFicha } from '../../../../regras/dnd5e/edicoes'
/**
 * O que a pessoa marca num ataque (vantagem, condições, Ataque Furtivo, Destruição Divina, talentos…) e a conta que sai disso.
 * A janela de ataque da ficha e a do combate da campanha usam a mesma, para os dois darem o mesmo resultado.
 */
import { useState, type ReactNode } from 'react'
import type { Ataque } from '../../../../regras/dnd5e/motor/ficha'
import { desvantagensPara, modoDeD20, type DesvantagemAtiva } from '../../../../regras/dnd5e/motor/vantagens'
import { expressaoTeste, sinal, type Modo } from '../../../../rolagem/rolagem'
import { comExtrasDeD20, type ExtraDeD20 } from '../../../../regras/dnd5e/motor/efeitosAtivos'
import { useRolador } from '../../../componentes/Rolador'
import { gastarEspaco } from '../../../../regras/dnd5e/motor/progressao'
import { dadosDaDestruicao, dicasDoAtaque, efeitoServeAoAtaque, type DanoExtra } from '../../../../regras/dnd5e/motor/habilidadesDeCombate'
import type { DicaDeAtaque, Personagem } from '../../../../regras/dnd5e/tipos'

const chaveDe = (d: DesvantagemAtiva) => `${d.origem}|${d.contra}`

/** `antes` da jogada de acerto, `depois` dela (o que muda o dano) ou tudo junto, como na ficha. */
export type FaseDoAtaque = 'antes' | 'depois' | 'tudo'

export interface EntradaDoAtaque {
  ataque: Ataque | null
  furtivo: string | null
  assassino: boolean
  desvantagens: DesvantagemAtiva[]
  extras: ExtraDeD20[]
  danosExtras: DanoExtra[]
  dicas: DicaDeAtaque[]
  vantagemDe: string[]
  p: Personagem | null
  espacos: number[]
  atualizar: (novo: Personagem) => void
  /** Na campanha quem diz se foi crítico é o resultado do ataque, não uma caixa marcada. */
  criticoNaMao?: boolean
  /** Sortudo do halfling. */
  sortudo?: boolean
}

export function useOpcoesDoAtaque({
  ataque,
  furtivo,
  assassino,
  desvantagens,
  extras,
  danosExtras: todosOsDanosExtras,
  dicas,
  vantagemDe,
  p,
  espacos,
  atualizar,
  criticoNaMao = true,
  sortudo,
}: EntradaDoAtaque) {
  const { modo: modoGlobal } = useRolador()
  const [modo, setModo] = useState<Modo>('normal')
  const [comFurtivo, setComFurtivo] = useState(false)
  const [naoAgiu, setNaoAgiu] = useState(false)
  const [surpreso, setSurpreso] = useState(false)
  const [critico, setCritico] = useState(false)
  const [duasMaos, setDuasMaos] = useState(false)
  const [aberto, setAberto] = useState<string | null>(null)
  const [condMarcadas, setCondMarcadas] = useState<string[]>([])
  const [extrasMarcados, setExtrasMarcados] = useState<string[]>([])
  const [espacoDaDestruicao, setEspacoDaDestruicao] = useState(1)
  const [contraEspecial, setContraEspecial] = useState(false)
  // Só os efeitos que cabem na arma deste ataque (Pesada, à distância…).
  const danosExtras = ataque
    ? todosOsDanosExtras.filter(
        // Destruição Divina de 2014 é de ataque com arma: não vale no desarmado.
        (d) => efeitoServeAoAtaque(ataque, d) && !(d.porEspaco && ataque.uid === 'desarmado' && p && edicaoDaFicha(p) === '2014'),
      )
    : []
  const dicasDoLivro = ataque ? dicasDoAtaque(ataque, dicas) : []

  // Cada ataque é uma situação nova: as opções voltam ao padrão sempre que a janela abre.
  if (ataque && aberto !== ataque.uid) {
    setAberto(ataque.uid)
    setModo(modoGlobal)
    setComFurtivo(false)
    setNaoAgiu(false)
    setSurpreso(false)
    setCritico(false)
    setDuasMaos(false)
    setCondMarcadas([])
    setExtrasMarcados(todosOsDanosExtras.filter((d) => d.marcado).map((d) => d.id))
    setEspacoDaDestruicao(1)
    setContraEspecial(false)
  }
  if (!ataque && aberto) setAberto(null)

  const doAtaque = desvantagensPara(desvantagens, { em: 'ataque', atributo: ataque?.atributo })
  if (ataque?.desvantagem) doAtaque.sempre.push({ em: 'ataque', origem: ataque.desvantagem })
  const desvAplicadas = [...doAtaque.sempre, ...doAtaque.condicionais.filter((d) => condMarcadas.includes(chaveDe(d)))]
  const modoFinal: Modo = modoDeD20(modo, naoAgiu || vantagemDe.length > 0, desvAplicadas.length > 0)
  const ehCritico = critico || surpreso
  const podeFurtivo = !!furtivo && !!ataque?.furtivo

  const livres = (n: number) => (espacos[n - 1] ?? 0) - (p?.estado.espacosGastos[n - 1] ?? 0)
  /** Os círculos com espaço livre para o efeito, e o que vale: o escolhido ou, se ele acabou, o primeiro livre. */
  const circulos = (d: DanoExtra) => {
    const niveis = d.porEspaco
      ? espacos.map((_, i) => i + 1).filter((n) => n >= d.porEspaco!.minimo && n <= d.porEspaco!.maximo && livres(n) > 0)
      : []
    return { niveis, escolhido: niveis.includes(espacoDaDestruicao) ? espacoDaDestruicao : niveis[0] }
  }

  const lista = (fase: FaseDoAtaque): ReactNode => {
    const antes = fase !== 'depois'
    const depois = fase !== 'antes'
    return ataque ? (
      <>
        {antes && (
          <div className="campo">
            <span className="rotulo">Jogada de ataque</span>
            <div className="segmentos" role="group" aria-label="Vantagem">
              {(['desvantagem', 'normal', 'vantagem'] as const).map((m) => (
                <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)}>
                  {m === 'normal' ? 'Normal' : m === 'vantagem' ? 'Vantagem' : 'Desvantagem'}
                </button>
              ))}
            </div>
            {vantagemDe.length > 0 && <span className="suave">Vantagem: {vantagemDe.join(', ')}</span>}
            {doAtaque.sempre.length > 0 && (
              <span className="suave">Desvantagem: {[...new Set(doAtaque.sempre.map((d) => d.origem))].join(', ')}</span>
            )}
          </div>
        )}

        <div className="lista-opcoes">
          {antes &&
            doAtaque.condicionais.map((d) => (
              <label key={chaveDe(d)} className="opcao">
                <input
                  type="checkbox"
                  checked={condMarcadas.includes(chaveDe(d))}
                  onChange={(e) => setCondMarcadas((m) => (e.target.checked ? [...m, chaveDe(d)] : m.filter((x) => x !== chaveDe(d))))}
                />
                <span className="opcao__texto">
                  <span className="opcao__titulo">Desvantagem: {d.contra}</span>
                  <span className="opcao__detalhe">{d.origem}</span>
                </span>
              </label>
            ))}
          {antes && assassino && (
            <>
              <label className="opcao">
                <input type="checkbox" checked={naoAgiu} onChange={(e) => setNaoAgiu(e.target.checked)} />
                <span className="opcao__texto">
                  <span className="opcao__titulo">Alvo ainda não agiu</span>
                  <span className="opcao__detalhe">Assassinar: vantagem no ataque.</span>
                </span>
              </label>
              <label className="opcao">
                <input type="checkbox" checked={surpreso} onChange={(e) => setSurpreso(e.target.checked)} />
                <span className="opcao__texto">
                  <span className="opcao__titulo">Alvo surpreso</span>
                  <span className="opcao__detalhe">Assassinar: se acertar, é crítico.</span>
                </span>
              </label>
            </>
          )}
          {depois && podeFurtivo && (
            <label className="opcao">
              <input type="checkbox" checked={comFurtivo} onChange={(e) => setComFurtivo(e.target.checked)} />
              <span className="opcao__texto">
                <span className="opcao__titulo numeros">Ataque Furtivo (+{furtivo})</span>
                <span className="opcao__detalhe">Uma vez por turno, com vantagem ou com aliado a 1,5 m do alvo.</span>
              </span>
            </label>
          )}
          {depois && ataque.danoVersatil && (
            <label className="opcao">
              <input type="checkbox" checked={duasMaos} onChange={(e) => setDuasMaos(e.target.checked)} />
              <span className="opcao__texto">
                <span className="opcao__titulo">Usar com duas mãos ({ataque.danoVersatil})</span>
              </span>
            </label>
          )}
          {danosExtras
            .filter((d) => (d.ataque ? antes : depois)) // a troca de acerto por dano se marca antes de rolar
            .map((d) => {
              const marcado = extrasMarcados.includes(d.id)
              const { niveis, escolhido } = circulos(d)
              const semEspaco = !!d.porEspaco && niveis.length === 0
              return (
                <div key={d.id}>
                  <label className="opcao">
                    <input
                      type="checkbox"
                      checked={marcado}
                      disabled={semEspaco}
                      onChange={(e) => setExtrasMarcados((m) => (e.target.checked ? [...m, d.id] : m.filter((x) => x !== d.id)))}
                    />
                    <span className="opcao__texto">
                      <span className="opcao__titulo numeros">
                        {d.nome} ({d.ataque ? `${sinal(d.ataque)} no ataque, ` : ''}+
                        {d.porEspaco ? `${dadosDaDestruicao(escolhido ?? 1, d.porEspaco)}d8` : d.expressao})
                      </span>
                      <span className="opcao__detalhe">{semEspaco ? 'Sem espaço de magia livre.' : d.detalhe}</span>
                    </span>
                  </label>
                  {marcado && d.porEspaco && niveis.length > 0 && (
                    <label className="campo">
                      <span className="rotulo">Espaço de magia gasto</span>
                      <select value={escolhido} onChange={(e) => setEspacoDaDestruicao(Number(e.target.value))}>
                        {niveis.map((n) => (
                          <option key={n} value={n}>
                            {n}º nível
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {marcado && d.contra && (
                    <label className="opcao">
                      <input type="checkbox" checked={contraEspecial} onChange={(e) => setContraEspecial(e.target.checked)} />
                      <span className="opcao__texto">
                        <span className="opcao__titulo">
                          {d.contra.rotulo} (+{d.contra.expressao})
                        </span>
                      </span>
                    </label>
                  )}
                </div>
              )
            })}
          {depois &&
            dicasDoLivro.map((d) => (
              <p key={d.nome} className="suave dica-de-ataque">
                <strong>{d.nome}.</strong> {d.detalhe}
              </p>
            ))}
          {depois && criticoNaMao && !surpreso && (
            <label className="opcao">
              <input type="checkbox" checked={critico} onChange={(e) => setCritico(e.target.checked)} />
              <span className="opcao__texto">
                <span className="opcao__titulo">Acerto crítico</span>
                <span className="opcao__detalhe">Dobra os dados de dano (LdJ p. 198).</span>
              </span>
            </label>
          )}
        </div>
      </>
    ) : null
  }

  /** A jogada de acerto: a expressão, o modo do d20 e o que entrou nela, para o nome da rolagem. */
  const jogada = () => {
    if (!ataque) return null
    const trocas = danosExtras.filter((d) => d.ataque && extrasMarcados.includes(d.id))
    const redutor = trocas.reduce((n, d) => n + d.ataque!, 0)
    const extra = comExtrasDeD20(expressaoTeste(ataque.bonusAtaque + redutor), extras, 'ataque')
    return {
      expressao: extra.expressao,
      modo: modoFinal,
      sortudo,
      sufixo: `${trocas.length ? ` (${sinal(redutor)} ${trocas.map((d) => d.nome).join(', ')})` : ''}${extra.origens.length ? ` (+ ${extra.origens.join(', ')})` : ''}${desvAplicadas.length ? ` (${[...new Set(desvAplicadas.map((d) => d.origem))].join(', ')})` : ''}`,
    }
  }

  /** O dano: a expressão com os extras marcados e o que ele gasta (espaço de magia da Destruição Divina). */
  const dano = () => {
    if (!ataque) return null
    const base = duasMaos && ataque.danoVersatil ? ataque.danoVersatil : ataque.dano
    const usados = danosExtras.filter((d) => extrasMarcados.includes(d.id))
    let circuloGasto: number | undefined
    const partes = usados.flatMap((d) => {
      if (!d.porEspaco) return [d.expressao]
      const { escolhido } = circulos(d)
      if (!escolhido) return []
      circuloGasto = escolhido
      return [`${dadosDaDestruicao(escolhido, d.porEspaco)}d8${contraEspecial && d.contra ? `+${d.contra.expressao}` : ''}`]
    })
    const dado = /d\d+/.exec(base)?.[0]
    return {
      extraNoCritico: ataque.dadosNoCritico && dado ? `${ataque.dadosNoCritico}${dado}` : undefined,
      expressao: [comFurtivo && podeFurtivo ? `${base}+${furtivo}` : base, ...partes].join('+'),
      sufixo: `${comFurtivo && podeFurtivo ? ' + furtivo' : ''}${usados.length ? ` + ${usados.map((d) => d.nome).join(', ')}` : ''}`,
      critico: ehCritico,
      // Armas Grandes: a versátil só quando usada com as duas mãos.
      dadosDaArma: ataque.dadosDaArma ?? (duasMaos ? ataque.dadosComDuasMaos : undefined),
      gastar: () => {
        if (circuloGasto && p) atualizar(gastarEspaco(p, circuloGasto, 1))
      },
    }
  }

  return { lista, jogada, dano, ehCritico, surpreso, duasMaos }
}
