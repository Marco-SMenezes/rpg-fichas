import { useEffect, useMemo, useRef, useState } from 'react'
import { obterAntecedente, obterClasse, obterRaca } from '../../../regras/dnd5e/dados'
import { edicaoDoItem } from '../../../regras/dnd5e/edicoes'
import { NOME_ATRIBUTO } from '../../../regras/dnd5e/dados/atributos'
import { atributosDoAumento, aumentoDoAntecedente } from '../../../regras/dnd5e/motor/ficha'
import { criarPersonagem, ferramentasRepetidas, opcoesDePericiaDaClasse, periciasDosTalentos, periciasFixas, periciasRepetidas } from '../../../regras/dnd5e/motor/criacao'
import { calcularFicha } from '../../../regras/dnd5e/motor/ficha'
import {
  contagemDeMagias,
  faltaEscolherMagias,
  limitesDeMagia,
  magiasDeTalentos,
  magiasDoPersonagem,
  magiasSempre,
  magiasValidas,
  precisaEscolherMagias,
} from '../../../regras/dnd5e/motor/magias'
import { temGrimorio, excessos } from '../../../regras/dnd5e/motor/travas'
import { MAGIA_POR_ID } from '../../../regras/dnd5e/dados/magias'
import type { Personagem } from '../../../regras/dnd5e/tipos'
import { criarEmNivel, magiasTravadas, problemaNasEscolhasDoTalento, requisitoDoTalento } from '../../../regras/dnd5e/motor/progressao'
import { TALENTO_POR_ID } from '../../../regras/dnd5e/dados/talentos'
import { sinal } from '../../../rolagem/rolagem'
import { Icone } from '../../componentes/Icone'
import { Topo } from '../../componentes/Topo'
import { FaixaLivros } from '../../componentes/BotaoLivros'
import { SeletorDeMagias, SeletorDePreparadas } from '../ficha/blocos/Magias'
import { personagens, usePersonagens } from '../../estado'
import { caminho, irPara } from '../../rotas'
import { formatarNumero, resumoPersonagem } from '../../util'
import {
  PassoAntecedente,
  PassoAtributos,
  PassoClasse,
  PassoEquipamento,
  PassoHistoria,
  PassoNiveis,
  PassoNome,
  PassoPericias,
  PassoRaca,
  type PropsPasso,
} from './Passos'
import { aumentosAEscolher, niveisDoRascunho, pendenciaNiveis } from './niveis'
import { previaDoPersonagem } from './previa'
import { compraDisponivel, custoDasCompras } from '../../../regras/dnd5e/loja'
import { Dialogo } from '../../componentes/Dialogo'
import { aplicarEdicao, rascunhoDaFicha } from './edicao'
import { atributosBase, gravarRascunho, lerRascunho, rascunhoInicial, type Rascunho } from './rascunho'

type IdPasso =
  'nome' | 'raca' | 'classe' | 'antecedente' | 'atributos' | 'pericias' | 'magias' | 'niveis' | 'preparadas' | 'equipamento' | 'historia' | 'revisao'

const TODOS_OS_PASSOS: { id: IdPasso; titulo: string; componente: (p: PropsPasso) => React.JSX.Element }[] = [
  { id: 'nome', titulo: 'Nome e conceito', componente: PassoNome },
  { id: 'raca', titulo: 'Raça', componente: PassoRaca },
  { id: 'classe', titulo: 'Classe', componente: PassoClasse },
  { id: 'antecedente', titulo: 'Antecedente', componente: PassoAntecedente },
  { id: 'atributos', titulo: 'Atributos', componente: PassoAtributos },
  { id: 'pericias', titulo: 'Perícias', componente: PassoPericias },
  { id: 'magias', titulo: 'Magias', componente: PassoMagias },
  { id: 'niveis', titulo: 'Níveis', componente: PassoNiveis },
  { id: 'preparadas', titulo: 'Preparadas', componente: PassoPreparadas },
  { id: 'equipamento', titulo: 'Equipamento', componente: PassoEquipamento },
  { id: 'historia', titulo: 'História', componente: PassoHistoria },
  { id: 'revisao', titulo: 'Revisão', componente: PassoRevisao },
]

/** O passo Magias só existe para quem conjura neste nível. */
function conjura(r: Rascunho): boolean {
  const p = previaDoPersonagem(r)
  try {
    return p ? precisaEscolherMagias(p) : false
  } catch {
    return false
  }
}

/** Quem tem grimório escolhe primeiro o que entra nele (passo Magias) e depois o que prepara. */
function separaPreparadas(r: Rascunho): boolean {
  const p = previaDoPersonagem(r)
  return !!p && temGrimorio(p)
}

/**
 * O passo Níveis só existe quando o personagem começa acima do 1º nível; o de Magias, para quem conjura.
 * Magias vem antes de Níveis porque algumas invocações exigem um truque (Lança Mística pede Rajada Mística).
 * Preparadas fica depois de Níveis, onde o atributo (e com ele o limite) já é o final.
 * Só quem conjura pela subclasse (Cavaleiro Arcano, Trapaceiro Arcano) escolhe a subclasse em Níveis, então Magias vem depois.
 */
function passosAtivos(r: Rascunho) {
  const comMagias = conjura(r)
  const lista = TODOS_OS_PASSOS.filter(
    (p) => (p.id !== 'niveis' || r.nivel > 1) && (p.id !== 'magias' || comMagias) && (p.id !== 'preparadas' || (comMagias && separaPreparadas(r))),
  )
  const classe = obterClasse(r.classeId)
  // Subclasse escolhida em Níveis que já prepara magias sozinha: Magias vem depois, para não marcar repetida.
  // O bruxo fica como está, porque as invocações de Níveis pedem truques.
  const subclasse = r.nivel >= classe.nivelSubclasse && classe.nivelSubclasse > 1 ? classe.subclasses.find((s) => s.id === r.subclasseId) : undefined
  const preparaSozinha = classe.id !== 'bruxo' && !!(subclasse?.magiasSempre || subclasse?.magiasPorEscolha)
  if (!comMagias || (classe.conjuracao && !preparaSozinha)) return lista
  const magias = lista.find((p) => p.id === 'magias')!
  const sem = lista.filter((p) => p.id !== 'magias')
  const aposNiveis = sem.findIndex((p) => p.id === 'niveis')
  return aposNiveis < 0 ? lista : [...sem.slice(0, aposNiveis + 1), magias, ...sem.slice(aposNiveis + 1)]
}

/** Mensagem do que falta no passo, ou null se está tudo certo. */
function pendencia(r: Rascunho, passo: IdPasso, original?: Personagem): string | null {
  const classe = obterClasse(r.classeId)
  switch (passo) {
    case 'nome':
      return r.nome.trim() ? null : 'Dê um nome ao personagem.'
    case 'raca': {
      const raca = obterRaca(r.racaId)
      const fontes = [raca, ...raca.subracas.filter((x) => x.id === r.subracaId)]
      const esc = r.escolhasRaciais
      if (raca.ancestrais && !esc.ancestral) return 'Escolha o ancestral dracônico.'
      const qtdAumentos = aumentosAEscolher(r)
      if (esc.aumentos.length < qtdAumentos) return `Escolha ${qtdAumentos} atributos para +1.`
      const qtdPericias = fontes.reduce((n, x) => n + (x.periciasEscolha ?? 0), 0)
      if (esc.pericias.length < qtdPericias) return `Escolha ${qtdPericias} perícias.`
      if (fontes.some((x) => x.escolhaFerramenta) && !esc.ferramenta) return 'Escolha a ferramenta.'
      if (new Set(fontes.flatMap((x) => x.conjuracao ?? [])).size > 1 && !esc.conjuracao) return 'Escolha o atributo de conjuração da espécie.'
      if (raca.talento) return esc.talento ? problemaNasEscolhasDoTalento(esc.talento) : 'Escolha o talento.'
      return null
    }
    case 'classe': {
      if (classe.nivelSubclasse === 1 && !r.subclasseId) return `Escolha: ${classe.nomeSubclasse}.`
      const sub = classe.nivelSubclasse === 1 ? classe.subclasses.find((s) => s.id === r.subclasseId) : undefined
      const falta = [...(classe.escolhas ?? []), ...(sub?.escolhas ?? [])].find((e) => e.nivel === 1 && !r.escolhasDeClasse[e.id])
      return falta ? `Escolha: ${falta.rotulo}.` : null
    }
    case 'antecedente': {
      const antecedente = obterAntecedente(r.antecedenteId)
      if (atributosDoAumento(r) && Object.keys(aumentoDoAntecedente(r)).length === 0) return 'Escolha os aumentos de atributo do antecedente.'
      if (antecedente.talento) {
        const erro = problemaNasEscolhasDoTalento({ id: antecedente.talento, escolhas: r.talentoDoAntecedente ?? {} })
        if (erro) return erro
      }
      const precisa = (antecedente.escolhaFerramenta ? 1 : 0) + ferramentasRepetidas(r.classeId, r.antecedenteId).length
      const feitas = r.ferramentasEscolhidas.slice(0, precisa).filter((f) => f?.trim()).length
      if (feitas < precisa) return 'Escolha as ferramentas que faltam.'
      const raca = obterRaca(r.racaId)
      const sub = raca.subracas.find((x) => x.id === r.subracaId)
      const idiomas = (raca.idiomasExtras ?? 0) + (sub?.idiomasExtras ?? 0) + antecedente.idiomasExtras
      return r.idiomasEscolhidos.slice(0, idiomas).filter(Boolean).length < idiomas ? 'Escolha os idiomas.' : null
    }
    case 'atributos':
      if (r.metodoAtributos === 'rolagem' && r.rolagens.length === 0) return 'Role os valores primeiro.'
      return atributosBase(r) ? requisitoDoTalentoRacial(r) : 'Atribua um valor a cada atributo.'
    case 'pericias': {
      const fixas = [...periciasFixas(r.racaId, r.subracaId, r.antecedenteId, r.escolhasRaciais.pericias), ...periciasDosTalentos(r)]
      const opcoes = opcoesDePericiaDaClasse(r.classeId, fixas)
      const daClasse = r.periciasEscolhidas.filter((p) => opcoes.includes(p)).length
      const extras = periciasRepetidas(r.racaId, r.subracaId, r.antecedenteId, r.escolhasRaciais.pericias)
      if (daClasse < classe.pericias.quantidade) return `Escolha ${classe.pericias.quantidade} perícias da classe.`
      if (r.periciasEscolhidas.length < classe.pericias.quantidade + extras) return 'Escolha a perícia extra.'
      const esp = classe.especializacao?.find((e) => e.nivel === 1)?.quantidade ?? 0
      // Ficha antiga sem a Especialização marcada: não trava a edição (dá para marcar na aba Perícias da ficha).
      if (original && original.classeId === r.classeId) return null
      return r.especializacoes.length < esp ? `Escolha ${esp} especializações.` : null
    }
    case 'equipamento': {
      if (original && !r.refazerEquipamento) return null
      const compra = compraDisponivel(r)
      return compra && custoDasCompras(r.compras, edicaoDoItem(obterClasse(r.classeId))) > compra.ouro * 100
        ? 'As compras passam do ouro. Tire algum item.'
        : null
    }
    case 'niveis':
      return r.nivel > 1 ? (pendenciaNiveis(r) ?? erroAoMontar(r)) : null
    case 'magias': {
      const previa = previaDoPersonagem(r)
      return excessoDeMagias(previa && comMagias(previa, r.magias ?? []))
    }
    case 'preparadas':
    case 'revisao':
      return excessoDeMagias(montarComMagias(r))
    default:
      return null
  }
}

/** Talento do humano variante: os pré-requisitos só dá para conferir com atributos e classe definidos. */
function requisitoDoTalentoRacial(r: Rascunho): string | null {
  const esc = r.escolhasRaciais
  const base = atributosBase(r)
  if (!obterRaca(r.racaId).talento || !esc.talento || !base) return null
  const t = TALENTO_POR_ID[esc.talento.id]
  if (!t) return null
  const p = criarPersonagem({ ...r, atributosBase: base, escolhasRaciais: { ...esc, talento: null } })
  const motivo = requisitoDoTalento(p, t)
  return motivo ? `Talento ${t.nome}: ${motivo} Troque o talento no passo Raça ou ajuste os atributos.` : null
}

/** Erro do motor ao montar o personagem nos níveis (ex.: pré-requisito de talento). */
function erroAoMontar(r: Rascunho): string | null {
  const base = atributosBase(r)
  if (!base) return null
  try {
    criarEmNivel({ ...r, atributosBase: base }, niveisDoRascunho(r))
    return null
  } catch (e) {
    return e instanceof Error ? e.message : 'Algo não fecha nos níveis.'
  }
}

function montar(r: Rascunho) {
  const base = atributosBase(r)
  if (!base) return null
  try {
    return criarEmNivel({ ...r, atributosBase: base }, niveisDoRascunho(r))
  } catch {
    return null
  }
}

/** O personagem pronto, já com as magias escolhidas (as que não servem mais para a classe ou o nível ficam de fora). */
function montarComMagias(r: Rascunho) {
  const p = montar(r)
  return p ? comMagias(p, r.magias ?? []) : null
}

/** Põe as magias que valem para a ficha; as preparadas que passam do limite ficam na lista, sem preparar. */
function comMagias(p: Personagem, magias: Personagem['magias']): Personagem {
  const validas = magiasValidas(p, magias)
  const vaga = limitesDeMagia(p).preparadas
  if (vaga === null) return { ...p, magias: validas }
  let usadas = 0
  return {
    ...p,
    magias: validas.map((x) => {
      if (!x.preparada || (MAGIA_POR_ID[x.id]?.nivel ?? 0) === 0) return x
      usadas++
      return usadas > vaga ? { ...x, preparada: false } : x
    }),
  }
}

/** O que passa das regras de magia no rascunho: a primeira frase, ou null. */
function excessoDeMagias(p: Personagem | null): string | null {
  return p ? (excessos(p)[0] ?? null) : null
}

/** Editar uma ficha que já existe: o mesmo assistente, já preenchido com as escolhas dela. */
export function EditarFicha({ id }: { id: string }) {
  const original = usePersonagens().find((x) => x.id === id)
  if (!original) {
    return (
      <>
        <Topo voltarPara={caminho.lista()} titulo="Editar ficha" />
        <main id="conteudo" tabIndex={-1} className="pagina vazio">
          <h1>Ficha não encontrada</h1>
          <p className="suave">Ela pode ter sido excluída ou estar salva em outro aparelho.</p>
          <a className="botao" href={caminho.lista()}>
            Ver personagens
          </a>
        </main>
      </>
    )
  }
  return <Criacao key={original.id} original={original} />
}

export function Criacao({ original }: { original?: Personagem } = {}) {
  const editando = original !== undefined
  const [r, setR] = useState<Rascunho>(() => (original ? rascunhoDaFicha(original) : lerRascunho()))
  const [erro, setErro] = useState('')
  const titulo = useRef<HTMLHeadingElement>(null)
  const PASSOS = passosAtivos(r)
  const [confirmandoTroca, setConfirmandoTroca] = useState(false)
  const passo = Math.min(r.passo, PASSOS.length - 1)
  const alcancado = Math.max(passo, Math.min(r.alcancado ?? 0, PASSOS.length - 1))
  const atual = PASSOS[passo]!

  useEffect(() => {
    if (!editando) gravarRascunho(r)
  }, [r, editando])
  useEffect(() => {
    titulo.current?.focus()
    window.scrollTo({ top: 0 })
    // No celular a barra de passos rola de lado: mantém o passo atual à vista.
    document.querySelector('.passos [aria-current="step"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [passo])

  // O aviso do que falta fica no fim do passo: no celular, sem rolar até ele, o "Próximo" parece não fazer nada.
  const aviso = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (erro) aviso.current?.scrollIntoView({ block: 'nearest' })
  }, [erro])

  const mudar = (parcial: Partial<Rascunho>) => {
    setErro('')
    setR((x) => ({ ...x, ...parcial }))
  }

  const avancar = () => {
    const falta = pendencia(r, atual.id, original)
    if (falta) {
      setErro(falta)
      return
    }
    if (passo < PASSOS.length - 1) {
      mudar({ passo: passo + 1, alcancado: Math.max(alcancado, passo + 1) })
      return
    }
    gravar()
  }

  /** Salva a ficha editada de qualquer passo, parando no primeiro passo com pendência. */
  const salvarDeAgora = () => {
    for (let i = 0; i < PASSOS.length; i++) {
      const falta = pendencia(r, PASSOS[i]!.id, original)
      if (falta) {
        mudar({ passo: i, alcancado: Math.max(alcancado, i) })
        setErro(falta)
        return
      }
    }
    gravar()
  }

  const gravar = (trocaConfirmada = false) => {
    const p = montarComMagias(r)
    if (!p) return
    if (original) {
      // Ficha sem o registro da criação: refazer apaga também o que veio depois, então confirma antes.
      if (r.refazerEquipamento && !original.daCriacao && !trocaConfirmada) {
        setConfirmandoTroca(true)
        return
      }
      const salvo = personagens.salvar(aplicarEdicao(original, p, r.refazerEquipamento))
      irPara(caminho.ficha(salvo.id), true)
      return
    }
    const salvo = personagens.salvar(p)
    gravarRascunho(null)
    irPara(caminho.ficha(salvo.id), true)
  }

  /** Pula para um passo já alcançado. Indo para a frente, para no primeiro passo com pendência. */
  const irParaPasso = (destino: number) => {
    for (let i = passo; i < destino; i++) {
      const falta = pendencia(r, PASSOS[i]!.id, original)
      if (falta) {
        mudar({ passo: i })
        setErro(falta)
        return
      }
    }
    mudar({ passo: destino })
  }

  const Componente = atual.componente

  function recomecar() {
    setR(original ? rascunhoDaFicha(original) : rascunhoInicial())
    setErro('')
  }
  const textoRecomecar = original ? 'Desfazer alterações' : 'Recomeçar'

  return (
    <>
      <Topo
        titulo={original ? `Editar ${original.nome}` : 'Novo personagem'}
        voltarPara={original ? caminho.ficha(original.id) : caminho.lista()}
        acoes={
          <>
            <button type="button" className="botao botao--fantasma criacao__recomecar-topo" onClick={recomecar}>
              {textoRecomecar}
            </button>
            {editando && passo < PASSOS.length - 1 && (
              <button type="button" className="botao botao--primario criacao__salvar-topo" onClick={salvarDeAgora}>
                Salvar
              </button>
            )}
          </>
        }
      />
      <main id="conteudo" tabIndex={-1} className={`pagina criacao${atual.id === 'atributos' ? ' criacao--atributos' : ''}`}>
        <ol className="passos" aria-label="Passos da criação">
          {PASSOS.map((p, i) => (
            <li
              key={p.titulo}
              aria-current={i === passo ? 'step' : undefined}
              className={i !== passo && i <= alcancado && !pendencia(r, p.id, original) ? 'feito' : ''}
            >
              <button type="button" disabled={i > alcancado} onClick={() => irParaPasso(i)}>
                <span className="numeros passos__numero">{i + 1}</span>
                <span className="passos__titulo">{p.titulo}</span>
              </button>
            </li>
          ))}
        </ol>
        {atual.id !== 'nome' && <FaixaLivros />}
        <div className="criacao__passo">
          <p className="rotulo numeros">
            Passo {passo + 1} de {PASSOS.length}
          </p>
          {/* No celular o botão sai do topo, para o título caber inteiro. */}
          <button type="button" className="botao botao--fantasma criacao__recomecar" onClick={recomecar}>
            {textoRecomecar}
          </button>
        </div>
        <h1 ref={titulo} tabIndex={-1} className="criacao__titulo">
          {atual.titulo}
        </h1>
        {atual.id === 'nome' && <FaixaLivros aberta />}

        <form
          className="criacao__corpo"
          onSubmit={(e) => {
            e.preventDefault()
            avancar()
          }}
        >
          <Componente r={r} mudar={mudar} editando={editando} temRegistroDaCriacao={!!original?.daCriacao} />

          <p className="aviso-campo" role="alert" ref={aviso}>
            {erro}
          </p>

          <div className="criacao__navegacao">
            <button type="button" className="botao" onClick={() => mudar({ passo: passo - 1 })} disabled={passo === 0}>
              <Icone nome="voltar" />
              Voltar
            </button>
            {editando && passo < PASSOS.length - 1 && (
              <button type="button" className="botao botao--primario criacao__salvar-baixo" onClick={salvarDeAgora}>
                Salvar
              </button>
            )}
            <button type="submit" className={editando && passo < PASSOS.length - 1 ? 'botao' : 'botao botao--primario'}>
              {passo === PASSOS.length - 1 ? (editando ? 'Salvar alterações' : 'Criar personagem') : 'Próximo'}
              {passo < PASSOS.length - 1 && <Icone nome="avancar" />}
            </button>
          </div>
        </form>
        <Dialogo
          aberto={confirmandoTroca}
          titulo="Trocar o equipamento?"
          aoFechar={() => setConfirmandoTroca(false)}
          rodape={
            <>
              <button type="button" className="botao" onClick={() => setConfirmandoTroca(false)}>
                Cancelar
              </button>
              <button type="button" className="botao botao--primario" onClick={() => gravar(true)}>
                Trocar e salvar
              </button>
            </>
          }
        >
          <p>O inventário e as moedas inteiros serão substituídos, inclusive o que o personagem ganhou jogando.</p>
        </Dialogo>
      </main>
    </>
  )
}

function PassoMagias({ r, mudar }: PropsPasso) {
  const base = useMemo(() => previaDoPersonagem(r), [r])
  if (!base) return <p className="aviso">Falta completar os atributos. Volte a esse passo.</p>
  const p = comMagias(base, r.magias ?? [])
  const falta = faltaEscolherMagias(p)
  const partes = [
    falta.truques > 0 ? `${falta.truques} ${falta.truques === 1 ? 'truque' : 'truques'}` : null,
    falta.conhecidas > 0 ? `${falta.conhecidas} ${falta.conhecidas === 1 ? 'magia conhecida' : 'magias conhecidas'}` : null,
    !temGrimorio(p) && falta.preparadas > 0 ? `${falta.preparadas} ${falta.preparadas === 1 ? 'magia preparada' : 'magias preparadas'}` : null,
  ].filter(Boolean)
  // No grimório a magia entra sem preparar: a preparação é escolhida no passo seguinte.
  const guardar = (novo: Personagem) => {
    if (!temGrimorio(p)) return mudar({ magias: novo.magias })
    const antes = new Set(p.magias.map((x) => x.id))
    mudar({ magias: novo.magias.map((x) => (antes.has(x.id) || MAGIA_POR_ID[x.id]?.nivel === 0 ? x : { ...x, preparada: false })) })
  }
  return (
    <div className="formulario formulario--magias">
      <p className="suave">
        Marque os truques e as magias
        {obterClasse(r.classeId).conjuracao ? ` de ${obterClasse(r.classeId).nome.toLowerCase()}` : ''}. Os limites vêm da classe e do nível. Depois de criada, a ficha
        só troca magias quando a regra permite.
      </p>
      <SeletorDeMagias
        p={p}
        aoMudar={guardar}
        contexto={{ tipo: 'criacao' }}
        travadas={magiasTravadas(r.classeId, r.subclasseId, r.nivel, r.escolhasDeClasse)}
      />
      <p className="campo__ajuda" role="status">
        {partes.length > 0 ? `Ainda ${partes.length === 1 && partes[0]!.startsWith('1 ') ? 'falta' : 'faltam'} ${partes.join(', ')}. Pode seguir e completar depois.` : 'Escolhas completas.'}
      </p>
    </div>
  )
}

function PassoPreparadas({ r, mudar }: PropsPasso) {
  const p = montarComMagias(r)
  if (!p) return <p className="aviso">Falta completar os atributos ou as escolhas de nível. Volte a esses passos.</p>
  const falta = faltaEscolherMagias(p).preparadas
  const noGrimorio = contagemDeMagias(p).conhecidas
  return (
    <div className="formulario formulario--magias">
      <p className="suave">Das magias do grimório, marque as que ficam preparadas. Dá para trocar na ficha.</p>
      <SeletorDePreparadas p={p} aoMudar={(novo) => mudar({ magias: novo.magias })} />
      <p className="campo__ajuda" role="status">
        {noGrimorio === 0
          ? 'O grimório está vazio. Volte ao passo Magias para escolher.'
          : falta > 0
            ? `Ainda ${falta === 1 ? 'falta 1 magia preparada' : `faltam ${falta} magias preparadas`}. Pode seguir e completar depois.`
            : 'Escolhas completas.'}
      </p>
    </div>
  )
}

function PassoRevisao({ r }: PropsPasso) {
  const p = montarComMagias(r)
  if (!p) return <p className="aviso">Falta completar os atributos ou as escolhas de nível. Volte a esses passos.</p>
  const f = calcularFicha(p)
  const destaques = [
    ['Nível', p.nivel],
    ['CA', f.ca.valor],
    ['PV', f.pvMaximo],
    ['Iniciativa', sinal(f.iniciativa)],
    ['Deslocamento', `${formatarNumero(f.deslocamento)} m`],
    ['Proficiência', sinal(f.proficiencia)],
    ['Percepção passiva', f.percepcaoPassiva],
  ] as const
  return (
    <div className="formulario revisao">
      <header className="revisao__cabeca">
        <h2>{p.nome}</h2>
        <p className="rotulo">{resumoPersonagem(p)}</p>
        {p.conceito && <p className="suave">{p.conceito}</p>}
      </header>
      {(p.historia.objetivo || p.historia.tendencia) && (
        <dl className="definicoes">
          {p.historia.objetivo && (
            <>
              <dt>Objetivo</dt>
              <dd>{p.historia.objetivo}</dd>
            </>
          )}
          {p.historia.tendencia && (
            <>
              <dt>Tendência</dt>
              <dd>{p.historia.tendencia}</dd>
            </>
          )}
        </dl>
      )}
      <div className="revisao__numeros">
        <section className="bloco">
          <h3>Combate</h3>
          <dl className="destaques destaques--sete numeros">
            {destaques.map(([nome, valor]) => (
              <div key={nome}>
                <dt className="rotulo">{nome}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="bloco">
          <h3>Atributos</h3>
          <dl className="destaques destaques--seis numeros">
            {Object.entries(f.atributos).map(([id, a]) => (
              <div key={id}>
                <dt className="rotulo">{NOME_ATRIBUTO[id as keyof typeof NOME_ATRIBUTO]}</dt>
                <dd>
                  {a.valor} <span className="suave">({sinal(a.modificador)})</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <section className="bloco">
        <h3>Perícias com proficiência</h3>
        <p>
          {f.pericias
            .filter((x) => x.grau > 0)
            .map((x) => `${x.nome} ${sinal(x.bonus)}${x.grau === 2 ? ' (especialização)' : ''}`)
            .join(' · ')}
        </p>
      </section>
      <section className="bloco">
        <h3>Ataques</h3>
        <p>{f.ataques.map((a) => `${a.nome} ${sinal(a.bonusAtaque)}, ${a.dano} ${a.tipoDano}`).join(' · ')}</p>
      </section>
      {(p.magias.length > 0 || f.magiasDeTalento > 0) && (
        <section className="bloco">
          <h3>Magias</h3>
          <p>
            {[...new Map([...magiasSempre(p), ...magiasDoPersonagem(p), ...magiasDeTalentos(p).map((x) => x.magia)].map((m) => [m.id, m])).values()]
              .map((m) => `${m.nome}${m.nivel === 0 ? ' (truque)' : ''}`)
              .join(' · ')}
          </p>
        </section>
      )}
      <p className="suave">Tudo pode ser ajustado na ficha depois.</p>
    </div>
  )
}
