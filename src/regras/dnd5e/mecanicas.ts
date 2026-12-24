/**
 * Regras de livro descritas só com dados (vindas da nuvem) que viram contas na ficha.
 * Cada mecânica vale a partir de `nivel` (nível de classe) e, com `se`, só com certas escolhas feitas.
 * Valores com conta usam a linguagem de `formulas.ts`.
 * Em listas de perícias, idiomas, resistências e tipos de dano, `escolha:ID` usa o valor escolhido em ID.
 */
import { ATRIBUTOS, PERICIAS } from './dados/atributos'
import { IDIOMAS } from './dados/racas'
import { preencher, problemaNaFormula, valorDe, variaveisDe, type VariaveisDeFormula } from './formulas'
import type {
  Atributo,
  CategoriaArma,
  CategoriaArmadura,
  ContextoClasse,
  ContextoEscolhas,
  EfeitosDeTalento,
  EscolhaDeClasse,
  PericiaId,
  Recurso,
  RegrasDeClasse,
  TipoMovimento,
} from './tipos'

export interface MecanicaDeLivro {
  /** Nível de classe a partir do qual vale (padrão 1). */
  nivel?: number
  /** Último nível em que vale. */
  ate?: number
  /** Só vale com estas escolhas (id da escolha → id da opção; várias opções separadas por `|`). */
  se?: Record<string, string>
  /** Recurso que se gasta e volta no descanso; `maximo` é número ou conta (null = ilimitado). */
  recurso?: {
    id: string
    nome: string
    recarga: 'curto' | 'longo'
    detalhe?: string
    pagina?: number | null
    maximo: number | string | null
    curtoRecupera?: number | 'todos'
    curtoApartirDe?: number
  }
  /**
   * Valor mostrado na ficha; nome e valor podem ter contas entre chaves.
   * Com `serie` (prefixo de uma série de escolhas da classe ou subclasse), `$serie` no valor vira os nomes das opções escolhidas.
   */
  extra?: { nome: string; valor: string; serie?: string }
  ataquesPorAcao?: number
  margemCritico?: number
  /** Número ou conta somado à iniciativa. */
  iniciativa?: number | string
  /** Metade da proficiência (para baixo, ou para cima com `paraCima`) nos testes sem proficiência: de todos os atributos ou só dos listados. */
  meiaProficiencia?: { atributos?: Atributo[]; paraCima?: boolean }
  /** Bônus na CA: `com` diz quando vale (padrão: sempre). */
  ca?: { bonus: number | string; nome: string; com?: 'sempre' | 'armadura' | 'pesada' | 'semArmadura' }
  defesaSemArmadura?: { base?: number; atributo?: Atributo; permiteEscudo: boolean }
  deslocamento?: { metros: number; semArmadura?: 'nenhuma' | 'pesada' | 'qualquer' }
  /** Dano extra no ataque, que a ficha oferece na hora de rolar ("Golpe Divino": 1d8 uma vez por turno). `marcado`: já vem ligado. */
  danoExtra?: { nome: string; expressao: string; detalhe: string; marcado?: boolean }
  /** Escalada, natação ou voo: `metros` (sem ele, igual ao deslocamento). */
  movimento?: { tipo: TipoMovimento; metros?: number }
  /** PV máximos a mais por nível de classe. */
  pvPorNivel?: number
  /** PV máximos a mais, de uma vez só (Dádiva da Fortitude: 40). */
  pvFixo?: number
  /** Somado a todas as resistências (número ou conta). */
  bonusResistencias?: number | string
  visaoNoEscuro?: { metros: number; soma?: number }
  /** Proficiência em testes de resistência. */
  resistencias?: string[]
  resistenciasDano?: string[]
  imunidades?: string[]
  pericias?: string[]
  especializacoes?: string[]
  idiomas?: string[]
  ferramentas?: string[]
  armaduras?: CategoriaArmadura[]
  armasCategorias?: CategoriaArma[]
  /** Ids de armas com proficiência (só talentos). */
  armas?: string[]
  /** Soma na Percepção passiva (só talentos). */
  passivas?: number
  /** Destreza máxima na CA com armadura média (só talentos). */
  desMaxArmaduraMedia?: number
}

const IDS_PERICIA = new Set<string>(PERICIAS.map((p) => p.id))
const IDS_ATRIBUTO = new Set<string>(ATRIBUTOS.map((a) => a.id))
const TODOS_IDIOMAS = new Set<string>([...IDIOMAS.padrao, ...IDIOMAS.exoticos])

const vale = (m: MecanicaDeLivro, nivel: number, escolhas: Record<string, string>) =>
  nivel >= (m.nivel ?? 1) &&
  (m.ate === undefined || nivel <= m.ate) &&
  Object.entries(m.se ?? {}).every(([id, opcoes]) => opcoes.split('|').includes(escolhas[id] ?? ''))

/** Troca `escolha:ID` pelo valor escolhido (some se vazio). */
function resolver(lista: string[] | undefined, escolhas: Record<string, string>): string[] {
  return (lista ?? []).flatMap((x) => {
    if (!x.startsWith('escolha:')) return [x]
    const v = escolhas[x.slice('escolha:'.length)]
    return v ? [v] : []
  })
}

const pericias = (l: string[]) => l.filter((x) => IDS_PERICIA.has(x)) as PericiaId[]
const atributos = (l: string[]) => l.filter((x) => IDS_ATRIBUTO.has(x)) as Atributo[]
/** Idioma escolhido numa lista mista (perícia ou idioma) só conta se for idioma. */
const idiomas = (l: string[], fixos: string[] | undefined) => l.filter((x) => TODOS_IDIOMAS.has(x) || (fixos ?? []).includes(x))

function recursoDe(r: NonNullable<MecanicaDeLivro['recurso']>, vars: VariaveisDeFormula): Recurso {
  return {
    id: r.id,
    nome: r.nome,
    recarga: r.recarga,
    detalhe: r.detalhe ?? '',
    pagina: r.pagina ?? null,
    maximo: r.maximo === null ? null : Math.max(0, valorDe(r.maximo, vars)),
    ...(r.curtoRecupera !== undefined ? { curtoRecupera: r.curtoRecupera, ...(r.curtoApartirDe ? { curtoApartirDe: r.curtoApartirDe } : {}) } : {}),
  }
}

const ctxSemMod = (c: ContextoEscolhas): ContextoClasse => ({
  nivel: c.nivel,
  escolhas: c.escolhas,
  proficiencia: Math.ceil(c.nivel / 4) + 1,
  mod: { for: 0, des: 0, con: 0, int: 0, sab: 0, car: 0 },
})

/** Nomes das opções escolhidas numa série (`manobra1`, `manobra2`…), na ordem das vagas; `—` se não houver nenhuma. */
function nomesEscolhidos(serie: string | undefined, fonte: EscolhaDeClasse[], escolhas: Record<string, string>): string {
  if (!serie) return '—'
  const nomes = fonte
    .filter((e) => e.id.replace(/\d+$/, '') === serie && escolhas[e.id])
    .map((e) => e.opcoes.find((o) => o.id === escolhas[e.id])?.nome ?? escolhas[e.id]!)
  return nomes.join(', ') || '—'
}

/** Monta os ganchos de regras (os mesmos das classes do Livro do Jogador) a partir das mecânicas. */
export function regrasDasMecanicas(lista: MecanicaDeLivro[], escolhasDaFonte: EscolhaDeClasse[] = []): RegrasDeClasse {
  if (!lista.length) return {}
  const ativas = (c: ContextoEscolhas) => lista.filter((m) => vale(m, c.nivel, c.escolhas))
  const tem = (chave: keyof MecanicaDeLivro) => lista.some((m) => m[chave] !== undefined)
  const regras: RegrasDeClasse = {}

  if (tem('recurso')) regras.recursos = (c) => ativas(c).flatMap((m) => (m.recurso ? [recursoDe(m.recurso, variaveisDe(c))] : []))
  if (tem('extra'))
    regras.extras = (c) =>
      ativas(c)
        .flatMap((m) => {
          const e = m.extra
          if (!e) return []
          const valor = preencher(e.valor, variaveisDe(c)).replace('$serie', () => nomesEscolhidos(e.serie, escolhasDaFonte, c.escolhas))
          return [{ nome: preencher(e.nome, variaveisDe(c)), valor }]
        })
        .filter((e) => e.valor)
  if (tem('ataquesPorAcao'))
    regras.ataquesPorAcao = (nivel) => Math.max(1, ...lista.filter((m) => m.ataquesPorAcao && vale({ ...m, se: undefined }, nivel, {})).map((m) => m.ataquesPorAcao!))
  if (tem('margemCritico'))
    regras.margemCritico = (nivel) => Math.min(20, ...lista.filter((m) => m.margemCritico && vale({ ...m, se: undefined }, nivel, {})).map((m) => m.margemCritico!))
  if (tem('meiaProficiencia'))
    regras.meiaProficienciaEm = (nivel) => {
      const m = lista.find((x) => x.meiaProficiencia && vale({ ...x, se: undefined }, nivel, {}))?.meiaProficiencia
      return m ? { atributos: m.atributos ?? ['for', 'des', 'con', 'int', 'sab', 'car'], paraCima: m.paraCima === true } : null
    }
  if (tem('iniciativa')) regras.iniciativaExtra = (c) => ativas(c).reduce((n, m) => n + (m.iniciativa !== undefined ? valorDe(m.iniciativa, variaveisDe(c)) : 0), 0)
  if (tem('ca'))
    regras.caExtra = (c, veste) =>
      ativas(c).flatMap((m) => {
        if (!m.ca) return []
        const com = m.ca.com ?? 'sempre'
        const ok =
          com === 'sempre' ||
          (com === 'armadura' && !!veste.armadura) ||
          (com === 'pesada' && veste.armadura === 'pesada') ||
          (com === 'semArmadura' && !veste.armadura)
        return ok ? [{ bonus: valorDe(m.ca.bonus, variaveisDe(c)), nome: m.ca.nome }] : []
      })
  const defesa = lista.find((m) => m.defesaSemArmadura)?.defesaSemArmadura
  if (defesa) regras.defesaSemArmadura = defesa
  if (tem('deslocamento'))
    regras.deslocamentosExtras = (c) =>
      ativas(c).flatMap((m) => (m.deslocamento ? [{ metros: m.deslocamento.metros, semArmadura: m.deslocamento.semArmadura ?? 'qualquer' }] : []))
  if (tem('danoExtra'))
    regras.danosExtrasDeLivro = (c) =>
      ativas(c).flatMap((m) =>
        m.danoExtra
          ? [{ id: `livro-${m.danoExtra.nome.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, nome: m.danoExtra.nome, expressao: preencher(m.danoExtra.expressao, variaveisDe(c)), detalhe: m.danoExtra.detalhe, marcado: m.danoExtra.marcado }]
          : [],
      )
  if (tem('movimento')) regras.movimentosExtras = (c) => ativas(c).flatMap((m) => (m.movimento ? [m.movimento] : []))
  if (tem('pvPorNivel') || tem('pvFixo'))
    regras.pvExtra = (c) => ativas(c).reduce((n, m) => n + (m.pvPorNivel ?? 0), 0) * c.nivel + ativas(c).reduce((n, m) => n + (m.pvFixo ?? 0), 0)
  if (tem('bonusResistencias'))
    regras.bonusResistencias = (c) => ativas(c).reduce((n, m) => n + (m.bonusResistencias !== undefined ? valorDe(m.bonusResistencias, variaveisDe(c)) : 0), 0)
  if (tem('visaoNoEscuro'))
    regras.visaoNoEscuroExtra = (nivel) => lista.filter((m) => m.visaoNoEscuro && vale({ ...m, se: undefined }, nivel, {})).at(-1)?.visaoNoEscuro ?? null
  if (tem('resistencias')) regras.resistenciasDinamicas = (c) => atributos(ativas(c).flatMap((m) => resolver(m.resistencias, c.escolhas)))
  if (tem('resistenciasDano')) regras.resistenciasDanoExtras = (c) => ativas(c).flatMap((m) => resolver(m.resistenciasDano, c.escolhas))
  if (tem('imunidades')) regras.imunidadesDano = (c) => ativas(c).flatMap((m) => resolver(m.imunidades, c.escolhas))
  if (tem('pericias')) regras.periciasExtras = (c) => pericias(ativas(c).flatMap((m) => resolver(m.pericias, c.escolhas)))
  if (tem('especializacoes')) regras.especializacoesExtras = (c) => pericias(ativas(c).flatMap((m) => resolver(m.especializacoes, c.escolhas)))
  if (tem('idiomas')) regras.idiomasExtras = (c) => ativas(c).flatMap((m) => idiomas(resolver(m.idiomas, c.escolhas), m.idiomas))
  if (tem('ferramentas')) regras.ferramentasExtras = (c) => ativas(c).flatMap((m) => resolver(m.ferramentas, c.escolhas))
  const armaduras = lista.flatMap((m) => m.armaduras ?? [])
  if (armaduras.length) regras.armaduras = [...new Set(armaduras)]
  const armas = lista.flatMap((m) => m.armasCategorias ?? [])
  if (armas.length) regras.armasCategorias = [...new Set(armas)]
  return regras
}

/** Efeitos de talento a partir das mecânicas (talentos não têm nível próprio: tudo vale sempre, salvo `se`). */
export function efeitosDasMecanicas(lista: MecanicaDeLivro[], escolhas: Record<string, string>, ctx?: ContextoClasse): EfeitosDeTalento {
  const c = ctx ?? ctxSemMod({ nivel: 1, escolhas })
  const vars = variaveisDe(c)
  const ativas = lista.filter((m) => vale(m, ctx ? ctx.nivel : 20, escolhas))
  const juntar = (f: (m: MecanicaDeLivro) => string[] | undefined) => ativas.flatMap((m) => resolver(f(m), escolhas))
  const e: EfeitosDeTalento = {}
  const iniciativa = ativas.reduce((n, m) => n + (m.iniciativa !== undefined ? valorDe(m.iniciativa, vars) : 0), 0)
  if (iniciativa) e.iniciativa = iniciativa
  const pv = ativas.reduce((n, m) => n + (m.pvPorNivel ?? 0), 0)
  if (pv) e.pvPorNivel = pv
  const pvFixo = ativas.reduce((n, m) => n + (m.pvFixo ?? 0), 0)
  if (pvFixo) e.pvFixo = pvFixo
  const desl = ativas.reduce((n, m) => n + (m.deslocamento?.metros ?? 0), 0)
  if (desl) e.deslocamento = desl
  const movimentos = ativas.flatMap((m) => (m.movimento ? [m.movimento] : []))
  if (movimentos.length) e.movimentos = movimentos
  const passivas = ativas.reduce((n, m) => n + (m.passivas ?? 0), 0)
  if (passivas) e.passivas = passivas
  const desMax = ativas.reduce((n, m) => Math.max(n, m.desMaxArmaduraMedia ?? 0), 0)
  if (desMax) e.desMaxArmaduraMedia = desMax
  const res = atributos(juntar((m) => m.resistencias))
  if (res.length) e.resistencias = res
  const per = pericias(juntar((m) => m.pericias))
  if (per.length) e.pericias = per
  const esp = pericias(juntar((m) => m.especializacoes))
  if (esp.length) e.especializacoes = esp
  const idi = ativas.flatMap((m) => idiomas(resolver(m.idiomas, escolhas), m.idiomas))
  if (idi.length) e.idiomas = idi
  const fer = juntar((m) => m.ferramentas)
  if (fer.length) e.ferramentas = fer
  const dano = juntar((m) => m.resistenciasDano)
  if (dano.length) e.resistenciasDano = dano
  const arm = ativas.flatMap((m) => m.armaduras ?? [])
  if (arm.length) e.armaduras = arm
  const armas = juntar((m) => m.armas)
  if (armas.length) e.armas = armas
  const defesa = ativas.find((m) => m.defesaSemArmadura)?.defesaSemArmadura
  if (defesa) e.defesaSemArmadura = defesa
  const recursos = ativas.flatMap((m) => (m.recurso ? [recursoDe(m.recurso, vars)] : []))
  if (recursos.length) e.recursos = recursos
  const extras = ativas.flatMap((m) => (m.extra ? [{ nome: m.extra.nome, valor: preencher(m.extra.valor, vars) }] : [])).filter((x) => x.valor)
  if (extras.length) e.extras = extras
  return e
}

const CHAVES = new Set([
  'nivel', 'ate', 'se', 'recurso', 'extra', 'ataquesPorAcao', 'margemCritico', 'iniciativa', 'meiaProficiencia', 'ca', 'defesaSemArmadura', 'deslocamento', 'movimento', 'danoExtra',
  'pvPorNivel', 'pvFixo', 'bonusResistencias', 'visaoNoEscuro', 'resistencias', 'resistenciasDano', 'imunidades', 'pericias', 'especializacoes',
  'idiomas', 'ferramentas', 'armaduras', 'armasCategorias', 'armas', 'passivas', 'desMaxArmaduraMedia',
])
const listaDeTexto = (x: unknown) => x === undefined || (Array.isArray(x) && x.every((y) => typeof y === 'string'))

/** Motivo para recusar a mecânica (dados malformados), ou null. */
export function problemaNaMecanica(m: MecanicaDeLivro): string | null {
  if (!m || typeof m !== 'object') return 'mecânica inválida'
  const desconhecida = Object.keys(m).find((k) => !CHAVES.has(k))
  if (desconhecida) return `campo desconhecido: ${desconhecida}`
  if (m.nivel !== undefined && typeof m.nivel !== 'number') return 'nível inválido'
  if (m.se !== undefined && (typeof m.se !== 'object' || !Object.values(m.se).every((v) => typeof v === 'string'))) return 'condição inválida'
  for (const k of ['resistencias', 'resistenciasDano', 'imunidades', 'pericias', 'especializacoes', 'idiomas', 'ferramentas', 'armaduras', 'armasCategorias', 'armas'] as const) {
    if (!listaDeTexto(m[k])) return `${k} inválido`
  }
  const r = m.recurso
  if (r) {
    if (typeof r.id !== 'string' || !r.id || typeof r.nome !== 'string' || (r.recarga !== 'curto' && r.recarga !== 'longo')) return 'recurso incompleto'
    if (r.curtoRecupera !== undefined && r.curtoRecupera !== 'todos' && !(Number.isInteger(r.curtoRecupera) && r.curtoRecupera > 0)) return `recurso ${r.id}: curtoRecupera inválido`
    if (r.maximo !== null) {
      const p = problemaNaFormula(r.maximo)
      if (p) return `recurso ${r.id}: ${p}`
    }
  }
  if (m.extra) {
    if (typeof m.extra.nome !== 'string' || typeof m.extra.valor !== 'string') return 'valor extra incompleto'
    const pn = problemaNaFormula(m.extra.nome, true)
    if (pn) return `${m.extra.nome}: ${pn}`
    const p = problemaNaFormula(m.extra.valor, true)
    if (p) return `${m.extra.nome}: ${p}`
  }
  for (const v of [m.iniciativa, m.bonusResistencias, m.ca?.bonus]) {
    if (v === undefined) continue
    const p = problemaNaFormula(v)
    if (p) return p
  }
  if (m.ca && typeof m.ca.nome !== 'string') return 'bônus de CA sem nome'
  if (m.deslocamento && typeof m.deslocamento.metros !== 'number') return 'deslocamento inválido'
  if (m.danoExtra && (typeof m.danoExtra.nome !== 'string' || typeof m.danoExtra.expressao !== 'string' || typeof m.danoExtra.detalhe !== 'string')) return 'dano extra inválido'
  if (m.movimento && !['escalada', 'natacao', 'voo'].includes(m.movimento.tipo)) return 'movimento inválido'
  if (m.visaoNoEscuro && typeof m.visaoNoEscuro.metros !== 'number') return 'visão no escuro inválida'
  return null
}
