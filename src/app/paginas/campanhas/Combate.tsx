import { comInconsciencia } from '../../../regras/dnd5e/motor/progressao'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { aplicarAjustesPendentes } from '../../../combate/ponte'
import { ataquesDaFicha, ataquesDoMonstro } from '../../../combate/ataques'
import { cdDeConcentracao } from '../../../combate/dano'
import { textoDaEntrada } from '../../../combate/historico'
import { alternarConcentracao, definirDuracao, esquecer, fimDoTurno, gravarNotas, lerNotas, NOTAS_VAZIAS, type Notas } from '../../../combate/notas'
import {
  ajustarVidaLivre,
  ajustarVidaSimples,
  aplicarDeltas,
  comCondicao,
  condicoesDaFicha,
  ehAliadoCriatura,
  nomesNumerados,
  ehInimigo,
  resumoDoPersonagem,
  vidaDaFichaLivre,
  type Vida,
} from '../../../combate/regras'
import { miniatura } from '../../../imagem/retrato'
import { lerFichaDaMesa, mesaDaCampanha, type FichaDaMesa, type MinhaCampanha } from '../../../nuvem/campanhas'
import { usuarioAtual } from '../../../nuvem/nuvem'
import {
  adicionarAliados,
  adicionarJogadores,
  adicionarMonstros,
  alterarVidaDoJogador,
  alterarParticipante,
  alterarSegredo,
  atualizarMeuParticipante,
  carregarCombate,
  encerrarCombate,
  novoCombate,
  ouvirCombate,
  passarTurno,
  pedirAjuste,
  pedirAjusteDeCondicao,
  removerParticipante,
  marcarMorteNaMesa,
  voltarTurno,
  trazerDeVolta as trazerDeVoltaNaMesa,
  type Entrada,
  type EstadoDoCombate,
  type NovaLinhaJogador,
  type Participante,
  type Segredo,
} from '../../../nuvem/combate'
import { CONDICOES } from '../../../regras/dnd5e/dados/condicoes'
import type { Monstro } from '../../../regras/dnd5e/dados/monstros/tipos'
import { MapaDoCombate } from './MapaDoCombate'
import { calcularFicha } from '../../../regras/dnd5e/motor/ficha'
import { caNaForma, vidaEmJogo } from '../../../regras/dnd5e/motor/formaSelvagem'
import { rolagemContraMorte } from '../../../regras/dnd5e/motor/testesDeVida'
import { marcarMorte, motivoDeCondicoes, motivoParaNaoAtacar, salvamentoContraMorte, situacaoDaMorte, trazerDeVolta } from '../../../regras/dnd5e/motor/progressao'
import type { Personagem } from '../../../regras/dnd5e/tipos'
import { rolar as rolarExpressao, sinal } from '../../../rolagem/rolagem'
import { livres, useFichasLivres, useModelos } from '../../../universal/armazenamento'
import { BlocoMonstro } from '../../componentes/BlocoMonstro'
import { Retrato } from '../../componentes/CampoRetrato'
import { RetratoDeMonstro } from '../../componentes/IconeDeMonstro'
import { tipoDoResumo } from '../../../regras/dnd5e/dados/monstros/busca'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { MenuDeAcoes } from '../../componentes/MenuDeAcoes'
import { useRolador } from '../../componentes/Rolador'
import { personagens, usePersonagens } from '../../estado'
import { SeletorDeMonstro } from '../bestiario/Bestiario'
import { DialogoAtaque, type Alvo } from './Ataque'
import { DialogoDoAtaque } from './DanoDoAtaque'
import { papelDe } from '../../../bestiario/papeis'
import { marcarNaLinha, monstroMorto, mortoNaLinha, testeNaLinha, type ResultadoDoTeste } from '../../../combate/morte'
import { xpDosDerrotados } from '../../../combate/xpDoCombate'
import { EncerrarComXp } from './EncerrarComXp'
import { DialogoDeEncontros } from './Encontros'
import { fichaOuNulo } from '../../util'

type Acao = (f: () => Promise<unknown>) => void

export function Combate({ c }: { c: MinhaCampanha }) {
  const [estado, setEstado] = useState<EstadoDoCombate | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [montando, setMontando] = useState(false)
  // Enquanto uma gravação não termina, os toques novos são ignorados (os botões não apagam, para não piscar a cada toque).
  const emAndamento = useRef(false)
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const { definirSecretaPorPadrao, rolar: rolarDado } = useRolador()
  const fichas = usePersonagens()
  const fichasLivres = useFichasLivres()
  const modelos = useModelos()
  const [areaAberta, setAreaAberta] = useState(false)
  const [avisos, setAvisos] = useState<AvisoDeConcentracao[]>([])
  // Notas do mestre (duração das condições, concentração): ficam neste aparelho, por combate.
  const combateId = estado?.combate?.id ?? null
  const [notas, setNotas] = useState<Notas>(NOTAS_VAZIAS)
  useEffect(() => {
    setNotas(combateId ? lerNotas(combateId) : NOTAS_VAZIAS)
  }, [combateId])
  const mudarNotas = useCallback(
    (f: (n: Notas) => Notas) => {
      setNotas((n) => {
        const novo = f(n)
        if (combateId) gravarNotas(combateId, novo)
        return novo
      })
    },
    [combateId],
  )
  // Pilha do "Desfazer": o que o mestre mudou (vida de um alvo ou troca de turno), a mais nova por último.
  const pilha = useRef<Passo[]>([])
  const [desfazivel, setDesfazivel] = useState<string | null>(null)
  const empilhar = useCallback((passo: Passo) => {
    pilha.current = [...pilha.current, passo].slice(-30)
    setDesfazivel(passo.dica)
  }, [])
  const registrarAntes = useCallback(
    (p: Participante, antes: Vida) => empilhar({ tipo: 'vida', id: p.id, antes, dica: `Volta a vida de ${p.nome} para antes da última mudança` }),
    [empilhar],
  )

  // No combate, as rolagens do mestre (botão Dados) são secretas; ao sair, voltam a ir para a mesa.
  useEffect(() => {
    if (!c.souMestre) return
    definirSecretaPorPadrao(true)
    return () => definirSecretaPorPadrao(false)
  }, [c.souMestre, definirSecretaPorPadrao])

  // Só o erro de carregar some quando o carregamento volta a dar certo. O erro de uma ação (gravar vida, passar o turno…)
  // fica na tela até a próxima ação começar: reler a nuvem logo depois da falha não pode apagá-lo.
  const erroDeCarga = useRef(false)
  const ultimaLeitura = useRef(0)
  const recarregar = useCallback(async (): Promise<boolean> => {
    // Leituras podem voltar fora de ordem: só vale a última que começou, senão uma resposta velha traz a vida de antes.
    const minha = ++ultimaLeitura.current
    try {
      const lido = await carregarCombate(c.id)
      if (minha !== ultimaLeitura.current) return false
      setEstado(lido)
      if (erroDeCarga.current) {
        erroDeCarga.current = false
        setErro('')
      }
      return true
    } catch (e) {
      erroDeCarga.current = true
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar o combate.')
      return false
    }
  }, [c.id])

  useEffect(() => {
    void recarregar()
    if (!c.souMestre) void aplicarAjustesPendentes()
    const parar = ouvirCombate(c.id, () => {
      clearTimeout(espera.current)
      espera.current = setTimeout(() => {
        void recarregar()
        if (!c.souMestre) void aplicarAjustesPendentes()
      }, 150)
    })
    return () => {
      clearTimeout(espera.current)
      parar()
    }
  }, [c.id, c.souMestre, recarregar])

  const acao: Acao = (f) => {
    // Quem aperta de novo antes de a gravação anterior voltar mexeria num valor velho: esse toque é ignorado.
    if (emAndamento.current) return
    emAndamento.current = true
    erroDeCarga.current = false
    setErro('')
    f()
      .catch((e) => setErro(e instanceof Error ? e.message : 'Algo deu errado.'))
      .finally(() => {
        emAndamento.current = false
        void recarregar()
      })
  }

  if (!estado)
    return <section className="bloco combate">{erro ? <p className="aviso">{erro}</p> : <p className="suave">Carregando o combate…</p>}</section>

  const cb = estado.combate
  if (!cb)
    return (
      <section className="bloco combate">
        <h2>Combate</h2>
        {erro && <p className="aviso">{erro}</p>}
        <p className="suave">Nenhum combate agora.</p>
        {c.souMestre && (
          <div>
            <button type="button" className="botao botao--primario" onClick={() => acao(() => novoCombate(c.id))}>
              <Icone nome="mais" />
              Novo combate
            </button>{' '}
            <button type="button" className="botao" onClick={() => setMontando(true)}>
              <Icone nome="mais" />
              Encontros
            </button>
            <DialogoDeEncontros
              aberto={montando}
              campanhaId={c.id}
              aoFechar={() => setMontando(false)}
              aoLevar={(criaturas, presentes) => {
                setMontando(false)
                // Sem combate ainda: abre um e leva o encontro para ele.
                acao(async () => {
                  await novoCombate(c.id)
                  const novo = await carregarCombate(c.id)
                  if (novo.combate) setAviso(await levarEncontroAoCombate(c.id, novo.combate.id, novo.participantes, criaturas, presentes))
                })
              }}
            />
          </div>
        )}
      </section>
    )

  const avisarDano = (p: Participante, dano: number, pvDepois: number) => {
    if (!notas.concentrando.includes(p.id) || dano <= 0) return
    if (pvDepois <= 0) {
      mudarNotas((n) => alternarConcentracao(n, p.id, false))
      setAvisos((a) => [...a, { id: Date.now() + Math.random(), quem: p.id, texto: `${p.nome} caiu e perdeu a concentração.`, cd: null, resultado: '' }])
      return
    }
    const cd = cdDeConcentracao(dano)
    setAvisos((a) => [...a, { id: Date.now() + Math.random(), quem: p.id, texto: `${p.nome} tomou ${dano} de dano: teste de Constituição para manter a concentração, CD ${cd}.`, cd, resultado: '' }])
  }
  const aplicarDano = async (alvo: Participante, n: number) => {
    const antes = vidaAtualDoAlvo(alvo, estado, fichas, fichasLivres, modelos)
    await danoComoMestre(alvo, n, estado, fichas, fichasLivres, modelos)
    if (!antes) return
    registrarAntes(alvo, antes)
    avisarDano(alvo, n, ajustarVidaSimples(antes, -n).pv)
  }
  const desfazer = () => {
    // Com uma gravação no ar a ação seria ignorada: o passo fica na pilha para o próximo toque.
    if (emAndamento.current) return
    const ultimo = pilha.current[pilha.current.length - 1]
    if (!ultimo) return
    pilha.current = pilha.current.slice(0, -1)
    setDesfazivel(pilha.current[pilha.current.length - 1]?.dica ?? null)
    const alvo = estado.participantes.find((x) => x.id === ultimo.id)
    if (ultimo.tipo === 'vida') {
      if (alvo) acao(() => restaurarVida(alvo, ultimo.antes, estado, fichas, fichasLivres, modelos))
      return
    }
    setAviso('')
    acao(async () => {
      if (alvo) {
        mudarNotas((n) => Object.entries(ultimo.duracoes).reduce((m, [cond, rodadas]) => definirDuracao(m, alvo.id, cond, rodadas), n))
        await mudarCondicoesComoMestre(alvo, ultimo.acabaram, true, estado, fichas)
      }
      await voltarTurno(cb.id, alvo ? alvo.id : null, ultimo.rodada)
    })
  }
  const rolarConcentracao = (a: AvisoDeConcentracao) => {
    const alvo = estado.participantes.find((x) => x.id === a.quem)
    const m = estado.segredos[a.quem]?.monstro
    const mod = m ? (m.salvaguardas.con ?? Math.floor((m.atributos.con - 10) / 2)) : 0
    const r = rolarDado(`1d20${sinal(mod)}`, { rotulo: `${alvo?.nome ?? 'Alvo'} · Concentração (CON)`, secreta: true })
    if (!r) return
    const ok = a.cd !== null && r.total >= a.cd
    setAvisos((l) =>
      l.map((x) => (x.id === a.id ? { ...x, resultado: `Tirou ${r.total}${m ? '' : ' (sem o modificador dele)'}: ${ok ? 'mantém a concentração.' : 'perde a concentração.'}` } : x)),
    )
    if (!ok && a.cd !== null && m) mudarNotas((n) => alternarConcentracao(n, a.quem, false))
  }
  const passarOTurno = () =>
    acao(async () => {
      const { notas: novas, acabaram } = fimDoTurno(notas, cb.vez)
      const quem = estado.participantes.find((x) => x.id === cb.vez)
      if (quem) await mudarCondicoesComoMestre(quem, acabaram, false, estado, fichas)
      if (novas !== notas) mudarNotas(() => novas)
      setAviso(quem && acabaram.length ? `${quem.nome}: ${acabaram.join(', ')} acabou.` : '')
      await passarTurno(estado)
      empilhar({
        tipo: 'turno',
        id: cb.vez,
        rodada: cb.rodada,
        duracoes: (cb.vez && notas.duracoes[cb.vez]) || {},
        acabaram,
        dica: quem ? `Volta o turno para ${quem.nome}` : 'Volta a troca de turno',
      })
    })

  return (
    <section className="bloco combate" aria-labelledby="t-combate">
      <div className="combate__cabeca">
        <h2 id="t-combate">
          Combate <span className="suave numeros">· Rodada {cb.rodada}</span>
        </h2>
        {c.souMestre && (
          <span className="combate__cabeca-acoes">
            <button
              type="button"
              className="botao botao--fantasma"
              disabled={!desfazivel}
              onClick={desfazer}
              title={desfazivel ?? 'Nada para desfazer'}
            >
              Desfazer
            </button>
          </span>
        )}
      </div>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      {aviso && (
        <p className="suave" role="status">
          {aviso}
        </p>
      )}
      {avisos.map((a) => (
        <p key={a.id} className="combate__concentracao" role="status">
          {a.texto} {a.resultado}
          {a.cd !== null && !a.resultado && (
            <button type="button" className="botao botao--fantasma" onClick={() => rolarConcentracao(a)}>
              <Icone nome="d20" />
              Rolar CON
            </button>
          )}
          <button type="button" className="botao botao--fantasma" onClick={() => setAvisos((l) => l.filter((x) => x.id !== a.id))}>
            Dispensar
          </button>
        </p>
      ))}
      {c.souMestre && <BarraDoMestre c={c} estado={estado} acao={acao} recarregar={recarregar} setAviso={setAviso} abrirArea={() => setAreaAberta(true)} />}
      {c.souMestre && (
        <DialogoDoAtaque
          aberto={areaAberta}
          aoFechar={() => setAreaAberta(false)}
          atacante={null}
          ataques={[]}
          acao={acao}
          aplicar={aplicarDano}
          alvos={estado.participantes
            .filter((x) => !monstroMorto(x, x.tipo === 'monstro' ? (estado.segredos[x.id] ?? null) : null))
            .map((x) => ({ p: x, monstro: estado.segredos[x.id]?.monstro ?? null, condicoes: estado.segredos[x.id]?.condicoes ?? x.condicoes }))}
        />
      )}

      {c.souMestre && (
        <button type="button" className="botao botao--primario combate__proximo" disabled={!estado.participantes.length} onClick={passarOTurno}>
          Próximo turno
          <Icone nome="avancar" />
        </button>
      )}
      <MapaDoCombate c={c} combateId={cb.id} vez={cb.vez} participantes={estado.participantes} segredos={estado.segredos} />
      {estado.participantes.length === 0 ? (
        <p className="suave">{c.souMestre ? 'Adicione os jogadores da mesa e os monstros.' : 'O mestre ainda está montando o combate.'}</p>
      ) : (
        <ol className="combate__lista">
          {estado.participantes.map((p) => (
            <Linha
              key={p.id}
              p={p}
              segredo={estado.segredos[p.id]}
              naVez={cb.vez === p.id}
              c={c}
              estado={estado}
              acao={acao}
              recarregar={recarregar}
              relatarErro={setErro}
              notas={notas}
              mudarNotas={mudarNotas}
              registrarAntes={registrarAntes}
              avisarDano={avisarDano}
              aplicarDano={aplicarDano}
            />
          ))}
        </ol>
      )}

      <Historico entradas={estado.historico} souMestre={c.souMestre} />
    </section>
  )
}

/** O mestre tira vida do alvo de um ataque, pelo mesmo caminho dos botões de vida. */
async function danoComoMestre(
  alvo: Participante,
  n: number,
  estado: EstadoDoCombate,
  fichas: Personagem[],
  fichasLivres: ReturnType<typeof useFichasLivres>,
  modelos: ReturnType<typeof useModelos>,
) {
  const minha = alvo.usuario !== null && alvo.usuario === usuarioAtual()
  const ficha = minha ? fichas.find((x) => x.id === alvo.personagem_id) : undefined
  if (ficha) return void personagens.salvar(aplicarDeltas(ficha, [-n]))
  const livre = minha ? fichasLivres.find((x) => x.id === alvo.personagem_id) : undefined
  const modelo = livre && modelos.find((m) => m.id === livre.modeloId)
  if (livre && modelo) return void livres.salvarFicha(ajustarVidaLivre(modelo, livre, -n))
  const s = estado.segredos[alvo.id]
  if (alvo.tipo === 'monstro' && s) {
    const v = ajustarVidaSimples({ pv: s.pv, pv_max: s.pv_max, pv_temp: s.pv_temp }, -n)
    return alterarSegredo(alvo.id, { pv: v.pv, pv_temp: v.pv_temp })
  }
  if (alvo.tipo === 'jogador' && alvo.pv !== null && alvo.pv_max !== null) {
    const v = ajustarVidaSimples({ pv: alvo.pv, pv_max: alvo.pv_max, pv_temp: alvo.pv_temp ?? 0 }, -n)
    // Aliado criado por mim não tem ficha: a vida é a da linha, direto (o canal de ajustes espera um aparelho de jogador).
    if (ehAliadoCriatura(alvo)) return alterarVidaDoJogador(alvo.id, { pv: v.pv, pv_temp: v.pv_temp })
    await pedirAjuste(alvo.id, -n)
    await alterarVidaDoJogador(alvo.id, { pv: v.pv, pv_temp: v.pv_temp })
  }
}

/** A vida do alvo agora, pelo mesmo caminho que `danoComoMestre` usa para gravar. */
function vidaAtualDoAlvo(
  alvo: Participante,
  estado: EstadoDoCombate,
  fichas: Personagem[],
  fichasLivres: ReturnType<typeof useFichasLivres>,
  modelos: ReturnType<typeof useModelos>,
): Vida | null {
  const minha = alvo.usuario !== null && alvo.usuario === usuarioAtual()
  const ficha = minha ? fichas.find((x) => x.id === alvo.personagem_id) : undefined
  const calculada = ficha ? fichaOuNulo(ficha) : null
  if (ficha && calculada) return vidaEmJogo(ficha, calculada.pvMaximo)
  const livre = minha ? fichasLivres.find((x) => x.id === alvo.personagem_id) : undefined
  const modelo = livre && modelos.find((m) => m.id === livre.modeloId)
  if (livre && modelo) {
    const v = vidaDaFichaLivre(modelo, livre)
    return v ? { pv: v.pv, pv_max: v.max, pv_temp: 0 } : null
  }
  const s = estado.segredos[alvo.id]
  if (alvo.tipo === 'monstro' && s) return { pv: s.pv, pv_max: s.pv_max, pv_temp: s.pv_temp }
  if (alvo.pv !== null && alvo.pv_max !== null) return { pv: alvo.pv, pv_max: alvo.pv_max, pv_temp: alvo.pv_temp ?? 0 }
  return null
}

/** Desfazer: devolve ao alvo a vida que ele tinha antes de uma mudança do mestre. */
async function restaurarVida(
  alvo: Participante,
  antes: Vida,
  estado: EstadoDoCombate,
  fichas: Personagem[],
  fichasLivres: ReturnType<typeof useFichasLivres>,
  modelos: ReturnType<typeof useModelos>,
) {
  const agora = vidaAtualDoAlvo(alvo, estado, fichas, fichasLivres, modelos)
  const minha = alvo.usuario !== null && alvo.usuario === usuarioAtual()
  const ficha = minha ? fichas.find((x) => x.id === alvo.personagem_id) : undefined
  if (ficha) {
    const condicoes = comInconsciencia(ficha.estado.condicoes, ficha.estado.pvAtual, antes.pv)
    return void personagens.salvar({ ...ficha, estado: { ...ficha.estado, pvAtual: antes.pv, pvTemporario: antes.pv_temp, condicoes } })
  }
  const livre = minha ? fichasLivres.find((x) => x.id === alvo.personagem_id) : undefined
  const modelo = livre && modelos.find((m) => m.id === livre.modeloId)
  if (livre && modelo) return void livres.salvarFicha(ajustarVidaLivre(modelo, livre, antes.pv - (agora?.pv ?? antes.pv)))
  if (alvo.tipo === 'monstro' && estado.segredos[alvo.id]) return alterarSegredo(alvo.id, { pv: antes.pv, pv_temp: antes.pv_temp })
  if (alvo.tipo === 'jogador') {
    if (ehAliadoCriatura(alvo)) return alterarVidaDoJogador(alvo.id, { pv: antes.pv, pv_temp: antes.pv_temp })
    if (agora && antes.pv !== agora.pv) await pedirAjuste(alvo.id, antes.pv - agora.pv)
    await alterarVidaDoJogador(alvo.id, { pv: antes.pv, pv_temp: antes.pv_temp })
  }
}

type Passo = { dica: string } & (
  | { tipo: 'vida'; id: string; antes: Vida }
  /** `id` e `rodada`: de quem era a vez antes; `duracoes` e `acabaram`: o tempo das condições dele. */
  | { tipo: 'turno'; id: string | null; rodada: number; duracoes: Record<string, number>; acabaram: string[] }
)

/** Liga ou tira condições de quem quer que seja (o mestre manda), pelo mesmo caminho do diálogo de condições. */
async function mudarCondicoesComoMestre(p: Participante, nomes: string[], ligar: boolean, estado: EstadoDoCombate, fichas: Personagem[]) {
  if (!nomes.length) return
  const mudar = (atuais: string[]) => (ligar ? [...new Set([...atuais, ...nomes])] : atuais.filter((x) => !nomes.includes(x)))
  const minha = p.usuario !== null && p.usuario === usuarioAtual() && p.personagem_id !== null
  const ficha = minha ? fichas.find((x) => x.id === p.personagem_id) : undefined
  if (ficha) return void personagens.salvar(nomes.reduce((f, nome) => comCondicao(f, nome, ligar), ficha))
  const s = estado.segredos[p.id]
  if (p.tipo === 'monstro' && s) return alterarSegredo(p.id, { condicoes: mudar(s.condicoes) })
  if (ehAliadoCriatura(p)) return alterarParticipante(p.id, { condicoes: mudar(p.condicoes) })
  if (p.tipo === 'jogador') {
    let atual = p
    for (const nome of nomes) {
      await pedirAjusteDeCondicao(atual, nome, ligar)
      atual = { ...atual, condicoes: ligar ? [...atual.condicoes, nome] : atual.condicoes.filter((x) => x !== nome) }
    }
  }
}

interface AvisoDeConcentracao {
  id: number
  quem: string
  texto: string
  /** null: só um aviso (perdeu a concentração ao cair), sem teste. */
  cd: number | null
  resultado: string
}

/** O que aconteceu no combate, mais novo primeiro (o banco escreve; o mestre vê também o que é segredo). */
function Historico({ entradas, souMestre }: { entradas: Entrada[]; souMestre: boolean }) {
  // Agrupa por rodada, na ordem em que chegaram (mais nova em cima).
  const grupos: { rodada: number; itens: Entrada[] }[] = []
  for (const e of entradas) {
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && ultimo.rodada === e.rodada) ultimo.itens.push(e)
    else grupos.push({ rodada: e.rodada, itens: [e] })
  }
  return (
    <details className="combate__historico">
      <summary>
        Histórico <span className="suave numeros">({entradas.length})</span>
      </summary>
      {entradas.length === 0 ? (
        <p className="suave">Nada ainda. Dano, cura, condições e turnos aparecem aqui.</p>
      ) : (
        grupos.map((g, i) => (
          <section key={i} className="combate__historico-rodada" aria-label={`Rodada ${g.rodada}`}>
            <h3 className="rotulo">Rodada {g.rodada}</h3>
            <ol>
              {g.itens
                .filter((e) => e.tipo !== 'rodada')
                .map((e) => (
                  <li key={e.id} className={`combate__entrada combate__entrada--${e.tipo}`}>
                    <span>{textoDaEntrada(e)}</span>
                    {souMestre && e.so_mestre && (
                      <span className="etiqueta" title="Os jogadores não veem esta linha">
                        só você
                      </span>
                    )}
                    <time className="suave numeros" dateTime={e.criado_em}>
                      {new Date(e.criado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </time>
                  </li>
                ))}
            </ol>
          </section>
        ))
      )}
    </details>
  )
}

/* ---------- Ferramentas do mestre ---------- */

/** Linha do combate a partir de uma ficha (de jogador ou do próprio mestre). */
async function linhaDaFicha(f: FichaDaMesa, usuario: string): Promise<NovaLinhaJogador & { ca: number }> {
  if (f.tipo === 'dnd5e') {
    const p = f.personagem
    const ficha = calcularFicha(p)
    return {
      personagem_id: p.id,
      usuario,
      nome: p.nome,
      resumo: resumoDoPersonagem(p),
      foto: p.retrato ? await miniatura(p.retrato).catch(() => null) : null,
      desempate: ficha.iniciativa,
      ...vidaEmJogo(p, ficha.pvMaximo),
      condicoes: condicoesDaFicha(p),
      ca: p.estado.forma ? caNaForma(p) : ficha.ca.valor,
    }
  }
  const v = vidaDaFichaLivre(f.modelo, f.ficha)
  return {
    personagem_id: f.ficha.id,
    usuario,
    nome: f.ficha.nome,
    resumo: `Personalizada · ${f.modelo.nome}`,
    foto: null,
    desempate: 0,
    pv: v?.pv ?? 0,
    pv_max: v?.max ?? 0,
    pv_temp: 0,
    ca: 10,
  }
}

/** Traz para o combate os jogadores da mesa com ficha na nuvem (só os de `soEstes`, se vier); devolve o aviso. */
async function trazerJogadoresDaMesa(campanhaId: string, combateId: string, participantes: Participante[], soEstes?: string[]) {
  const mesa = await mesaDaCampanha(campanhaId)
  const ja = new Set(participantes.map((p) => p.personagem_id))
  const linhas: NovaLinhaJogador[] = []
  let deFora = 0
  for (const m of mesa) {
    if (soEstes && !soEstes.includes(m.usuario)) continue
    if (!m.personagem_id) {
      deFora++
      continue
    }
    if (ja.has(m.personagem_id)) continue
    const f = await lerFichaDaMesa(m.personagem_id).catch(() => null)
    if (!f) {
      deFora++
      continue
    }
    linhas.push(await linhaDaFicha(f, m.usuario))
  }
  await adicionarJogadores(combateId, linhas)
  return [
    linhas.length ? `${linhas.length} ${linhas.length === 1 ? 'jogador entrou' : 'jogadores entraram'} no combate.` : 'Nenhum jogador novo para entrar.',
    deFora ? `${deFora} ${deFora === 1 ? 'jogador sem ficha na nuvem ficou de fora' : 'jogadores sem ficha na nuvem ficaram de fora'}.` : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/** Rola em segredo a iniciativa das criaturas que ainda não têm; devolve quantas rolou. */
async function rolarIniciativas(participantes: Participante[]) {
  const sem = participantes.filter((p) => (p.tipo === 'monstro' || ehAliadoCriatura(p)) && p.iniciativa === null)
  for (const p of sem) {
    const r = rolarExpressao(`1d20${sinal(p.desempate)}`, { rotulo: `Iniciativa · ${p.nome}`, secreta: true })
    if (r) await alterarParticipante(p.id, { iniciativa: r.total })
  }
  return sem.length
}

/** Um monstro (com a foto reduzida) entra no combate; o papel decide se a vida fica escondida. */
async function colocarMonstro(combateId: string, m: Monstro, qtd: number, rolar: boolean, nomes: string[]) {
  // Foto do monstro vira miniatura (a do bestiário é grande demais para a linha do combate).
  const foto = m.foto ? await miniatura(m.foto).catch(() => undefined) : undefined
  const comFoto: Monstro = { ...m }
  if (foto) comFoto.foto = foto
  else delete comFoto.foto
  // O papel manda: aliado entra com a vida visível à mesa; inimigo, com a vida escondida.
  const adicionar = papelDe(m) === 'aliado' ? adicionarAliados : adicionarMonstros
  await adicionar(combateId, comFoto, qtd, rolar, nomes)
}

/** Leva o encontro montado: só os jogadores presentes, os monstros com PV rolados e a iniciativa deles rolada. */
async function levarEncontroAoCombate(
  campanhaId: string,
  combateId: string,
  participantes: Participante[],
  criaturas: { monstro: Monstro; quantidade: number }[],
  presentes: string[],
) {
  await trazerJogadoresDaMesa(campanhaId, combateId, participantes, presentes)
  const nomes = participantes.map((p) => p.nome)
  for (const cr of criaturas) {
    await colocarMonstro(combateId, cr.monstro, cr.quantidade, true, nomes)
    nomes.push(...nomesNumerados(cr.monstro.nome, cr.quantidade, nomes))
  }
  const novo = await carregarCombate(campanhaId)
  const n = await rolarIniciativas(novo.participantes)
  return `Encontro levado ao combate. Iniciativa rolada em segredo para ${n} ${n === 1 ? 'criatura' : 'criaturas'}.`
}

function BarraDoMestre({
  c,
  estado,
  acao,
  recarregar,
  setAviso,
  abrirArea,
}: {
  c: MinhaCampanha
  estado: EstadoDoCombate
  acao: Acao
  recarregar: () => Promise<boolean>
  setAviso: (t: string) => void
  abrirArea: () => void
}) {
  const [escolhendo, setEscolhendo] = useState(false)
  const [encerrando, setEncerrando] = useState(false)
  const [montando, setMontando] = useState(false)
  const cb = estado.combate!

  const trazerJogadores = async (soEstes?: string[]) => setAviso(await trazerJogadoresDaMesa(c.id, cb.id, estado.participantes, soEstes))

  function rolarIniciativaDosMonstros() {
    if (!estado.participantes.some((p) => (p.tipo === 'monstro' || ehAliadoCriatura(p)) && p.iniciativa === null)) {
      setAviso('Todas as criaturas já têm iniciativa.')
      return
    }
    acao(async () => {
      const n = await rolarIniciativas(estado.participantes)
      setAviso(`Iniciativa rolada em segredo para ${n} ${n === 1 ? 'criatura' : 'criaturas'}.`)
    })
  }

  return (
    <div className="combate__barra">
      <div className="combate__acrescentar">
        <MenuDeAcoes
          rotulo="Acrescentar ao combate"
          alinhar="inicio"
          gatilho={{ texto: 'Acrescentar', icone: 'mais', classe: '' }}
          acoes={[
            { texto: 'Jogadores da mesa', icone: 'mais', aoEscolher: () => acao(() => trazerJogadores()) },
            { texto: 'Monstro', icone: 'mais', aoEscolher: () => setEscolhendo(true) },
            { texto: 'Encontros', icone: 'mais', aoEscolher: () => setMontando(true) },
          ]}
        />
      </div>
      <DialogoDeEncontros
        aberto={montando}
        campanhaId={c.id}
        aoFechar={() => setMontando(false)}
        emAndamento
        aoLevar={(criaturas, presentes) => {
          setMontando(false)
          acao(async () => {
            setAviso('Levando o encontro ao combate…')
            try {
              const fim = await levarEncontroAoCombate(c.id, cb.id, estado.participantes, criaturas, presentes)
              await recarregar()
              setAviso(fim)
            } catch (e) {
              setAviso('')
              throw e
            }
          })
        }}
      />
      <button type="button" className="botao" onClick={rolarIniciativaDosMonstros}>
        <Icone nome="d20" />
        Iniciativa das criaturas
      </button>
      <button type="button" className="botao" disabled={!estado.participantes.length} onClick={abrirArea}>
        <Icone nome="area" />
        Dano em área
      </button>
      <button type="button" className="botao botao--perigo botao--fantasma combate__encerrar" onClick={() => setEncerrando(true)}>
        Encerrar combate
      </button>

      <DialogoMonstro
        aberto={escolhendo}
        soMeus={c.sistema === 'personalizada'}
        aoFechar={() => setEscolhendo(false)}
        aoAdicionar={(m, qtd, rolar) => {
          setEscolhendo(false)
          acao(async () => {
            // Gravar e reler leva alguns segundos: sem o aviso parece que o toque não valeu.
            setAviso(`Adicionando ${qtd > 1 ? `${qtd} × ` : ''}${m.nome} ao combate…`)
            try {
              await colocarMonstro(cb.id, m, qtd, rolar, estado.participantes.map((p) => p.nome))
              await recarregar()
            } finally {
              setAviso('')
            }
          })
        }}
      />
      {c.xp_automatico && xpDosDerrotados(estado.participantes, estado.segredos).total > 0 ? (
        // Só montado com o diálogo aberto: o total e as marcas nascem do estado do combate neste momento.
        encerrando && (
        <EncerrarComXp
          aberto
          campanhaId={c.id}
          mestre={c.mestre}
          combateId={cb.id}
          participantes={estado.participantes}
          segredos={estado.segredos}
          aoContinuar={() => setEncerrando(false)}
          aoEncerrar={() => {
            setEncerrando(false)
            acao(async () => {})
          }}
        />
        )
      ) : (
      <Dialogo
        aberto={encerrando}
        titulo="Encerrar o combate"
        aoFechar={() => setEncerrando(false)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setEncerrando(false)}>
              Continuar o combate
            </button>
            <button
              type="button"
              className="botao botao--perigo"
              onClick={() => {
                setEncerrando(false)
                acao(() => encerrarCombate(cb.id))
              }}
            >
              Encerrar
            </button>
          </>
        }
      >
        <p>A ordem, os monstros e a vida deles somem. A vida dos jogadores continua nas fichas.</p>
      </Dialogo>
      )}
    </div>
  )
}

/** As fichas do mestre (do sistema da campanha) que ainda não estão no combate. */
function DialogoMonstro({
  aberto,
  soMeus,
  aoFechar,
  aoAdicionar,
}: {
  aberto: boolean
  soMeus: boolean
  aoFechar: () => void
  aoAdicionar: (m: Monstro, quantidade: number, rolarPV: boolean) => void
}) {
  const [escolhido, setEscolhido] = useState<Monstro | null>(null)
  const [quantidade, setQuantidade] = useState(1)
  const [rolar, setRolar] = useState(false)
  const fechar = () => {
    setEscolhido(null)
    aoFechar()
  }
  return (
    <Dialogo
      larga
      aberto={aberto}
      titulo={escolhido ? `Adicionar ${escolhido.nome}` : 'Escolher monstro'}
      aoFechar={fechar}
      rodape={
        escolhido ? (
          <>
            <button type="button" className="botao" onClick={() => setEscolhido(null)}>
              Voltar
            </button>
            <button
              type="button"
              className="botao botao--primario"
              onClick={() => {
                aoAdicionar(escolhido, quantidade, rolar)
                setEscolhido(null)
                setQuantidade(1)
              }}
            >
              <Icone nome="mais" />
              Adicionar {quantidade > 1 ? `${quantidade} ` : ''}ao combate
            </button>
          </>
        ) : undefined
      }
    >
      {escolhido ? (
        <div className="combate__adicionar">
          <label className="campo">
            <span className="rotulo">Quantidade</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={20}
              value={quantidade}
              onChange={(e) => setQuantidade(Math.max(1, Math.min(20, Math.trunc(Number(e.target.value)) || 1)))}
            />
          </label>
          <label className="alternar">
            <input type="checkbox" checked={rolar} onChange={(e) => setRolar(e.target.checked)} />
            Rolar os PV ({escolhido.dadosDeVida || 'sem dados de vida'}) em vez de usar a média ({escolhido.pv})
          </label>
          <BlocoMonstro m={escolhido} />
        </div>
      ) : (
        <SeletorDeMonstro soMeus={soMeus} paraCombate aoEscolher={setEscolhido} />
      )}
    </Dialogo>
  )
}

/* ---------- Linha de cada participante ---------- */

function Linha({
  p,
  segredo,
  naVez,
  c,
  estado,
  acao,
  recarregar,
  relatarErro,
  notas,
  mudarNotas,
  registrarAntes,
  avisarDano,
  aplicarDano,
}: {
  p: Participante
  segredo: Segredo | undefined
  naVez: boolean
  c: MinhaCampanha
  estado: EstadoDoCombate
  acao: Acao
  /** A vida muda na hora na tela; ao terminar de gravar, a linha volta a ler a nuvem. */
  recarregar: () => Promise<boolean>
  relatarErro: (mensagem: string) => void
  notas: Notas
  mudarNotas: (f: (n: Notas) => Notas) => void
  /** Só o mestre: guarda a vida de antes de cada mudança, para o "Desfazer". */
  registrarAntes: (p: Participante, antes: Vida) => void
  /** Só o mestre: quem está concentrado e toma dano pede um teste de Constituição. */
  avisarDano: (p: Participante, dano: number, pvDepois: number) => void
  aplicarDano: (alvo: Participante, dano: number) => Promise<void>
}) {
  const fichas = usePersonagens()
  const fichasLivres = useFichasLivres()
  const modelos = useModelos()
  const [abrindo, setAbrindo] = useState(false)
  const [condicoes, setCondicoes] = useState(false)
  const [removendo, setRemovendo] = useState(false)
  const [atacando, setAtacando] = useState(false)
  const { rolar } = useRolador()

  // Linha ligada a uma ficha minha: do jogador, ou do mestre (aliado ou escondido). A ficha manda na vida.
  const meu = p.usuario !== null && p.usuario === usuarioAtual() && p.personagem_id !== null
  const fichaMinha = meu ? fichas.find((x) => x.id === p.personagem_id) : undefined
  const livreMinha = meu && !fichaMinha ? fichasLivres.find((x) => x.id === p.personagem_id) : undefined
  const modeloMeu = livreMinha ? modelos.find((m) => m.id === livreMinha.modeloId) : undefined
  const minha = !!(fichaMinha || (livreMinha && modeloMeu))

  // Vida mostrada: a ficha local (se for minha), o segredo (monstro, mestre) ou a linha pública (jogador).
  const vidaReal: Vida | null = useMemo(() => {
    const calculada = fichaMinha ? fichaOuNulo(fichaMinha) : null
    if (fichaMinha && calculada) return vidaEmJogo(fichaMinha, calculada.pvMaximo)
    if (livreMinha && modeloMeu) {
      const v = vidaDaFichaLivre(modeloMeu, livreMinha)
      return v ? { pv: v.pv, pv_max: v.max, pv_temp: 0 } : null
    }
    if (p.tipo === 'monstro') return segredo ? { pv: segredo.pv, pv_max: segredo.pv_max, pv_temp: segredo.pv_temp } : null
    if (p.pv === null || p.pv_max === null) return null
    return { pv: p.pv, pv_max: p.pv_max, pv_temp: p.pv_temp ?? 0 }
  }, [fichaMinha, livreMinha, modeloMeu, p, segredo])

  // A vida muda na tela no mesmo instante do toque. Os toques seguidos se somam e uma gravação só leva o resultado:
  // `otimista` é o que a tela mostra, `ultima` o valor mais novo (sem esperar a tela pintar), `fila` o que falta gravar.
  const [otimista, setOtimista] = useState<Vida | null>(null)
  const ultima = useRef<Vida | null>(null)
  const fila = useRef({ delta: 0, emVoo: false, abertos: 0, limpar: false, falhou: false })
  const vida = otimista ?? vidaReal
  const limparOtimista = () => {
    fila.current.limpar = false
    fila.current.falhou = false
    ultima.current = null
    setOtimista(null)
  }
  // A leitura mais nova chegou depois da dos toques: agora a vida da nuvem já é a certa.
  useEffect(() => {
    const f = fila.current
    if (f.limpar && !f.emVoo && f.abertos === 0 && f.delta === 0) limparOtimista()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vidaReal])
  // Morto neste combate. Jogador (três falhas): qualquer pessoa pode trazer de volta; a ficha local vale na hora, a linha
  // vale para a mesa. Monstro (0 PV): a linha toda fica desativada e só o mestre o traz de volta, dando PV.
  const monstroSemVida = monstroMorto(p, vida)
  const morto = p.tipo === 'monstro' ? monstroSemVida : fichaMinha ? situacaoDaMorte(fichaMinha) === 'morto' : mortoNaLinha(p)
  const mexerRemoto = (delta: number, gravar: (alvo: Vida, somado: number) => Promise<void>) => {
    const base = ultima.current ?? vidaReal
    if (!base) return
    relatarErro('')
    const nova = ajustarVidaSimples(base, delta)
    ultima.current = nova
    setOtimista(nova)
    fila.current.delta += delta
    if (fila.current.emVoo) return
    fila.current.emVoo = true
    fila.current.abertos += 1
    void (async () => {
      try {
        while (fila.current.delta !== 0) {
          const somado = fila.current.delta
          fila.current.delta = 0
          await gravar(ultima.current!, somado)
        }
      } catch (e) {
        fila.current.delta = 0
        fila.current.falhou = true
        relatarErro(e instanceof Error ? e.message : 'Algo deu errado.')
      } finally {
        fila.current.emVoo = false
        const aplicou = await recarregar()
        fila.current.abertos -= 1
        // Só limpa quando nenhum ciclo está gravando nem relendo. E só se a leitura que acabou valeu: se outra, mais nova,
        // ainda está a caminho, a tela segura o número dos toques até ela chegar (senão a vida velha aparece por um instante).
        if (fila.current.abertos === 0 && !fila.current.emVoo && fila.current.delta === 0) {
          if (aplicou || fila.current.falhou) limparOtimista()
          else fila.current.limpar = true
        }
      }
    })()
  }

  const podeMexer = (c.souMestre && (p.tipo === 'monstro' ? !!segredo : true)) || minha
  const mexer = (delta: number) => {
    if (c.souMestre && vida && delta !== 0) {
      registrarAntes(p, vida)
      if (delta < 0) avisarDano(p, -delta, ajustarVidaSimples(vida, delta).pv)
    }
    if (fichaMinha) personagens.salvar(aplicarDeltas(fichaMinha, [delta]))
    else if (livreMinha && modeloMeu) livres.salvarFicha(ajustarVidaLivre(modeloMeu, livreMinha, delta))
    else if (c.souMestre && p.tipo === 'monstro' && segredo) {
      mexerRemoto(delta, (alvo) => alterarSegredo(p.id, { pv: alvo.pv, pv_temp: alvo.pv_temp }))
    } else if (c.souMestre && aliado && vida) {
      // Aliado criado por mim: sem ficha, a vida é a da linha. Direto, sem o canal de ajustes (nenhum aparelho de jogador o aplicaria).
      mexerRemoto(delta, async (alvo) => {
        await alterarVidaDoJogador(p.id, { pv: alvo.pv, pv_temp: alvo.pv_temp })
        // Sair de 0 PV zera os testes contra a morte, como na ficha.
        if (alvo.pv > 0 && ((p.morte_sucessos ?? 0) > 0 || (p.morte_falhas ?? 0) > 0)) await alterarParticipante(p.id, { morte_sucessos: 0, morte_falhas: 0 })
      })
    } else if (c.souMestre && p.tipo === 'jogador' && vida) {
      // A linha muda na hora para todos; o aparelho do jogador aplica a soma dos ajustes na ficha e confirma.
      mexerRemoto(delta, async (alvo, somado) => {
        await pedirAjuste(p.id, somado)
        await alterarVidaDoJogador(p.id, { pv: alvo.pv, pv_temp: alvo.pv_temp })
      })
    }
  }

  const podeIniciativa = (c.souMestre || minha) && !monstroSemVida
  const mudarIniciativa = (n: number | null) => {
    if (c.souMestre) acao(() => alterarParticipante(p.id, { iniciativa: n }))
    else acao(() => atualizarMeuParticipante(p.id, { iniciativa: n }))
  }

  // Condições: da ficha (se for minha), do segredo (monstro, só o mestre) ou da linha (jogador, a mesa vê).
  const conds = fichaMinha ? condicoesDaFicha(fichaMinha) : p.tipo === 'monstro' ? (segredo?.condicoes ?? []) : p.condicoes
  const podeCondicao = !monstroSemVida && (!!fichaMinha || (!!livreMinha && p.tipo === 'jogador') || (c.souMestre && (p.tipo === 'jogador' || !!segredo)))
  const marcarCondicao = (nome: string, ligar: boolean) => {
    const nova = ligar ? [...conds, nome] : conds.filter((x) => x !== nome)
    if (!ligar) mudarNotas((n) => definirDuracao(n, p.id, nome, null))
    if (fichaMinha) personagens.salvar(comCondicao(fichaMinha, nome, ligar))
    else if (c.souMestre && p.tipo === 'monstro' && segredo) acao(() => alterarSegredo(p.id, { condicoes: nova }))
    else if (c.souMestre && aliado) acao(() => alterarParticipante(p.id, { condicoes: nova }))
    else if (c.souMestre && p.tipo === 'jogador') acao(() => pedirAjusteDeCondicao(p, nome, ligar))
    else if (livreMinha) acao(() => atualizarMeuParticipante(p.id, { condicoes: nova }))
  }

  // Ataque: o mestre ataca com qualquer criatura (os dados rolam na mesa e ele só informa o dano); o jogador, com a própria
  // ficha, contra monstros, rolando aqui para o banco conferir a CA secreta.
  const ataques = useMemo(
    () => (fichaMinha ? ataquesDaFicha(fichaMinha) : c.souMestre && segredo?.monstro ? ataquesDoMonstro(segredo.monstro) : []),
    [fichaMinha, c.souMestre, segredo],
  )
  const margemCritico = useMemo(() => (fichaMinha ? calcularFicha(fichaMinha).margemCritico : 20), [fichaMinha])
  const podeAtacar = c.souMestre || (!!fichaMinha && p.tipo === 'jogador')
  // Quem está com 0 PV está inconsciente e não age: o botão fica à vista, mas desativado.
  const semAtaque = monstroSemVida
    ? 'Morto: não pode atacar.'
    : fichaMinha
      ? motivoParaNaoAtacar(fichaMinha) : vida && vida.pv === 0 ? 'Caído com 0 PV: não pode atacar.' : motivoDeCondicoes(conds)
  // Qualquer pessoa traz de volta: a dona, direto na ficha dela; as demais (mestre ou jogadores), pela mesa, e o aparelho da dona aplica.
  // Monstro: só o mestre, devolvendo 1 PV ao segredo (ou à ficha escondida dele); o banco tira a marca de morto.
  const podeTrazer = morto && (p.tipo === 'jogador' || podeMexer)
  const trazer = () => {
    if (p.tipo === 'monstro') mexer(1)
    else if (fichaMinha) personagens.salvar(trazerDeVolta(fichaMinha))
    else acao(() => trazerDeVoltaNaMesa(p.id))
  }
  const alvosDoMestre = c.souMestre
    ? estado.participantes
        .filter((x) => x.id !== p.id && !monstroMorto(x, x.tipo === 'monstro' ? (estado.segredos[x.id] ?? null) : null))
        .map((x) => ({ p: x, monstro: estado.segredos[x.id]?.monstro ?? null, condicoes: estado.segredos[x.id]?.condicoes ?? x.condicoes }))
    : []
  const alvos: Alvo[] = c.souMestre ? [] : estado.participantes.filter((x) => x.tipo === 'monstro' && !x.morto).map((x) => ({ p: x }))
  const caido = vida ? vida.pv === 0 : false
  const inimigo = ehInimigo(p)
  const aliado = ehAliadoCriatura(p)
  // Quem não é dono da ficha desta linha (aliado do mestre, ou ficha de outra pessoa) marca os testes contra a morte pela
  // mesa: o banco muda a linha na hora e, se há dona, deixa um ajuste que o aparelho dela aplica na ficha.
  const aplicarPelaMesa = (r: ResultadoDoTeste) => acao(() => marcarMorteNaMesa(p.id, r.marcas.sucessos, r.marcas.falhas, !!r.pv))
  return (
    <li
      className={`combate__linha${naVez ? ' combate__linha--vez' : ''}${caido ? ' combate__linha--caido' : ''}${morto ? ' combate__linha--morto' : ''}${inimigo ? ' combate__linha--inimigo' : ''}`}
      aria-current={naVez ? 'true' : undefined}
    >
      <span className="combate__seta" aria-hidden="true">
        {naVez ? '▶' : ''}
      </span>
      <span className="combate__retrato">
        {p.tipo === 'monstro' && (segredo?.monstro?.tipo || tipoDoResumo(p.resumo)) ? (
          <RetratoDeMonstro foto={p.foto} tipo={segredo?.monstro?.tipo || tipoDoResumo(p.resumo)} nome={p.nome} tamanho={54} proporcao={0.78} />
        ) : (
          <Retrato src={p.foto ?? undefined} nome={p.nome} tamanho={54} />
        )}
      </span>
      <span className="combate__texto">
        {c.souMestre && p.tipo === 'monstro' && segredo?.monstro && !monstroSemVida ? (
          <button type="button" className="combate__nome combate__nome--botao" onClick={() => setAbrindo(true)} title="Ver a ficha do monstro">
            {p.nome}
          </button>
        ) : (
          <span className="combate__nome">{p.nome}</span>
        )}
        <span className="combate__resumo suave">
          {inimigo && <span className="etiqueta etiqueta--inimigo">Inimigo</span>}
          {aliado && <span className="etiqueta etiqueta--aliado">Aliado</span>} {aliado ? p.resumo.replace(/^Aliado · /, '') : p.resumo}
          {c.souMestre && segredo && <> · CA {segredo.ca}</>}
        </span>
        {conds.length > 0 && (
          <span className="combate__condicoes">
            {conds.map((x) => (
              <span key={x} className="etiqueta">
                {x}
                {c.souMestre && notas.duracoes[p.id]?.[x] ? ` (${notas.duracoes[p.id]![x]})` : ''}
              </span>
            ))}
          </span>
        )}
        {c.souMestre && notas.concentrando.includes(p.id) && (
          <span className="combate__condicoes">
            <span className="etiqueta">Concentrando</span>
          </span>
        )}
      </span>

      <Iniciativa valor={p.iniciativa} editavel={podeIniciativa} aoMudar={mudarIniciativa} nome={p.nome} />

      <span className="combate__vida">
        {monstroSemVida ? (
          <span className="combate__morte combate__morte--monstro">
            <span className="combate__morte-situacao combate__morte-situacao--morto">Morto</span>
          </span>
        ) : vida ? (
          podeMexer ? (
            <span className="combate__pv">
              <button
                type="button"
                className="pv__botao"
                onClick={() => mexer(-1)}
                aria-label={`Tirar 1 PV de ${p.nome}`}
                disabled={vida.pv + vida.pv_temp === 0}
              >
                <Icone nome="menos" tamanho={26} />
              </button>
              <ValorDeVida
                vida={vida}
                nome={p.nome}
                monstro={p.tipo === 'monstro'}
                aoDefinir={(total) => mexer(total - (vida.pv + vida.pv_temp))}
              />
              <button type="button" className="pv__botao" onClick={() => mexer(1)} aria-label={`Dar 1 PV a ${p.nome}`}>
                <Icone nome="mais" tamanho={26} />
              </button>
            </span>
          ) : (
            // Só leitura: o número fica no mesmo lugar e tamanho de quem tem os botões de menos e mais.
            <span className="combate__pv">
              <span className="pv__botao combate__pv-vago" aria-hidden="true" />
              <span className="numeros combate__pv-valor">
                {vida.pv}/{vida.pv_max}
                {vida.pv_temp > 0 && <span className="suave"> +{vida.pv_temp}</span>}
              </span>
              <span className="pv__botao combate__pv-vago" aria-hidden="true" />
            </span>
          )
        ) : null}
        {p.tipo === 'jogador' && vida && vida.pv === 0 && vida.pv_temp === 0 && (
          <TestesDeMorte p={p} ficha={fichaMinha} rolar={rolar} aoMestrar={!fichaMinha && !livreMinha ? aplicarPelaMesa : undefined} />
        )}
        {(c.souMestre || podeCondicao || podeAtacar || podeTrazer) && (
          <span className="combate__acoes">
            {podeTrazer && (
              <button
                type="button"
                className="botao"
                title={p.tipo === 'monstro' ? 'Devolve 1 PV' : 'Devolve 1 PV e zera os testes contra a morte'}
                onClick={trazer}
              >
                Trazer de volta
              </button>
            )}
            {podeAtacar && (
              <button
                type="button"
                className="botao botao--fantasma botao--icone"
                onClick={() => setAtacando(true)}
                disabled={!!semAtaque}
                aria-label={`Atacar com ${p.nome}`}
                title={semAtaque ?? 'Atacar'}
              >
                <Icone nome="espada" tamanho={26} />
              </button>
            )}
            {podeCondicao && (
              <button
                type="button"
                className="botao botao--fantasma botao--icone"
                onClick={() => setCondicoes(true)}
                aria-label={`Condições de ${p.nome}`}
                title="Condições"
              >
                <Icone nome="ajustes" tamanho={26} />
              </button>
            )}
            {c.souMestre && (
              <button
                type="button"
                className="botao botao--fantasma botao--icone combate__tirar"
                onClick={() => setRemovendo(true)}
                aria-label={`Tirar ${p.nome} do combate`}
                title="Tirar do combate"
              >
                <Icone nome="fechar" tamanho={26} />
              </button>
            )}
          </span>
        )}
      </span>

      {podeAtacar &&
        (c.souMestre ? (
          <DialogoDoAtaque
            aberto={atacando}
            aoFechar={() => setAtacando(false)}
            atacante={p}
            ataques={ataques}
            alvos={alvosDoMestre}
            aplicar={aplicarDano}
            acao={acao}
          />
        ) : (
          <DialogoAtaque aberto={atacando} aoFechar={() => setAtacando(false)} atacante={p} ataques={ataques} alvos={alvos} margemCritico={margemCritico} ficha={fichaMinha} />
        ))}
      {segredo?.monstro && (
        <Dialogo aberto={abrindo} titulo={p.nome} aoFechar={() => setAbrindo(false)}>
          <p className="suave">As rolagens daqui são secretas: só você vê.</p>
          <BlocoMonstro m={segredo.monstro} aoRolar={(expr, rotulo) => rolar(expr, { rotulo: `${p.nome} · ${rotulo}`, secreta: true })} />
        </Dialogo>
      )}
      {podeCondicao && (
        <Dialogo aberto={condicoes} titulo={`Condições · ${p.nome}`} aoFechar={() => setCondicoes(false)}>
          {c.souMestre && p.tipo === 'jogador' && !fichaMinha && !aliado && <p className="suave">Vai também para a ficha do jogador.</p>}
          {c.souMestre && (
            <label className="alternar">
              <input
                type="checkbox"
                checked={notas.concentrando.includes(p.id)}
                onChange={(e) => mudarNotas((n) => alternarConcentracao(n, p.id, e.target.checked))}
              />
              Concentrando numa magia
            </label>
          )}
          <div className="combate__lista-condicoes">
            {CONDICOES.map((cd) => {
              const tem = conds.includes(cd.nome)
              return (
                <span key={cd.id} className="combate__condicao">
                  <label className="alternar">
                    <input type="checkbox" checked={tem} onChange={() => marcarCondicao(cd.nome, !tem)} />
                    {cd.nome}
                  </label>
                  {tem && c.souMestre && (
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      className="combate__duracao"
                      placeholder="rodadas"
                      aria-label={`Rodadas de ${cd.nome} em ${p.nome}`}
                      value={notas.duracoes[p.id]?.[cd.nome] ?? ''}
                      onChange={(e) => mudarNotas((n) => definirDuracao(n, p.id, cd.nome, e.target.value === '' ? null : Number(e.target.value)))}
                    />
                  )}
                </span>
              )
            })}
          </div>
        </Dialogo>
      )}
      <Dialogo
        aberto={removendo}
        titulo="Tirar do combate"
        aoFechar={() => setRemovendo(false)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setRemovendo(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--perigo"
              onClick={() => {
                setRemovendo(false)
                mudarNotas((n) => esquecer(n, p.id))
                acao(() => removerParticipante(estado, p.id))
              }}
            >
              Tirar
            </button>
          </>
        }
      >
        <p>
          <strong>{p.nome}</strong> sai da ordem de iniciativa.
        </p>
      </Dialogo>
    </li>
  )
}

function Iniciativa({
  valor,
  editavel,
  aoMudar,
  nome,
}: {
  valor: number | null
  editavel: boolean
  aoMudar: (n: number | null) => void
  nome: string
}) {
  const [texto, setTexto] = useState<string | null>(null)
  if (!editavel)
    return (
      <span className="combate__inic numeros" title="Iniciativa">
        <span className="rotulo">Iniciativa</span> {valor ?? '—'}
      </span>
    )
  return (
    <label className="combate__inic numeros">
      <span className="rotulo">Iniciativa</span>
      <input
        type="text"
        inputMode="numeric"
        value={texto ?? (valor === null ? '' : String(valor))}
        placeholder="—"
        aria-label={`Iniciativa de ${nome}`}
        onChange={(e) => setTexto(e.target.value.replace(/[^\d-]/g, ''))}
        onBlur={() => {
          if (texto === null) return
          const n = texto === '' || texto === '-' ? null : Math.trunc(Number(texto))
          if (n !== valor && (n === null || Number.isFinite(n))) aoMudar(n)
          setTexto(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        }}
      />
    </label>
  )
}

/** Vida: tocar no número abre o campo para digitar o valor (como na ficha). */
function ValorDeVida({
  vida,
  nome,
  monstro,
  aoDefinir,
}: {
  vida: Vida
  nome: string
  monstro: boolean
  aoDefinir: (total: number) => void
}) {
  const [texto, setTexto] = useState<string | null>(null)
  const total = vida.pv + vida.pv_temp
  // A vida muda na tela do jogo (dele ou da mesa): o número pisca vermelho ao perder e verde ao ganhar.
  const [visto, setVisto] = useState(total)
  const [piscar, setPiscar] = useState<{ tipo: 'dano' | 'cura'; n: number } | null>(null)
  if (total !== visto) {
    setVisto(total)
    setPiscar({ tipo: total < visto ? 'dano' : 'cura', n: (piscar?.n ?? 0) + 1 })
  }
  if (texto !== null) {
    const confirmar = () => {
      const n = Math.trunc(Number(texto))
      if (texto.trim() !== '' && Number.isFinite(n) && n >= 0 && n !== total) aoDefinir(n)
      setTexto(null)
    }
    return (
      <input
        className="combate__pv-entrada numeros"
        type="number"
        inputMode="numeric"
        min={0}
        autoFocus
        value={texto}
        aria-label={`Vida nova de ${nome}`}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') confirmar()
          if (e.key === 'Escape') setTexto(null)
        }}
      />
    )
  }
  return (
    <button
      key={piscar?.n ?? 0}
      type="button"
      className={`numeros combate__pv-valor${piscar ? ` combate__pv-valor--${piscar.tipo}` : ''}`}
      onClick={() => setTexto(String(total))}
      aria-label={`Vida de ${nome}: ${vida.pv} de ${vida.pv_max}${vida.pv_temp ? ` mais ${vida.pv_temp} temporários` : ''}. Tocar para digitar.`}
    >
      {monstro ? 'PV ' : ''}
      {vida.pv}/{vida.pv_max}
      {vida.pv_temp > 0 && <span className="suave"> +{vida.pv_temp}</span>}
    </button>
  )
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/**
 * Testes contra a morte de quem caiu a 0 PV. O dono da ficha (jogador, ou o mestre nas fichas dele)
 * rola e marca com as regras da ficha; a mesa vê as marcas que a ficha manda para a linha.
 */
function TestesDeMorte({
  p,
  ficha,
  rolar,
  aoMestrar,
}: {
  p: Participante
  ficha: Personagem | undefined
  rolar: ReturnType<typeof useRolador>['rolar']
  /** Quem não é dono da ficha: marca pela mesa. */
  aoMestrar?: (r: ResultadoDoTeste) => void
}) {
  const sucessos = ficha ? ficha.estado.morte.sucessos : (p.morte_sucessos ?? 0)
  const falhas = ficha ? ficha.estado.morte.falhas : (p.morte_falhas ?? 0)
  const situacao = ficha ? situacaoDaMorte(ficha) : falhas >= 3 ? 'morto' : sucessos >= 3 ? 'estavel' : 'morrendo'
  const marcas = (tipo: 'sucessos' | 'falhas', atual: number) => (
    <span className={`morte__marcas morte__linha--${tipo}`} aria-hidden={!ficha && !aoMestrar}>
      {[1, 2, 3].map((i) =>
        aoMestrar ? (
          <button
            key={i}
            type="button"
            className="morte__marca"
            aria-pressed={atual >= i}
            aria-label={`${tipo === 'sucessos' ? 'Sucessos' : 'Falhas'} de ${p.nome}: ${i}`}
            onClick={() => aoMestrar(marcarNaLinha({ sucessos, falhas }, tipo, atual >= i ? i - 1 : i))}
          />
        ) : ficha ? (
          <button
            key={i}
            type="button"
            className="morte__marca"
            aria-pressed={atual >= i}
            aria-label={`${tipo === 'sucessos' ? 'Sucessos' : 'Falhas'} de ${p.nome}: ${i}`}
            onClick={() => personagens.salvar(marcarMorte(ficha, tipo, atual >= i ? i - 1 : i))}
          />
        ) : (
          <span key={i} className="morte__marca" aria-pressed={atual >= i} />
        ),
      )}
    </span>
  )
  return (
    <span className="combate__morte" role="group" aria-label={`Testes contra a morte de ${p.nome}`}>
      <span className={`combate__morte-situacao combate__morte-situacao--${situacao}`}>
        {situacao === 'morto' ? 'Morto' : situacao === 'estavel' ? 'Estável' : 'Morrendo'}
        <span className="visualmente-oculto">
          {' '}
          · {plural(sucessos, 'sucesso', 'sucessos')} · {plural(falhas, 'falha', 'falhas')}
        </span>
      </span>
      <span className="combate__morte-linha" title={plural(sucessos, 'sucesso', 'sucessos')}>
        <span className="combate__morte-sinal combate__morte-sinal--sucesso" aria-hidden="true">
          ✓
        </span>
        {marcas('sucessos', sucessos)}
      </span>
      <span className="combate__morte-linha" title={plural(falhas, 'falha', 'falhas')}>
        <span className="combate__morte-sinal combate__morte-sinal--falha" aria-hidden="true">
          ✗
        </span>
        {marcas('falhas', falhas)}
      </span>
      {(ficha || aoMestrar) && situacao === 'morrendo' && (
        <button
          type="button"
          className="botao"
          onClick={() => {
            const c = ficha ? rolagemContraMorte(calcularFicha(ficha)) : null
            const r = rolar(c?.expressao ?? '1d20', { rotulo: `Teste contra a morte · ${p.nome}${c?.sufixo ?? ''}`, modo: c?.modo ?? 'normal', sortudo: c?.sortudo })
            if (!r?.d20) return
            if (ficha) personagens.salvar(salvamentoContraMorte(ficha, r.d20, r.total))
            else aoMestrar?.(testeNaLinha({ sucessos, falhas }, r.d20))
          }}
        >
          <Icone nome="d20" />
          Teste contra a morte
        </button>
      )}
    </span>
  )
}
