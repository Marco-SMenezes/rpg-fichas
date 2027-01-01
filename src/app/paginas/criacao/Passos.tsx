import { useState, type ReactNode } from 'react'
import { ATRIBUTOS, DESCRICAO_PERICIA, NOME_ATRIBUTO, NOME_PERICIA, PONTOS_DISPONIVEIS } from '../../../regras/dnd5e/dados/atributos'
import { descricaoDaFerramenta } from '../../../regras/dnd5e/dados/ferramentas'
import { TALENTO_POR_ID } from '../../../regras/dnd5e/dados/talentos'
import { ANTECEDENTES, CLASSES, RACAS, obterAntecedente, obterClasse, obterRaca, obterSubraca } from '../../../regras/dnd5e/dados'
import { buscarItem } from '../../../regras/dnd5e/dados/equipamento'
import { IDIOMAS } from '../../../regras/dnd5e/dados/racas'
import { modificador } from '../../../regras/dnd5e/motor/calculos'
import {
  custoCompraPontos,
  ferramentasRepetidas,
  opcoesDeEspecializacao,
  opcoesDePericiaDaClasse,
  periciasDosTalentos,
  periciasFixas,
  periciasRepetidas,
  armasDoCoringa,
  moedasDoEquipamentoDaClasse,
  rolar4d6,
  rolarDado,
  todasAsPericias,
} from '../../../regras/dnd5e/motor/criacao'
import { EDICAO_PADRAO, edicaoDoItem, type Edicao } from '../../../regras/dnd5e/edicoes'
import { filtrarPorLivros, siglaDaPagina, type LivroId } from '../../../regras/dnd5e/livros'
import { useLivrosAtivos } from '../../livros'
import type { Atributo, Especializavel, Habilidade, PericiaId, ValoresAtributos } from '../../../regras/dnd5e/tipos'
import { sinal } from '../../../rolagem/rolagem'
import { SeloEdicao } from '../../componentes/SeloEdicao'
import { CamposHistoria } from '../../componentes/CamposHistoria'
import { EditorIncremento } from '../../componentes/EditorIncremento'
import { opcoesJaUsadas, SeletorEscolha } from '../../componentes/SeletorEscolha'
import { SeletorGenero } from '../../componentes/SeletorGenero'
import { CampoRetrato } from '../../componentes/CampoRetrato'
import { SeletorTalento } from '../../componentes/SeletorTalento'
import { EscolhaEmPainel } from '../../componentes/EscolhaEmPainel'
import { Contador } from '../../componentes/Contador'
import { atributosDoAumento, aumentosDaEspecieValem, pesosDosAumentosLivres } from '../../../regras/dnd5e/motor/ficha'
import { detalheDaOpcaoDeEquipamento, nomeItens } from './equipamento'
import { ItensComDescricao } from './ItensComDescricao'
import { RIQUEZA_INICIAL, compraDisponivel, resultadoDaCompra, rolarRiqueza } from '../../../regras/dnd5e/loja'
import { Loja, emPo } from './Loja'
import { atributosAntesDoNivel, aumentosDaCriacao, planoDeNiveis } from './niveis'
import { semIdiomasConhecidos } from '../../../regras/dnd5e/motor/idiomas'
import { faltaRacaDoTalento } from '../../../regras/dnd5e/motor/progressao'
import { idiomasDoRascunho } from './previa'
import { atributosBase, conjuntoDeValores, type Rascunho } from './rascunho'
import { agruparPorVersao, diferencasDaClasse, diferencasDaEspecie, diferencasDoAntecedente, type DiferencasDeVersoes } from './versoes'

export interface PropsPasso {
  r: Rascunho
  mudar: (parcial: Partial<Rascunho>) => void
  /** Editando uma ficha que já existe: a edição das regras e o nível não mudam por aqui. */
  editando?: boolean
  /** A ficha editada registra o que veio da criação: refazer o equipamento troca só isso. */
  temRegistroDaCriacao?: boolean
}

/** "GXT p. 59", "LdJ24 p. 168"; sem página (regra de fora dos livros), nada. */
const pag = (item: { fonte?: LivroId; pagina: number | null }) => (item.pagina ? siglaDaPagina(item) : '')

function ListaHabilidades({ itens }: { itens: Habilidade[] }) {
  return (
    <ul className="habilidades-curtas">
      {itens.map((h) => (
        <li key={h.id}>
          <strong>{h.nome}.</strong> {h.resumo} {h.pagina && <span className="suave">({pag(h)})</span>}
        </li>
      ))}
    </ul>
  )
}

function Opcao({
  tipo = 'radio',
  nome,
  marcado,
  desativado,
  aoMudar,
  titulo,
  detalhe,
}: {
  tipo?: 'radio' | 'checkbox'
  nome: string
  marcado: boolean
  desativado?: boolean
  aoMudar: () => void
  titulo: ReactNode
  detalhe?: ReactNode
}) {
  return (
    <label className="opcao">
      <input type={tipo} name={nome} checked={marcado} disabled={desativado} onChange={aoMudar} />
      <span className="opcao__texto">
        <span className="opcao__titulo">{titulo}</span>
        {detalhe && <span className="opcao__detalhe">{detalhe}</span>}
      </span>
    </label>
  )
}

/**
 * Lista de opções em que o item de E5 e o de E5.5 do mesmo nome ficam juntos num cartão, cada um com o que tem de próprio.
 * Item que existe numa versão só aparece como opção comum.
 */
function ListaDeVersoes<T extends { id: string; nome: string; fonte?: LivroId }>({
  itens,
  nome,
  marcadoId,
  escolher,
  detalhe,
  diferencas,
  edicao,
}: {
  /** Edição da ficha: é a versão que vem marcada ao escolher um item que tem as duas. */
  edicao?: Edicao
  itens: T[]
  nome: string
  marcadoId: string
  escolher: (item: T) => void
  detalhe: (item: T) => ReactNode
  diferencas: (e5: T, e55: T) => DiferencasDeVersoes
}) {
  const grupos = agruparPorVersao(itens)
  const opcao = (x: T, extra?: string[]) => (
    <Opcao
      key={x.id}
      nome={nome}
      marcado={x.id === marcadoId}
      aoMudar={() => escolher(x)}
      titulo={<>{x.nome}<SeloEdicao item={x} /></>}
      detalhe={
        <>
          {detalhe(x)}
          {extra && extra.length > 0 && (
            <ul className="opcao__diferencas">
              {extra.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
        </>
      }
    />
  )
  // O item aparece uma vez só na lista; a escolha da versão fica num bloco à parte, abaixo de toda a lista.
  const doEscolhido = grupos.find((g) => g.versoes.length > 1 && g.versoes.some((x) => x.id === marcadoId))
  return (
    <>
      <div className="lista-opcoes">
        {grupos.map((g) =>
          g.versoes.length < 2 ? (
            opcao(g.versoes[0]!)
          ) : (
            <Opcao
              key={g.chave}
              nome={`${nome}-grupo`}
              marcado={g === doEscolhido}
              aoMudar={() => escolher(g.versoes.find((x) => edicaoDoItem(x) === (edicao ?? EDICAO_PADRAO)) ?? g.versoes[0]!)}
              titulo={g.versoes[0]!.nome}
              detalhe={g === doEscolhido ? detalhe(g.versoes.find((x) => x.id === marcadoId)!) : 'Existe nas edições E5 e E5.5'}
            />
          ),
        )}
      </div>
      {doEscolhido && (
        <fieldset className="versoes__versao">
          <legend className="rotulo">Versão de {doEscolhido.versoes[0]!.nome}</legend>
          <div className="versoes__lista">
            {(() => {
              const [e5, e55] = doEscolhido.versoes as [T, T]
              const d = diferencas(e5, e55)
              return (
                <>
                  {opcao(e5, d.e5)}
                  {opcao(e55, d.e55)}
                </>
              )
            })()}
          </div>
        </fieldset>
      )}
    </>
  )
}

/* ---------- 1. Nome e conceito ---------- */
export function PassoNome({ r, mudar }: PropsPasso) {
  return (
    <div className="formulario">
      <CampoRetrato valor={r.retrato} nome={r.nome} aoMudar={(retrato) => mudar({ retrato })} />
      <label className="campo">
        <span className="rotulo">Nome do personagem</span>
        <input value={r.nome} onChange={(e) => mudar({ nome: e.target.value })} placeholder="Lia Folhaverde…" autoComplete="off" />
      </label>
      <label className="campo">
        <span className="rotulo">Conceito</span>
        <input
          value={r.conceito}
          onChange={(e) => mudar({ conceito: e.target.value })}
          placeholder="Batedora que fugiu de uma guilda…"
          autoComplete="off"
        />
        <span className="campo__ajuda">Uma frase sobre quem é o personagem. Opcional.</span>
      </label>
      <SeletorGenero valor={r.historia.genero} aoMudar={(v) => mudar({ historia: { ...r.historia, genero: v } })} />
      <label className="campo">
        <span className="rotulo">Jogador</span>
        <input value={r.jogador} onChange={(e) => mudar({ jogador: e.target.value })} placeholder="Seu nome…" autoComplete="given-name" />
      </label>
    </div>
  )
}

/* ---------- 2. Raça ---------- */
const textoAumentos = (a: Partial<Record<Atributo, number>>) =>
  ATRIBUTOS.every((x) => a[x.id] === 1)
    ? '+1 em todos'
    : ATRIBUTOS.filter((x) => a[x.id])
        .map((x) => `${x.nome} ${sinal(a[x.id]!)}`)
        .join(', ')

export function PassoRaca({ r, mudar }: PropsPasso) {
  const ativos = useLivrosAtivos()
  const raca = obterRaca(r.racaId)
  // Sub-raça de livro desligado some, menos a já escolhida.
  const subracasVisiveis = (x: typeof raca) => filtrarPorLivros(x.subracas, ativos, (s) => s.id === r.subracaId)
  const subraca = obterSubraca(raca, r.subracaId)
  const fontes = [raca, ...(subraca ? [subraca] : [])]
  const esc = r.escolhasRaciais
  const mudarEscolhas = (parcial: Partial<typeof esc>) => mudar({ escolhasRaciais: { ...esc, ...parcial } })
  const aumentosEscolha = aumentosDaEspecieValem(r, raca) ? fontes.find((x) => x.aumentosEscolha)?.aumentosEscolha : undefined
  const distribuicoes = aumentosEscolha?.distribuicoes ?? []
  const pesosDosAumentos = aumentosEscolha ? pesosDosAumentosLivres([aumentosEscolha], esc.distribuicao) : []
  const textoDistribuicao = (d: number[]) => (d.every((x) => x === d[0]) ? `+${d[0]} em ${d.length} atributos` : `${d.map((x) => `+${x}`).join(' e ')}`)
  const qtdPericias = fontes.reduce((n, x) => n + (x.periciasEscolha ?? 0), 0)
  const escolhaFerramenta = fontes.find((x) => x.escolhaFerramenta)?.escolhaFerramenta
  const atributosDeConjuracao = Array.from(new Set(fontes.flatMap((x) => x.conjuracao ?? [])))
  const tamanhos = fontes.flatMap((x) => x.tamanhos ?? [])
  const periciasDaRaca = fontes.flatMap((x) => x.pericias)
  const opcoesDePericia = fontes.find((x) => x.periciasEscolhaOpcoes)?.periciasEscolhaOpcoes
  const alternar = <T,>(lista: T[], item: T, limite: number) =>
    lista.includes(item) ? lista.filter((x) => x !== item) : lista.length < limite ? [...lista, item] : lista

  return (
    <div className="formulario">
      <fieldset className="grupo">
        <legend className="rotulo">Raça</legend>
        
          <ListaDeVersoes
            itens={filtrarPorLivros(RACAS, ativos, (x) => x.id === r.racaId)}
            nome="raca"
            marcadoId={r.racaId}
            edicao={r.edicao}
            escolher={(x) =>
              mudar({
                racaId: x.id,
                subracaId: subracasVisiveis(x)[0]?.id ?? null,
                escolhasRaciais: { aumentos: [], pericias: [], ferramenta: '', ancestral: '', talento: null },
                idiomasEscolhidos: [],
              })
            }
            detalhe={(x) =>
              `${(aumentosDaEspecieValem(r, x) && textoAumentos(x.aumentos)) || (edicaoDoItem(x) === '2024' || r.edicao === '2024' ? 'sem aumento de atributo' : 'à escolha')} · ${String(x.deslocamento).replace('.', ',')} m · ${siglaDaPagina(x)}`
            }
            diferencas={diferencasDaEspecie}
          />
      </fieldset>
      {subracasVisiveis(raca).length > 0 && (
        <fieldset className="grupo">
          <legend className="rotulo">{raca.rotuloDaSubraca ?? 'Sub-raça'}</legend>
          <div className="lista-opcoes">
            {subracasVisiveis(raca).map((s) => (
              <Opcao
                key={s.id}
                nome="subraca"
                marcado={s.id === r.subracaId}
                aoMudar={() => mudar({ subracaId: s.id, idiomasEscolhidos: [] })}
                titulo={<>{s.nome}<SeloEdicao item={s} /></>}
                detalhe={[textoAumentos(s.aumentos), s.resumo, siglaDaPagina(s)].filter(Boolean).join(' · ')}
              />
            ))}
          </div>
        </fieldset>
      )}

      {raca.ancestrais && (
        <fieldset className="grupo">
          <legend className="rotulo">Ancestral dracônico</legend>
          <div className="lista-opcoes lista-opcoes--duas">
            {raca.ancestrais.map((a) => (
              <Opcao
                key={a.id}
                nome="ancestral"
                marcado={esc.ancestral === a.id}
                aoMudar={() => mudarEscolhas({ ancestral: a.id })}
                titulo={a.nome}
                detalhe={`${a.dano} · ${a.area} · resistência de ${NOME_ATRIBUTO[a.teste]}`}
              />
            ))}
          </div>
          <p className="campo__ajuda">Define o dano do sopro e a resistência (LdJ p. 34).</p>
        </fieldset>
      )}

      {aumentosEscolha && distribuicoes.length > 1 && (
        <fieldset className="grupo">
          <legend className="rotulo">Aumentos de atributo</legend>
          <div className="lista-opcoes">
            {distribuicoes.map((d, i) => (
              <Opcao
                key={i}
                nome="distribuicao-racial"
                marcado={(esc.distribuicao ?? 0) === i}
                aoMudar={() => mudarEscolhas({ distribuicao: i, aumentos: esc.aumentos.slice(0, d.length) })}
                titulo={textoDistribuicao(d)}
              />
            ))}
          </div>
        </fieldset>
      )}

      {aumentosEscolha && (
        <fieldset className="grupo">
          <legend className="rotulo numeros">
            {distribuicoes.length
              ? `Atributos à escolha: o primeiro marcado leva +${pesosDosAumentos[0] ?? 1} (${esc.aumentos.length}/${pesosDosAumentos.length})`
              : `+1 em ${aumentosEscolha.quantidade} atributos à escolha (${esc.aumentos.length}/${aumentosEscolha.quantidade})`}
          </legend>
          <div className="lista-opcoes lista-opcoes--duas">
            {ATRIBUTOS.filter((a) => !aumentosEscolha.excluir.includes(a.id)).map((a) => (
              <Opcao
                key={a.id}
                tipo="checkbox"
                nome="aumento-racial"
                marcado={esc.aumentos.includes(a.id)}
                desativado={!esc.aumentos.includes(a.id) && esc.aumentos.length >= pesosDosAumentos.length}
                aoMudar={() => mudarEscolhas({ aumentos: alternar(esc.aumentos, a.id, pesosDosAumentos.length) })}
                titulo={a.nome}
              />
            ))}
          </div>
        </fieldset>
      )}

      {qtdPericias > 0 && (
        <fieldset className="grupo">
          <legend className="rotulo numeros">
            Perícias à escolha ({esc.pericias.length}/{qtdPericias})
          </legend>
          <div className="lista-opcoes lista-opcoes--duas">
            {todasAsPericias()
              .filter((p) => !periciasDaRaca.includes(p) && (!opcoesDePericia || opcoesDePericia.includes(p)))
              .map((p) => (
                <Opcao
                  key={p}
                  tipo="checkbox"
                  nome="pericia-racial"
                  marcado={esc.pericias.includes(p)}
                  desativado={!esc.pericias.includes(p) && esc.pericias.length >= qtdPericias}
                  aoMudar={() => mudarEscolhas({ pericias: alternar(esc.pericias, p, qtdPericias) })}
                  titulo={NOME_PERICIA[p]}
                  detalhe={DESCRICAO_PERICIA[p]}
                />
              ))}
          </div>
        </fieldset>
      )}

      {raca.talento && (
        <fieldset className="grupo">
          <legend className="rotulo">{edicaoDoItem(raca) === '2024' ? 'Talento de Origem (Versátil)' : 'Talento do humano variante'}</legend>
          <p className="campo__ajuda">
            {edicaoDoItem(raca) === '2024'
              ? 'O traço Versátil dá um talento de Origem; Habilidoso é o recomendado pelo livro. Aparecem os talentos de Origem dos livros ligados.'
              : 'Regra opcional (LdJ p. 31): combine com o Mestre. Pré-requisitos de atributo e classe são conferidos no passo Atributos.'}
          </p>
          <SeletorTalento
            valor={esc.talento}
            categoria={edicaoDoItem(raca) === '2024' ? 'origem' : undefined}
            aoMudar={(talento) => mudarEscolhas({ talento })}
            bloqueio={(t) => faltaRacaDoTalento(t, r.racaId, r.subracaId)}
            idiomasConhecidos={idiomasDoRascunho(r)}
          />
        </fieldset>
      )}

      {atributosDeConjuracao.length > 1 && (
        <fieldset className="grupo">
          <legend className="rotulo">Atributo de conjuração da espécie</legend>
          <div className="lista-opcoes">
            {atributosDeConjuracao.map((a) => (
              <Opcao
                key={a}
                nome="conjuracao-racial"
                marcado={esc.conjuracao === a}
                aoMudar={() => mudarEscolhas({ conjuracao: a })}
                titulo={NOME_ATRIBUTO[a]}
              />
            ))}
          </div>
          <p className="campo__ajuda">Vale para as magias que a espécie ou a linhagem dá.</p>
        </fieldset>
      )}

      {tamanhos.length > 1 && (
        <fieldset className="grupo">
          <legend className="rotulo">Tamanho</legend>
          <div className="lista-opcoes">
            {tamanhos.map((t) => (
              <Opcao key={t} nome="tamanho-racial" marcado={(esc.tamanho ?? raca.tamanho) === t} aoMudar={() => mudarEscolhas({ tamanho: t })} titulo={t} />
            ))}
          </div>
        </fieldset>
      )}

      {escolhaFerramenta && (
        <fieldset className="grupo">
          <legend className="rotulo">{escolhaFerramenta.rotulo}</legend>
          <div className="lista-opcoes">
            {escolhaFerramenta.opcoes.map((o) => (
              <Opcao
                key={o}
                nome="ferramenta-racial"
                marcado={esc.ferramenta === o}
                aoMudar={() => mudarEscolhas({ ferramenta: o })}
                titulo={o}
                detalhe={descricaoDaFerramenta(o)}
              />
            ))}
          </div>
        </fieldset>
      )}

      <section className="bloco">
        <h3>Traços</h3>
        <ListaHabilidades itens={[...raca.tracos, ...(subraca?.tracos ?? [])]} />
        <p className="suave">
          Tamanho {(tamanhos.length > 1 ? (esc.tamanho ?? raca.tamanho) : raca.tamanho).toLowerCase()} · idiomas: {[...raca.idiomas, ...(subraca?.idiomas ?? [])].join(', ')}
          {fontes.some((x) => x.idiomasExtras) ? ' e mais um à escolha (no passo Antecedente)' : ''}.
        </p>
      </section>
    </div>
  )
}

/* ---------- 3. Classe ---------- */
/** "A tradição arcana (…) é escolhida ao chegar ao 2º nível": o artigo acompanha o nome e cada nome sai uma vez só. */
function fraseDaSubclasse(nome: string, lista: { nome: string }[], nivel: number): string {
  const feminino = /^(tradição|origem|ordem|senda|escola|especialidade)/i.test(nome)
  const nomes = [...new Set(lista.map((s) => s.nome))].join(', ')
  return `${feminino ? 'A' : 'O'} ${nome.toLowerCase()} (${nomes}) é ${feminino ? 'escolhida' : 'escolhido'} ao chegar ao ${nivel}º nível.`
}

export function PassoClasse({ r, mudar, editando }: PropsPasso) {
  const ativos = useLivrosAtivos()
  const classe = obterClasse(r.classeId)
  return (
    <div className="formulario">
      <fieldset className="grupo">
        <legend className="rotulo">Classe</legend>
        
          <ListaDeVersoes
            itens={filtrarPorLivros(CLASSES, ativos, (c) => c.id === r.classeId).filter(
              // Editando uma ficha, a edição das regras dela não muda: só as classes dessa edição.
              (c) => !editando || edicaoDoItem(c) === (r.edicao ?? '2014') || c.id === r.classeId,
            )}
            nome="classe"
            marcadoId={r.classeId}
            edicao={r.edicao}
            escolher={(c) =>
              mudar({
                classeId: c.id,
                // A edição da ficha acompanha a versão da classe escolhida (E5 ou E5.5).
                ...(editando ? {} : { edicao: edicaoDoItem(c) }),
                periciasEscolhidas: [],
                especializacoes: [],
                equipamento: {},
                comprarComOuro: false,
                ouroRolado: 0,
                compras: {},
                subclasseId: null,
                incrementos: {},
                especializacoesExtras: [],
                escolhasDeClasse: {},
                armasEscolhidas: {},
                pvModo: 'media',
                pvRolagens: [],
              })
            }
            detalhe={(c) => `Dado de vida d${c.dadoDeVida} · resistências ${c.resistencias.map((a) => NOME_ATRIBUTO[a]).join(' e ')} · ${siglaDaPagina(c)}`}
            diferencas={diferencasDaClasse}
          />
      </fieldset>
      <label className="campo campo--curto">
        <span className="rotulo">{editando ? 'Nível' : 'Nível inicial'}</span>
        <select value={r.nivel} disabled={editando} onChange={(e) => mudar({ nivel: Number(e.target.value) })}>
          {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}º nível
            </option>
          ))}
        </select>
        <span className="campo__ajuda">
          {editando
            ? 'O nível muda pelo botão Subir de nível, na ficha. As escolhas de cada nível aparecem no passo Níveis.'
            : 'Para campanhas que começam acima do 1º nível. As escolhas de cada nível aparecem num passo próprio.'}
        </span>
      </label>
      <section className="bloco">
        <h3>Proficiências</h3>
        <dl className="definicoes">
          <dt>Armaduras</dt>
          <dd>
            {classe.armaduras.length
              ? classe.armaduras.map((a) => ({ leve: 'leves', media: 'médias', pesada: 'pesadas', escudo: 'escudos' })[a]).join(', ')
              : 'nenhuma'}
          </dd>
          <dt>Armas</dt>
          <dd>
            {[
              ...classe.armas.categorias.map((c) => (c === 'simples' ? 'simples' : 'marciais')),
              ...classe.armas.especificas.map((id) => buscarItem(id)?.nome.toLowerCase()),
            ].join(', ')}
          </dd>
          <dt>Ferramentas</dt>
          <dd>
            {classe.ferramentas.length
              ? classe.ferramentas.map((nome) => (
                  <span key={nome} className="definicoes__item">
                    {nome} <span className="suave">({descricaoDaFerramenta(nome)})</span>
                  </span>
                ))
              : classe.escolhas?.some((e) => e.id === 'ferramenta')
                ? 'uma à escolha'
                : 'nenhuma'}
          </dd>
          <dt>Perícias</dt>
          <dd>
            {classe.pericias.quantidade} entre {classe.pericias.opcoes.map((p) => NOME_PERICIA[p]).join(', ')}
          </dd>
        </dl>
      </section>
      {classe.nivelSubclasse === 1 && (
        <fieldset className="grupo">
          <legend className="rotulo">{classe.nomeSubclasse}</legend>
          <div className="lista-opcoes">
            {filtrarPorLivros(classe.subclasses, ativos, (s) => s.id === r.subclasseId).map((s) => (
              <Opcao
                key={s.id}
                nome="subclasse-inicial"
                marcado={r.subclasseId === s.id}
                aoMudar={() => mudar({ subclasseId: s.id })}
                titulo={<>{s.nome}<SeloEdicao item={s} /></>}
                detalhe={`${s.resumo} ${siglaDaPagina(s)}${edicaoDoItem(s) !== edicaoDoItem(classe) ? ` · escrita para a ${edicaoDoItem(s) === '2014' ? 'E5' : 'E5.5'}` : ''}`}
              />
            ))}
          </div>
        </fieldset>
      )}
      {[...(classe.escolhas ?? []), ...(classe.nivelSubclasse === 1 ? (classe.subclasses.find((s) => s.id === r.subclasseId)?.escolhas ?? []) : [])]
        .filter((e) => e.nivel === 1)
        .map((e) => (
          <SeletorEscolha
            key={e.id}
            escolha={e}
            valor={r.escolhasDeClasse[e.id]}
            bloqueadas={opcoesJaUsadas(e.id, r.escolhasDeClasse)}
            escolhas={r.escolhasDeClasse}
            magias={(r.magias ?? []).map((m) => m.id)}
            subclasseId={r.subclasseId}
            idiomasConhecidos={idiomasDoRascunho(r)}
            aoMudar={(v) => mudar({ escolhasDeClasse: { ...r.escolhasDeClasse, [e.id]: v } })}
          />
        ))}
      <section className="bloco">
        <h3>No 1º nível</h3>
        <ListaHabilidades itens={classe.habilidades.filter((h) => h.nivel === 1)} />
        <p className="suave">
          {fraseDaSubclasse(classe.nomeSubclasse, filtrarPorLivros(classe.subclasses, ativos, (s) => s.id === r.subclasseId), classe.nivelSubclasse)}
        </p>
      </section>
    </div>
  )
}

/** Antecedente de 2024: +2 e +1 em dois atributos dele, ou +1 em cada um dos três. */
function AumentosDoAntecedente({ r, mudar, atributos }: PropsPasso & { atributos: Atributo[] }) {
  const atual = r.aumentosDoAntecedente ?? {}
  // Antecedente 5.0 não lista atributos: a escolha é entre os seis, e o +1 em três se marca um a um.
  const livre = atributos.length > 3
  const marcados = Object.keys(atual) as Atributo[]
  const [tresLivre, setTresLivre] = useState(() => marcados.length > 0 && Object.values(atual).every((v) => v === 1))
  const tres = livre ? tresLivre : marcados.length === 3
  const em = (valor: number) => atributos.find((a) => atual[a] === valor) ?? ''
  const definir = (valor: number, atributo: string) => {
    const novo: Partial<ValoresAtributos> = {}
    for (const a of atributos) if (atual[a] && atual[a] !== valor) novo[a] = atual[a]
    // O mesmo atributo não leva +2 e +1: quem foi escolhido agora sai do outro valor.
    if (atributo) {
      delete novo[atributo as Atributo]
      novo[atributo as Atributo] = valor
    }
    mudar({ aumentosDoAntecedente: novo })
  }
  const modo = (como: 'dois' | 'tres') => {
    setTresLivre(como === 'tres')
    mudar({ aumentosDoAntecedente: como === 'tres' && !livre ? Object.fromEntries(atributos.map((a) => [a, 1])) : {} })
  }
  const lista = livre ? 'qualquer atributo' : atributos.map((a) => NOME_ATRIBUTO[a]).join(', ')
  return (
    <fieldset className="grupo">
      <legend className="rotulo">{livre ? 'Aumento de atributo' : 'Aumento de atributo do antecedente'}</legend>
      <div className="lista-opcoes">
        <Opcao
          nome="aumento-antecedente"
          marcado={!tres}
          aoMudar={() => modo('dois')}
          titulo="+2 em um e +1 em outro"
          detalhe={lista}
        />
        <Opcao
          nome="aumento-antecedente"
          marcado={tres}
          aoMudar={() => modo('tres')}
          titulo={livre ? '+1 em três atributos' : '+1 em cada um dos três'}
          detalhe={lista}
        />
      </div>
      {tres && livre && (
        <div className="lista-opcoes">
          {atributos.map((a) => (
            <label key={a} className="opcao">
              <input
                type="checkbox"
                checked={marcados.includes(a)}
                disabled={!marcados.includes(a) && marcados.length >= 3}
                onChange={(e) =>
                  mudar({ aumentosDoAntecedente: Object.fromEntries((e.target.checked ? [...marcados, a] : marcados.filter((x) => x !== a)).map((x) => [x, 1])) })
                }
              />
              <span className="opcao__texto">
                <span className="opcao__titulo">{NOME_ATRIBUTO[a]}</span>
              </span>
            </label>
          ))}
        </div>
      )}
      {!tres && (
        <>
          <label className="campo">
            <span className="rotulo">+2 em</span>
            <select aria-label="+2 em" value={em(2)} onChange={(e) => definir(2, e.target.value)}>
              <option value="">Escolha…</option>
              {atributos.map((a) => (
                <option key={a} value={a}>
                  {NOME_ATRIBUTO[a]}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span className="rotulo">+1 em</span>
            <select aria-label="+1 em" value={em(1)} onChange={(e) => definir(1, e.target.value)}>
              <option value="">Escolha…</option>
              {atributos.map((a) => (
                <option key={a} value={a}>
                  {NOME_ATRIBUTO[a]}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
    </fieldset>
  )
}

/* ---------- 4. Antecedente ---------- */
export function PassoAntecedente({ r, mudar }: PropsPasso) {
  const ativos = useLivrosAtivos()
  const antecedente = obterAntecedente(r.antecedenteId)
  const aumentaveis = atributosDoAumento(r)
  const repetidas = ferramentasRepetidas(r.classeId, r.antecedenteId)
  const escolha = antecedente.escolhaFerramenta
  const ferramentas = r.ferramentasEscolhidas
  const definirFerramenta = (indice: number, valor: string) => {
    const nova = [...ferramentas]
    nova[indice] = valor
    mudar({ ferramentasEscolhidas: nova })
  }
  return (
    <div className="formulario">
      <fieldset className="grupo">
        <legend className="rotulo">Antecedente</legend>
        
          <ListaDeVersoes
            itens={filtrarPorLivros(ANTECEDENTES, ativos, (a) => a.id === r.antecedenteId)}
            nome="antecedente"
            marcadoId={r.antecedenteId}
            edicao={r.edicao}
            escolher={(a) =>
              mudar({
                antecedenteId: a.id,
                ferramentasEscolhidas: [],
                periciasEscolhidas: [],
                especializacoes: [],
                aumentosDoAntecedente: undefined,
                talentoDoAntecedente: undefined,
              })
            }
            detalhe={(a) => `${a.pericias.map((p) => NOME_PERICIA[p]).join(', ')} · ${a.moedasPo} po · ${siglaDaPagina(a)}`}
            diferencas={(e5, e55) => diferencasDoAntecedente(e5, e55, !!aumentaveis)}
          />
      </fieldset>
      <section className="bloco">
        <h3>{antecedente.caracteristica.nome}</h3>
        <p>
          {antecedente.caracteristica.resumo} <span className="suave">({pag({ fonte: antecedente.fonte, pagina: antecedente.caracteristica.pagina })})</span>
        </p>
        {antecedente.ferramentas.length > 0 && (
          <ul className="lista-simples">
            {antecedente.ferramentas.map((nome) => (
              <li key={nome}>
                <strong>{nome}:</strong> <span className="suave">{descricaoDaFerramenta(nome)}</span>
              </li>
            ))}
          </ul>
        )}
        {[...antecedente.ferramentas, escolha?.rotulo].some(Boolean) && (
          <p className="suave">Ferramentas: {[...antecedente.ferramentas, escolha?.rotulo].filter(Boolean).join(', ')}.</p>
        )}
      </section>
      {aumentaveis && <AumentosDoAntecedente key={aumentaveis.length} r={r} mudar={mudar} atributos={aumentaveis} />}
      {antecedente.talento && TALENTO_POR_ID[antecedente.talento] && (
        <fieldset className="grupo">
          <legend className="rotulo">Talento de Origem do antecedente</legend>
          <SeletorTalento
            fixo
            rotulo="Talento"
            valor={{ id: antecedente.talento, escolhas: r.talentoDoAntecedente ?? {} }}
            aoMudar={(t) => mudar({ talentoDoAntecedente: t?.escolhas ?? {} })}
            idiomasConhecidos={idiomasDoRascunho(r)}
          />
        </fieldset>
      )}
      {escolha && (
        <fieldset className="grupo">
          <legend className="rotulo">{escolha.rotulo}</legend>
          {escolha.opcoes.length > 8 ? (
            <EscolhaEmPainel
              titulo={escolha.rotulo}
              opcoes={escolha.opcoes.map((o) => ({ id: o, nome: o, detalhe: descricaoDaFerramenta(o) }))}
              valor={ferramentas[0]}
              aoEscolher={(o) => definirFerramenta(0, o)}
              textoEscolher={`Escolher ${escolha.rotulo.toLowerCase()}`}
            />
          ) : (
            <div className="lista-opcoes">
              {escolha.opcoes.map((o) => (
                <Opcao
                  key={o}
                  nome="ferramenta-antecedente"
                  marcado={ferramentas[0] === o}
                  aoMudar={() => definirFerramenta(0, o)}
                  titulo={o}
                  detalhe={descricaoDaFerramenta(o)}
                />
              ))}
            </div>
          )}
        </fieldset>
      )}
      {repetidas.map((f, i) => {
        const indice = (escolha ? 1 : 0) + i
        return (
          <label key={f} className="campo">
            <span className="rotulo">Ferramenta no lugar de {f.toLowerCase()}</span>
            <input
              value={ferramentas[indice] ?? ''}
              onChange={(e) => definirFerramenta(indice, e.target.value)}
              placeholder="Kit de falsificação…"
              autoComplete="off"
            />
            <span className="campo__ajuda">A classe e o antecedente dão a mesma proficiência, então você escolhe outra ferramenta (LdJ p. 127).</span>
          </label>
        )
      })}
      <EscolhaIdiomas r={r} mudar={mudar} />
    </div>
  )
}

/* ---------- 5. Atributos ---------- */
export function PassoAtributos({ r, mudar }: PropsPasso) {
  const racial = aumentosDaCriacao(r)
  const gastos = custoCompraPontos(r.compra) ?? 0
  const base = atributosBase(r)
  const valores = conjuntoDeValores(r)
  const usados = new Set(Object.values(r.atribuicao).filter((x): x is number => x !== null))

  return (
    <div className="formulario">
      <div className="segmentos" role="group" aria-label="Método">
        {(
          [
            ['compra', 'Compra de pontos'],
            ['padrao', 'Valores padrão'],
            ['rolagem', 'Rolagem 4d6'],
          ] as const
        ).map(([id, nome]) => (
          <button
            key={id}
            type="button"
            aria-pressed={r.metodoAtributos === id}
            onClick={() => mudar({ metodoAtributos: id, atribuicao: { for: null, des: null, con: null, int: null, sab: null, car: null } })}
          >
            {nome}
          </button>
        ))}
      </div>

      {r.metodoAtributos === 'compra' && (
        <p className="nota pontos numeros" aria-live="polite">
          <span className="rotulo pontos__rotulo">Pontos restantes</span>
          <span className="pontos__numero">{PONTOS_DISPONIVEIS - gastos}</span> de {PONTOS_DISPONIVEIS}
          <span className="pontos__palavras"> pontos restantes</span>. Valores de 8 a 15 (LdJ p. 13).
        </p>
      )}
      {r.metodoAtributos === 'padrao' && <p className="nota">Distribua 15, 14, 13, 12, 10 e 8 entre os atributos (LdJ p. 13).</p>}
      {r.metodoAtributos === 'rolagem' && (
        <div className="rolagens">
          <button
            type="button"
            className="botao botao--primario"
            onClick={() =>
              mudar({
                rolagens: Array.from({ length: 6 }, () => rolar4d6()),
                atribuicao: { for: null, des: null, con: null, int: null, sab: null, car: null },
              })
            }
          >
            {r.rolagens.length ? 'Rolar de novo' : 'Rolar 6 vezes 4d6'}
          </button>
          {r.rolagens.length > 0 && (
            <ol className="rolagens__lista numeros">
              {r.rolagens.map((x, i) => (
                <li key={i}>
                  <strong>{x.total}</strong>
                  <span className="suave">{x.dados.join(' ')}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="campo__ajuda">Cada valor soma os três maiores de 4d6 (LdJ p. 13).</p>
        </div>
      )}

      <table className="tabela-atributos numeros">
        <thead>
          <tr>
            <th scope="col">Atributo</th>
            <th scope="col">Base</th>
            <th scope="col">{atributosDoAumento(r) ? 'Antecedente' : 'Raça'}</th>
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {ATRIBUTOS.map(({ id, nome }) => {
            const valorBase = base?.[id] ?? (r.metodoAtributos === 'compra' ? r.compra[id] : null)
            const total = valorBase === null ? null : valorBase + racial[id]
            return (
              <tr key={id}>
                <th scope="row">{nome}</th>
                <td>
                  {r.metodoAtributos === 'compra' ? (
                    <Contador
                      rotulo={nome}
                      valor={r.compra[id]}
                      min={8}
                      max={15}
                      aoMudar={(v) => {
                        const nova = { ...r.compra, [id]: v }
                        if ((custoCompraPontos(nova) ?? Infinity) <= PONTOS_DISPONIVEIS) mudar({ compra: nova })
                      }}
                    />
                  ) : (
                    <select
                      aria-label={`Valor de ${nome}`}
                      value={r.atribuicao[id] ?? ''}
                      disabled={valores.length === 0}
                      onChange={(e) => mudar({ atribuicao: { ...r.atribuicao, [id]: e.target.value === '' ? null : Number(e.target.value) } })}
                    >
                      <option value="">—</option>
                      {valores.map((v, i) => (
                        <option key={i} value={i} disabled={usados.has(i) && r.atribuicao[id] !== i}>
                          {v}
                        </option>
                      ))}
                    </select>
                  )}
                </td>
                <td>{racial[id] ? sinal(racial[id]) : '—'}</td>
                <td>
                  {total === null ? (
                    '—'
                  ) : (
                    <>
                      <strong>{total}</strong> <span className="suave">({sinal(modificador(total))})</span>
                    </>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/* ---------- 6. Perícias ---------- */
const NOME_ESPECIALIZAVEL = (e: Especializavel) => (e === 'ferramentasDeLadrao' ? 'Ferramentas de ladrão' : NOME_PERICIA[e])

export function PassoPericias({ r, mudar }: PropsPasso) {
  const classe = obterClasse(r.classeId)
  const dosTalentos = periciasDosTalentos(r)
  const fixas = [...new Set([...periciasFixas(r.racaId, r.subracaId, r.antecedenteId, r.escolhasRaciais.pericias), ...dosTalentos])]
  const opcoes = opcoesDePericiaDaClasse(r.classeId, fixas)
  const extras = periciasRepetidas(r.racaId, r.subracaId, r.antecedenteId, r.escolhasRaciais.pericias)
  const daClasse = r.periciasEscolhidas.filter((p) => opcoes.includes(p)).slice(0, classe.pericias.quantidade)
  const livres = r.periciasEscolhidas.filter((p) => !daClasse.includes(p)).slice(0, extras)
  const proficientes = [...fixas, ...daClasse, ...livres]
  const especializacao = classe.especializacao?.find((e) => e.nivel === 1)?.quantidade ?? 0
  const origem = (p: PericiaId) => {
    const raca = obterRaca(r.racaId)
    if (raca.pericias.includes(p) || obterSubraca(raca, r.subracaId)?.pericias.includes(p)) return raca.nome
    if (dosTalentos.includes(p)) return 'talento'
    return obterAntecedente(r.antecedenteId).nome
  }

  // Mantém as especializações que continuam valendo: só sai a de uma perícia que deixou de ser proficiente.
  const escolherPericias = (novaClasse: PericiaId[], novasLivres: PericiaId[]) => {
    const validas = opcoesDeEspecializacao([...fixas, ...novaClasse, ...novasLivres], r.classeId)
    mudar({
      periciasEscolhidas: [...novaClasse, ...novasLivres],
      especializacoes: r.especializacoes.filter((e) => validas.includes(e)),
    })
  }

  const alternar = (lista: PericiaId[], p: PericiaId, limite: number) =>
    lista.includes(p) ? lista.filter((x) => x !== p) : lista.length < limite ? [...lista, p] : lista

  return (
    <div className="formulario">
      <section className="bloco">
        <h3>Já proficiente</h3>
        <ul className="etiquetas">
          {fixas.map((p) => (
            <li key={p}>
              <span className="etiqueta">{NOME_PERICIA[p]}</span> <span className="suave">{origem(p)}</span>
            </li>
          ))}
        </ul>
      </section>

      <fieldset className="grupo">
        <legend className="rotulo numeros">
          {classe.nome}: escolha {classe.pericias.quantidade} ({daClasse.length}/{classe.pericias.quantidade})
        </legend>
        <div className="lista-opcoes lista-opcoes--duas">
          {opcoes.map((p) => (
            <Opcao
              key={p}
              tipo="checkbox"
              nome="pericias-classe"
              marcado={daClasse.includes(p)}
              desativado={!daClasse.includes(p) && daClasse.length >= classe.pericias.quantidade}
              aoMudar={() => {
                escolherPericias(alternar(daClasse, p, classe.pericias.quantidade), livres)
              }}
              titulo={NOME_PERICIA[p]}
              detalhe={DESCRICAO_PERICIA[p]}
            />
          ))}
        </div>
      </fieldset>

      {extras > 0 && (
        <fieldset className="grupo">
          <legend className="rotulo">
            Perícia repetida entre raça e antecedente: escolha {extras} outra{extras > 1 ? 's' : ''} (LdJ p. 127)
          </legend>
          <div className="lista-opcoes lista-opcoes--duas">
            {todasAsPericias()
              .filter((p) => !fixas.includes(p) && !daClasse.includes(p))
              .map((p) => (
                <Opcao
                  key={p}
                  tipo="checkbox"
                  nome="pericias-livres"
                  marcado={livres.includes(p)}
                  desativado={!livres.includes(p) && livres.length >= extras}
                  aoMudar={() => escolherPericias(daClasse, alternar(livres, p, extras))}
                  titulo={NOME_PERICIA[p]}
                  detalhe={DESCRICAO_PERICIA[p]}
                />
              ))}
          </div>
        </fieldset>
      )}

      {especializacao > 0 && (
        <fieldset className="grupo">
          <legend className="rotulo numeros">
            Especialização: escolha {especializacao} ({r.especializacoes.length}/{especializacao})
          </legend>
          <p className="campo__ajuda">O bônus de proficiência dobra nessas escolhas.</p>
          <div className="lista-opcoes lista-opcoes--duas">
            {opcoesDeEspecializacao(proficientes, r.classeId).map((e) => (
              <Opcao
                key={e}
                tipo="checkbox"
                nome="especializacao"
                marcado={r.especializacoes.includes(e)}
                desativado={!r.especializacoes.includes(e) && r.especializacoes.length >= especializacao}
                aoMudar={() =>
                  mudar({
                    especializacoes: r.especializacoes.includes(e)
                      ? r.especializacoes.filter((x) => x !== e)
                      : [...r.especializacoes, e].slice(0, especializacao),
                  })
                }
                titulo={NOME_ESPECIALIZAVEL(e)}
              />
            ))}
          </div>
        </fieldset>
      )}
    </div>
  )
}

/* ---------- 7. Equipamento ---------- */
export function PassoEquipamento({ r, mudar, editando, temRegistroDaCriacao }: PropsPasso) {
  const classe = obterClasse(r.classeId)
  const antecedente = obterAntecedente(r.antecedenteId)
  const riqueza = RIQUEZA_INICIAL[classe.id]
  const comprando = !!riqueza && !!r.comprarComOuro
  const compra = compraDisponivel(r)
  const rolar = () => rolarRiqueza(riqueza!)
  const escolhaNaEdicao = editando && (
    <div className="segmentos" role="group" aria-label="Equipamento da ficha">
      <button type="button" aria-pressed={!r.refazerEquipamento} onClick={() => mudar({ refazerEquipamento: false })}>
        Manter o atual
      </button>
      <button type="button" aria-pressed={!!r.refazerEquipamento} onClick={() => mudar({ refazerEquipamento: true })}>
        Refazer equipamento
      </button>
    </div>
  )
  if (editando && !r.refazerEquipamento) return <div className="formulario">{escolhaNaEdicao}</div>
  return (
    <div className="formulario">
      {escolhaNaEdicao}
      {editando && (
        <p className="aviso-campo">
          {temRegistroDaCriacao
            ? 'Troca só o que veio da criação. O que entrou depois fica.'
            : 'Troca o inventário e as moedas inteiros, inclusive o que o personagem ganhou jogando.'}
        </p>
      )}
      {riqueza && (
        <div className="segmentos" role="group" aria-label="Equipamento inicial">
          <button type="button" aria-pressed={!comprando} onClick={() => mudar({ comprarComOuro: false })}>
            Equipamento da classe
          </button>
          <button type="button" aria-pressed={comprando} onClick={() => mudar({ comprarComOuro: true, ouroRolado: r.ouroRolado || rolar() })}>
            Comprar com ouro
          </button>
        </div>
      )}
      {comprando && (
        <section className="bloco loja">
          <p className="suave">
            {riqueza.dados}d{riqueza.faces}
            {riqueza.vezes > 1 ? ` × ${riqueza.vezes}` : ''} po no lugar do equipamento da classe e do antecedente (LdJ cap. 5).
          </p>
          <button type="button" className="botao" onClick={() => mudar({ ouroRolado: rolar(), compras: {} })}>
            Rolar de novo
          </button>
        </section>
      )}
      {!comprando && classe.equipamentoEscolhas.map((escolha, n) => (
        <fieldset key={escolha.id} className="grupo">
          <legend className="rotulo">Escolha {n + 1}</legend>
          <div className="lista-opcoes">
            {escolha.opcoes.map((op, i) => (
              <Opcao
                key={op.rotulo}
                nome={escolha.id}
                marcado={(r.equipamento[escolha.id] ?? 0) === i}
                aoMudar={() => mudar({ equipamento: { ...r.equipamento, [escolha.id]: i } })}
                titulo={op.rotulo}
                detalhe={detalheDaOpcaoDeEquipamento(op, edicaoDoItem(classe))}
              />
            ))}
          </div>
          {escolha.opcoes[r.equipamento[escolha.id] ?? 0]?.itens
            .filter((i) => i.itemId.startsWith('qualquer:'))
            .map((i) => (
              <label key={i.itemId} className="campo">
                <span className="rotulo">Qual arma?</span>
                <select
                  value={r.armasEscolhidas[escolha.id] ?? armasDoCoringa(i.itemId)[0]!.id}
                  onChange={(e) => mudar({ armasEscolhidas: { ...r.armasEscolhidas, [escolha.id]: e.target.value } })}
                >
                  {armasDoCoringa(i.itemId).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nome} ({a.dano} {a.tipoDano === 'concussao' ? 'concussão' : a.tipoDano})
                    </option>
                  ))}
                </select>
              </label>
            ))}
          <ItensComDescricao
            edicao={edicaoDoItem(classe)}
            itens={(escolha.opcoes[r.equipamento[escolha.id] ?? 0]?.itens ?? []).map((i) =>
              i.itemId.startsWith('qualquer:') ? { ...i, itemId: (armasDoCoringa(i.itemId).find((a) => a.id === r.armasEscolhidas[escolha.id]) ?? armasDoCoringa(i.itemId)[0]!).id } : i,
            )}
          />
        </fieldset>
      ))}
      {compra && <Loja edicao={edicaoDoItem(classe)} ouro={compra.ouro} compras={r.compras} aoMudar={(compras) => mudar({ compras })} />}
      {!comprando && <section className="bloco">
        <h3>Sempre recebe</h3>
        <p>
          <span className="rotulo">{classe.nome}</span> {nomeItens(classe.equipamentoFixo, edicaoDoItem(classe))}
        </p>
        <p>
          <span className="rotulo">{antecedente.nome}</span>{' '}
          {[
            nomeItens(antecedente.equipamento, edicaoDoItem(classe)),
            ...(antecedente.equipamentoLivre ?? []).map((x) => (x.quantidade > 1 ? `${x.nome} (${x.quantidade})` : x.nome)),
            ...(antecedente.escolhaFerramenta?.noEquipamento && r.ferramentasEscolhidas[0] ? [r.ferramentasEscolhidas[0]] : []),
          ]
            .filter(Boolean)
            .join(', ')}{' '}
          e{' '}
          {emPo(resultadoDaCompra(r)?.trocoPc ?? (antecedente.moedasPo + moedasDoEquipamentoDaClasse(classe.id, r.equipamento)) * 100)}
        </p>
        <p className="suave">
          Equipamento inicial: {siglaDaPagina(classe)} em diante.{edicaoDoItem(classe) === '2014' ? ' Pacotes: LdJ p. 153.' : ''}
        </p>
      </section>}
    </div>
  )
}

/* ---------- 8. História ---------- */
export function PassoHistoria({ r, mudar }: PropsPasso) {
  return (
    <div className="formulario">
      <p className="suave">Tudo aqui é opcional e pode ser preenchido ou mudado depois, na aba História da ficha.</p>
      <CamposHistoria
        historia={r.historia}
        personalidade={r.personalidade}
        aoMudarHistoria={(campo, valor) => mudar({ historia: { ...r.historia, [campo]: valor } })}
        aoMudarPersonalidade={(campo, valor) => mudar({ personalidade: { ...r.personalidade, [campo]: valor } })}
      />
    </div>
  )
}

/* ---------- Níveis (só quando o nível inicial é maior que 1) ---------- */
export function PassoNiveis({ r, mudar }: PropsPasso) {
  const ativos = useLivrosAtivos()
  const classe = obterClasse(r.classeId)
  const plano = planoDeNiveis(r)
  const reqSubclasse = plano.find((x) => x.escolherSubclasse)
  const reqEsp = plano.find((x) => x.especializacoes > 0)
  const proficientes = [...periciasFixas(r.racaId, r.subracaId, r.antecedenteId, r.escolhasRaciais.pericias), ...r.periciasEscolhidas]
  const opcoesEsp = opcoesDeEspecializacao(proficientes, r.classeId).filter((e) => !r.especializacoes.includes(e))
  const rolarTodos = () => mudar({ pvRolagens: plano.map((x) => rolarDado(x.dadoDeVida)) })

  return (
    <div className="formulario">
      <p className="suave">
        {classe.nome} do 2º ao {r.nivel}º nível. O personagem é criado no 1º e sobe nível a nível com estas escolhas.
      </p>

      <fieldset className="grupo">
        <legend className="rotulo">Pontos de vida</legend>
        <div className="segmentos" role="group" aria-label="Pontos de vida por nível">
          <button type="button" aria-pressed={r.pvModo === 'media'} onClick={() => mudar({ pvModo: 'media' })}>
            Valor fixo ({plano[0]?.pvMedio})
          </button>
          <button
            type="button"
            aria-pressed={r.pvModo === 'rolar'}
            onClick={() => mudar({ pvModo: 'rolar', pvRolagens: r.pvRolagens.length ? r.pvRolagens : plano.map((x) => rolarDado(x.dadoDeVida)) })}
          >
            Rolar d{classe.dadoDeVida}
          </button>
        </div>
        <p className="campo__ajuda">Cada nível soma o valor + modificador de Constituição.</p>
        {r.pvModo === 'rolar' && (
          <>
            <ul className="lista-niveis">
              {plano.map((x, i) => (
                <li key={x.novoNivel}>
                  <span className="numeros">{x.novoNivel}º nível</span>
                  <Contador
                    rotulo={`dado de vida do ${x.novoNivel}º nível`}
                    valor={r.pvRolagens[i] ?? x.pvMedio}
                    min={1}
                    max={x.dadoDeVida}
                    aoMudar={(v) => {
                      const novas = plano.map((y, j) => r.pvRolagens[j] ?? y.pvMedio)
                      novas[i] = v
                      mudar({ pvRolagens: novas })
                    }}
                  />
                </li>
              ))}
            </ul>
            <button type="button" className="botao" onClick={rolarTodos}>
              Rolar de novo
            </button>
            <p className="campo__ajuda">Rolou com dados físicos? Ajuste cada valor.</p>
          </>
        )}
      </fieldset>

      {reqSubclasse && (
        <fieldset className="grupo">
          <legend className="rotulo">
            {classe.nomeSubclasse} ({reqSubclasse.novoNivel}º nível)
          </legend>
          <div className="lista-opcoes">
            {filtrarPorLivros(classe.subclasses, ativos, (s) => s.id === r.subclasseId).map((s) => (
              <Opcao
                key={s.id}
                nome="subclasse"
                marcado={r.subclasseId === s.id}
                aoMudar={() => mudar({ subclasseId: s.id })}
                titulo={<>{s.nome}<SeloEdicao item={s} /></>}
                detalhe={`${s.resumo} ${siglaDaPagina(s)}${edicaoDoItem(s) !== edicaoDoItem(classe) ? ` · escrita para a ${edicaoDoItem(s) === '2014' ? 'E5' : 'E5.5'}` : ''}`}
              />
            ))}
          </div>
        </fieldset>
      )}

      {plano.flatMap((x) =>
        x.escolhas.map((e) => (
          <SeletorEscolha
            key={`${x.novoNivel}-${e.id}`}
            escolha={{ ...e, rotulo: `${e.rotulo} (${x.novoNivel}º nível)` }}
            valor={r.escolhasDeClasse[e.id]}
            bloqueadas={opcoesJaUsadas(e.id, r.escolhasDeClasse)}
            escolhas={r.escolhasDeClasse}
            magias={(r.magias ?? []).map((m) => m.id)}
            subclasseId={r.subclasseId}
            idiomasConhecidos={idiomasDoRascunho(r)}
            aoMudar={(v) => mudar({ escolhasDeClasse: { ...r.escolhasDeClasse, [e.id]: v } })}
          />
        )),
      )}

      {plano
        .filter((x) => x.incremento)
        .map((x) => {
          const talento = r.talentosDeNivel?.[x.novoNivel]
          const usarTalento = (sim: boolean) => {
            const talentosDeNivel = { ...r.talentosDeNivel }
            if (sim) talentosDeNivel[x.novoNivel] = { id: '', escolhas: {} }
            else delete talentosDeNivel[x.novoNivel]
            mudar({ talentosDeNivel })
          }
          return (
            <section key={x.novoNivel} className="grupo-nivel">
              <div className="segmentos" role="group" aria-label={`${x.novoNivel}º nível: incremento ou talento`}>
                <button type="button" aria-pressed={!talento} onClick={() => usarTalento(false)}>
                  Aumentar atributos
                </button>
                <button type="button" aria-pressed={!!talento} onClick={() => usarTalento(true)}>
                  Talento
                </button>
              </div>
              {talento ? (
                <SeletorTalento
                  rotulo={`Talento do ${x.novoNivel}º nível`}
                  valor={talento.id ? talento : null}
                  aoMudar={(t) => mudar({ talentosDeNivel: { ...r.talentosDeNivel, [x.novoNivel]: t ?? { id: '', escolhas: {} } } })}
                  bloqueio={(t) =>
                    outrosTalentos(r, x.novoNivel).includes(t.id) && !t.repetivel
                      ? 'Já escolhido em outro nível.'
                      : faltaRacaDoTalento(t, r.racaId, r.subracaId)
                  }
                  salvaguardas={obterClasse(r.classeId).resistencias}
                  idiomasConhecidos={idiomasDoRascunho(r)}
                />
              ) : (
                <EditorIncremento
                  titulo={`Incremento do ${x.novoNivel}º nível`}
                  atuais={atributosAntesDoNivel(r, x.novoNivel)}
                  incremento={r.incrementos[x.novoNivel] ?? {}}
                  aoMudar={(inc) => mudar({ incrementos: { ...r.incrementos, [x.novoNivel]: inc } })}
                />
              )}
            </section>
          )
        })}

      {reqEsp && (
        <fieldset className="grupo">
          <legend className="rotulo numeros">
            Especialização do {reqEsp.novoNivel}º nível ({r.especializacoesExtras.length}/{reqEsp.especializacoes})
          </legend>
          <div className="lista-opcoes lista-opcoes--duas">
            {opcoesEsp.map((e) => (
              <Opcao
                key={e}
                tipo="checkbox"
                nome="especializacao-extra"
                marcado={r.especializacoesExtras.includes(e)}
                desativado={!r.especializacoesExtras.includes(e) && r.especializacoesExtras.length >= reqEsp.especializacoes}
                aoMudar={() =>
                  mudar({
                    especializacoesExtras: r.especializacoesExtras.includes(e)
                      ? r.especializacoesExtras.filter((x) => x !== e)
                      : [...r.especializacoesExtras, e],
                  })
                }
                titulo={NOME_ESPECIALIZAVEL(e)}
              />
            ))}
          </div>
        </fieldset>
      )}
    </div>
  )
}

function EscolhaIdiomas({ r, mudar }: PropsPasso) {
  const raca = obterRaca(r.racaId)
  const subraca = obterSubraca(raca, r.subracaId)
  const quantidade = (raca.idiomasExtras ?? 0) + (subraca?.idiomasExtras ?? 0) + obterAntecedente(r.antecedenteId).idiomasExtras
  if (quantidade === 0) return null
  const conhecidos = raca.idiomas
  const todos = idiomasDoRascunho(r)
  const definir = (i: number, valor: string) => {
    const novos = Array.from({ length: quantidade }, (_, j) => r.idiomasEscolhidos[j] ?? '')
    novos[i] = valor
    mudar({ idiomasEscolhidos: novos })
  }
  return (
    <fieldset className="grupo">
      <legend className="rotulo">Idiomas à escolha</legend>
      <p className="campo__ajuda">Você já fala {conhecidos.join(' e ')}. Idiomas exóticos costumam pedir aval do Mestre (LdJ p. 125).</p>
      {Array.from({ length: quantidade }, (_, i) => {
        // O que este personagem já fala (inclusive nas outras listas) não aparece; o já marcado aqui continua.
        const visiveis = (lista: string[]) =>
          semIdiomasConhecidos(
            lista.map((id) => ({ id })),
            todos,
            r.idiomasEscolhidos[i],
          ).map((o) => o.id)
        return (
          <select key={i} aria-label={`Idioma ${i + 1}`} value={r.idiomasEscolhidos[i] ?? ''} onChange={(e) => definir(i, e.target.value)}>
            <option value="">Escolha…</option>
            <optgroup label="Padrão">
              {visiveis(IDIOMAS.padrao).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </optgroup>
            <optgroup label="Exóticos">
              {visiveis(IDIOMAS.exoticos).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </optgroup>
          </select>
        )
      })}
    </fieldset>
  )
}

/** Talentos já escolhidos (raça e outros níveis), para não repetir. */
function outrosTalentos(r: Rascunho, nivel: number): string[] {
  return [
    ...(r.escolhasRaciais.talento?.id ? [r.escolhasRaciais.talento.id] : []),
    ...Object.entries(r.talentosDeNivel ?? {})
      .filter(([n, t]) => Number(n) !== nivel && t.id)
      .map(([, t]) => t.id),
  ]
}
