/** Talentos do personagem e a soma dos efeitos deles (sem depender da ficha calculada). */
import { obterAntecedente, obterRaca } from '../dados'
import { TALENTO_POR_ID } from '../dados/talentos'
import { edicaoDaFicha } from '../edicoes'
import type {
  ContextoClasse,
  DanoExtraDeLivro,
  Desarmado,
  DicaDeAtaque,
  EfeitosDeTalento,
  Personagem,
  PoderAtivavel,
  Talento,
  TalentoEscolhido,
  TipoMovimento,
  ValoresAtributos,
} from '../tipos'

export interface TalentoDoPersonagem {
  talento: Talento
  escolhas: Record<string, string>
  /** 'raça' (humano variante), 'antecedente' (talento de Origem de 2024) ou o nível do incremento trocado. */
  origem: 'raça' | 'antecedente' | 'licoes' | number
}

const escolhasPrefixadas = (escolhas: Record<string, string>, prefixo: string): Record<string, string> =>
  Object.fromEntries(Object.entries(escolhas).flatMap(([k, v]) => (k.startsWith(prefixo) ? [[k.slice(prefixo.length), v]] : [])))

/** Talentos que valem no nível atual: o do antecedente (2024), o do humano variante e os trocados por incremento. */
export function talentosDe(p: Personagem): TalentoDoPersonagem[] {
  const lista: TalentoDoPersonagem[] = []
  const doAntecedente = obterAntecedente(p.antecedenteId).talento
  if (doAntecedente && TALENTO_POR_ID[doAntecedente]) {
    lista.push({ talento: TALENTO_POR_ID[doAntecedente]!, escolhas: p.talentoDoAntecedente ?? {}, origem: 'antecedente' })
  }
  const racial = p.escolhasRaciais?.talento
  if (racial && obterRaca(p.racaId).talento && TALENTO_POR_ID[racial.id]) {
    lista.push({ talento: TALENTO_POR_ID[racial.id]!, escolhas: racial.escolhas ?? {}, origem: 'raça' })
  }
  // Antecedente de livro antigo em ficha de 2024 não traz talento: a pessoa escolhe um de Origem (LdJ 2024 p. 38).
  const escolhidas = p.escolhasDeClasse ?? {}
  const doAntigo = TALENTO_POR_ID[escolhidas.talentoDoAntigo ?? '']
  if (doAntigo && edicaoDaFicha(p) === '2024' && !doAntecedente) {
    lista.push({ talento: doAntigo, escolhas: escolhasPrefixadas(escolhidas, 'antigo.'), origem: 'antecedente' })
  }
  // Lições dos Grandes Antigos (bruxo de 2024): um talento de origem, com as escolhas dele em `licoes.ID`.
  const escolhas = p.escolhasDeClasse ?? {}
  const licoes = TALENTO_POR_ID[escolhas.talentoDasLicoes ?? '']
  if (licoes && Object.values(escolhas).includes('licoes-grandes-antigos')) {
    lista.push({ talento: licoes, escolhas: escolhasPrefixadas(escolhas, 'licoes.'), origem: 'licoes' })
  }
  for (const i of p.incrementos) {
    if (i.nivel > p.nivel || !i.talento || !TALENTO_POR_ID[i.talento.id]) continue
    lista.push({ talento: TALENTO_POR_ID[i.talento.id]!, escolhas: i.talento.escolhas ?? {}, origem: i.nivel })
  }
  return lista
}

/** Aumentos de atributo de um talento escolhido (para a conta de atributos). */
export function aumentosDoTalento(t: TalentoEscolhido | undefined | null): Partial<ValoresAtributos> {
  if (!t) return {}
  return TALENTO_POR_ID[t.id]?.efeitos?.(t.escolhas ?? {}).aumentos ?? {}
}

/** Soma dos efeitos de todos os talentos (sem os aumentos, que entram nos atributos). */
export function efeitosDosTalentos(
  p: Personagem,
  ctx?: ContextoClasse,
): Required<Omit<EfeitosDeTalento, 'aumentos' | 'detalhes' | 'defesaSemArmadura'>> & Pick<EfeitosDeTalento, 'defesaSemArmadura'> {
  const soma = {
    iniciativa: 0,
    pvPorNivel: 0,
    pvFixo: 0,
    deslocamento: 0,
    passivas: 0,
    resistencias: [] as EfeitosDeTalento['resistencias'] & {},
    pericias: [] as EfeitosDeTalento['pericias'] & {},
    idiomas: [] as string[],
    armaduras: [] as EfeitosDeTalento['armaduras'] & {},
    armas: [] as string[],
    desMaxArmaduraMedia: 0,
    movimentos: [] as { tipo: TipoMovimento; metros?: number }[],
    recursos: [] as EfeitosDeTalento['recursos'] & {},
    resistenciasDano: [] as string[],
    especializacoes: [] as EfeitosDeTalento['especializacoes'] & {},
    ferramentas: [] as string[],
    extras: [] as EfeitosDeTalento['extras'] & {},
    danosExtras: [] as DanoExtraDeLivro[],
    dicasDeAtaque: [] as DicaDeAtaque[],
    desarmado: [] as Desarmado[],
    poderes: [] as PoderAtivavel[],
    defesaSemArmadura: undefined as EfeitosDeTalento['defesaSemArmadura'],
  }
  for (const { talento, escolhas } of talentosDe(p)) {
    const e = talento.efeitos?.(escolhas, ctx) ?? {}
    soma.iniciativa += e.iniciativa ?? 0
    soma.pvPorNivel += e.pvPorNivel ?? 0
    soma.pvFixo += e.pvFixo ?? 0
    soma.deslocamento += e.deslocamento ?? 0
    soma.passivas += e.passivas ?? 0
    soma.movimentos.push(...(e.movimentos ?? []))
    soma.resistencias.push(...(e.resistencias ?? []))
    soma.pericias.push(...(e.pericias ?? []))
    soma.idiomas.push(...(e.idiomas ?? []))
    soma.armaduras.push(...(e.armaduras ?? []))
    soma.armas.push(...(e.armas ?? []))
    soma.desMaxArmaduraMedia = Math.max(soma.desMaxArmaduraMedia, e.desMaxArmaduraMedia ?? 0)
    soma.recursos.push(...(e.recursos ?? []))
    soma.resistenciasDano.push(...(e.resistenciasDano ?? []))
    soma.especializacoes.push(...(e.especializacoes ?? []))
    soma.ferramentas.push(...(e.ferramentas ?? []))
    soma.extras.push(...(e.extras ?? []))
    soma.danosExtras.push(...(e.danosExtras ?? []))
    soma.dicasDeAtaque.push(...(e.dicasDeAtaque ?? []))
    soma.desarmado.push(...(e.desarmado ?? []))
    soma.poderes.push(...(e.poderes ?? []))
    soma.defesaSemArmadura ??= e.defesaSemArmadura
  }
  return soma
}

/** Texto do talento na ficha: resumo e o que foi escolhido. */
export function descricaoDoTalento(t: Talento, escolhas: Record<string, string>): string {
  const detalhes = t.efeitos?.(escolhas).detalhes ?? []
  return [t.resumo, ...detalhes.map((d) => `${d}.`)].join(' ')
}
