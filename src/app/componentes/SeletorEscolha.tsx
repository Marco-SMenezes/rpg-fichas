import { filtrarPorLivros, type LivroId } from '../../regras/dnd5e/livros'
import { semIdiomasConhecidos } from '../../regras/dnd5e/motor/idiomas'
import { motivoDeBloqueio } from '../../regras/dnd5e/motor/progressao'
import type { EscolhaDeClasse, OpcaoDeEscolha } from '../../regras/dnd5e/tipos'
import { useLivrosAtivos } from '../livros'
import { EscolhaEmPainel } from './EscolhaEmPainel'

interface Props {
  escolha: EscolhaDeClasse
  valor: string | undefined
  aoMudar: (id: string) => void
  /** Opções que não podem ser repetidas (ex.: estilo de luta já escolhido). */
  bloqueadas?: string[]
  /** Todas as escolhas até aqui, para checar pré-requisitos (ex.: pacto do bruxo). */
  escolhas?: Record<string, string>
  /** Ids das magias que a ficha tem (ou vai ter ao confirmar), para os requisitos de magia (Lança Mística pede Rajada Mística). */
  magias?: string[]
  /** Idiomas que o personagem já fala: somem das escolhas de idioma. */
  idiomasConhecidos?: readonly string[]
  /** Livros ligados (da campanha). Sem isto, valem os do aparelho. Opções de livro desligado somem, menos a já escolhida. */
  livros?: LivroId[]
  /** Subclasse da ficha, para os requisitos que dependem dela (invocações de maldição). */
  subclasseId?: string | null
}

/** Uma escolha de classe: lista de opções com resumo, ou um botão que abre o painel com todas quando há muitas. */
export function SeletorEscolha({ escolha, valor, aoMudar, bloqueadas = [], escolhas = {}, magias = [], idiomasConhecidos = [], livros, subclasseId }: Props) {
  const doAparelho = useLivrosAtivos()
  const doLivro = filtrarPorLivros(escolha.opcoes, livros ?? doAparelho, (o) => o.id === valor)
  const opcoes = escolha.idioma ? semIdiomasConhecidos(doLivro, idiomasConhecidos, valor) : doLivro
  const titulo = `${escolha.rotulo}${escolha.pagina ? ` (LdJ p. ${escolha.pagina})` : ''}`
  const motivo = (o: OpcaoDeEscolha) => motivoDeBloqueio(o, escolha.nivel, escolhas, magias, subclasseId)
  const indisponivel = (o: OpcaoDeEscolha) => bloqueadas.includes(o.id) || motivo(o) !== null
  // Lista longa sem descrição (idiomas): o seletor do aparelho basta.
  if (opcoes.length > 8 && !opcoes.some((o) => o.resumo)) {
    return (
      <label className="campo">
        <span className="rotulo">{titulo}</span>
        <select value={valor ?? ''} onChange={(e) => aoMudar(e.target.value)}>
          <option value="">Escolha…</option>
          {opcoes.map((o) => (
            <option key={o.id} value={o.id} disabled={indisponivel(o)}>
              {o.nome}
              {motivo(o) ? ` (${motivo(o)})` : ''}
            </option>
          ))}
        </select>
      </label>
    )
  }
  // Lista longa com descrição: botão que abre o painel com o que cada opção faz.
  if (opcoes.length > 8) {
    return (
      <fieldset className="grupo">
        <legend className="rotulo">{titulo}</legend>
        <EscolhaEmPainel
          titulo={escolha.rotulo}
          opcoes={opcoes.map((o) => ({
            id: o.id,
            nome: o.nome,
            detalhe: o.resumo,
            motivo: motivo(o),
            desativada: indisponivel(o),
          }))}
          valor={valor}
          aoEscolher={aoMudar}
          textoEscolher={`Escolher ${escolha.rotulo.toLowerCase()}`}
        />
      </fieldset>
    )
  }
  return (
    <fieldset className="grupo">
      <legend className="rotulo">{titulo}</legend>
      <div className="lista-opcoes">
        {opcoes.map((o) => (
          <label key={o.id} className="opcao">
            <input
              type="radio"
              name={`escolha-${escolha.id}-${escolha.nivel}`}
              checked={valor === o.id}
              disabled={indisponivel(o)}
              onChange={() => aoMudar(o.id)}
            />
            <span className="opcao__texto">
              <span className="opcao__titulo">{o.nome}</span>
              <span className="opcao__detalhe">{o.resumo}</span>
              {motivo(o) && <span className="opcao__detalhe opcao__motivo">{motivo(o)}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Escolhas com o mesmo nome-base (estiloDeLuta e estiloDeLuta2, manobra1 e manobra2…) não podem repetir opção. */
export function opcoesJaUsadas(id: string, escolhas: Record<string, string>): string[] {
  const prefixo = id.replace(/\d+$/, '')
  return Object.entries(escolhas)
    .filter(([k, v]) => k !== id && k.replace(/\d+$/, '') === prefixo && v)
    .map(([, v]) => v)
}
