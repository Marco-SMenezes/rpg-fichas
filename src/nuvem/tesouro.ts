/**
 * Tesouro e butim na nuvem: o butim da campanha (só o mestre lê) e as entregas às fichas, que o aparelho do dono aplica
 * e confirma. As regras de acesso estão em supabase/migrations/0036_tesouro.sql; as contas, no motor
 * (regras/dnd5e/motor/tesouro.ts). Aqui ficam só as chamadas e a leitura defensiva do que vem do banco.
 */
import { nomeDeCanal } from './canal'
import { SEM_MOEDAS, danoValido, type Entrega, type ItemDoButim, type Moedas } from '../regras/dnd5e/motor/tesouro'
import type { ArmaPropria, ItemMagico, PropriedadeArma, Raridade } from '../regras/dnd5e/tipos'
import { chamar } from './campanhas'
import { obterCliente, usuarioAtual } from './nuvem'

export interface Butim {
  moedas: Moedas
  itens: ItemDoButim[]
}

export interface EntregaDeTesouro extends Entrega {
  id: number
  campanha_id: string
  usuario: string
  personagem_id: string
  aplicado: boolean
}

const RARIDADES: Raridade[] = ['comum', 'incomum', 'raro', 'muitoRaro', 'lendario', 'artefato']
const LIMITE_DE_MOEDA = 100_000_000

const objeto = (x: unknown): Record<string, unknown> | null =>
  x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null
const numero = (x: unknown, max = Infinity) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(0, x)) : 0)
const inteiro = (x: unknown, max = LIMITE_DE_MOEDA) => Math.floor(numero(x, max))

/** Moedas vindas do banco: cada tipo vira um inteiro entre 0 e 100.000.000; o que faltar vale zero. */
export function lerMoedas(bruto: unknown): Moedas {
  const o = objeto(bruto) ?? {}
  return { pc: inteiro(o.pc), pp: inteiro(o.pp), pe: inteiro(o.pe), po: inteiro(o.po), pl: inteiro(o.pl) }
}

function lerMagico(bruto: unknown): ItemMagico | undefined {
  const o = objeto(bruto)
  if (!o) return undefined
  return {
    raridade: RARIDADES.includes(o.raridade as Raridade) ? (o.raridade as Raridade) : 'incomum',
    sintonia: o.sintonia === true,
    sintonizado: false,
    bonus: Math.min(3, inteiro(o.bonus, 3)),
  }
}

const PROPRIEDADES: PropriedadeArma[] = ['acuidade', 'leve', 'arremesso', 'municao', 'duasMaos', 'pesada', 'alcance']

function lerArma(bruto: unknown): ArmaPropria | undefined {
  const o = objeto(bruto)
  if (!o || typeof o.dano !== 'string' || !danoValido(o.dano)) return undefined
  const d = Array.isArray(o.distancia) ? o.distancia : []
  const distancia = d.length === 2 && d.every((n) => typeof n === 'number' && n > 0 && n <= 1000) ? ([d[0], d[1]] as [number, number]) : undefined
  return {
    categoria: o.categoria === 'simples' ? 'simples' : 'marcial',
    alcance: o.alcance === 'distancia' ? 'distancia' : 'corpo',
    dano: o.dano,
    tipoDano: o.tipoDano === 'perfurante' || o.tipoDano === 'concussao' ? o.tipoDano : 'cortante',
    propriedades: PROPRIEDADES.filter((x) => Array.isArray(o.propriedades) && o.propriedades.includes(x)),
    ...(typeof o.versatil === 'string' && danoValido(o.versatil) ? { versatil: o.versatil } : {}),
    ...(distancia ? { distancia } : {}),
  }
}

/** Itens vindos do banco: o que não for um item com nome é descartado, e os números são limpos. */
export function lerItens(bruto: unknown): ItemDoButim[] {
  if (!Array.isArray(bruto)) return []
  const itens: ItemDoButim[] = []
  for (const x of bruto.slice(0, 200)) {
    const o = objeto(x)
    if (!o || typeof o.nome !== 'string' || !o.nome.trim() || typeof o.uid !== 'string' || !o.uid) continue
    const quantidade = inteiro(o.quantidade, 9999)
    if (quantidade < 1) continue
    const cargas = objeto(o.cargas)
    const magico = lerMagico(o.magico)
    const arma = lerArma(o.arma)
    itens.push({
      uid: o.uid.slice(0, 60),
      nome: o.nome.trim().slice(0, 120),
      quantidade,
      peso: numero(o.peso, 10_000),
      ...(typeof o.valorPo === 'number' ? { valorPo: numero(o.valorPo, LIMITE_DE_MOEDA) } : {}),
      ...(typeof o.itemId === 'string' ? { itemId: o.itemId.slice(0, 80) } : {}),
      ...(magico ? { magico } : {}),
      ...(arma ? { arma } : {}),
      ...(cargas ? { cargas: { atual: inteiro(cargas.atual, 9999), maximo: inteiro(cargas.maximo, 9999) } } : {}),
      ...(typeof o.notas === 'string' && o.notas ? { notas: o.notas.slice(0, 500) } : {}),
    })
  }
  return itens
}

export function lerButim(bruto: unknown): Butim {
  const o = objeto(bruto) ?? {}
  return { moedas: lerMoedas(o.moedas), itens: lerItens(o.itens) }
}

/** O butim guardado da campanha (vazio se ainda não há). Só o mestre consegue ler. */
export async function obterButim(campanhaId: string): Promise<Butim> {
  const linhas = (await chamar((c) => c.from('butim_da_campanha').select('dados').eq('campanha_id', campanhaId))) as { dados: unknown }[]
  return lerButim(linhas[0]?.dados)
}

export async function salvarButim(campanhaId: string, butim: Butim): Promise<void> {
  await chamar((c) =>
    c
      .from('butim_da_campanha')
      .upsert({ campanha_id: campanhaId, dados: butim, atualizado_em: new Date().toISOString() }, { onConflict: 'campanha_id' }),
  )
}

const COLUNAS = 'id, campanha_id, usuario, personagem_id, moedas, itens, aplicado'

function lerEntrega(x: Record<string, unknown>): EntregaDeTesouro {
  return {
    id: Number(x.id),
    campanha_id: String(x.campanha_id),
    usuario: String(x.usuario),
    personagem_id: String(x.personagem_id),
    aplicado: x.aplicado === true,
    moedas: lerMoedas(x.moedas),
    itens: lerItens(x.itens),
  }
}

/** O mestre deixa uma entrega para a ficha de um membro. */
export async function enviarEntrega(campanhaId: string, usuario: string, personagemId: string, entrega: Entrega): Promise<void> {
  await chamar((c) =>
    c.from('entregas_de_tesouro').insert({
      campanha_id: campanhaId,
      usuario,
      personagem_id: personagemId,
      moedas: { ...SEM_MOEDAS, ...entrega.moedas },
      itens: entrega.itens,
    }),
  )
}

/** Entregas para mim que ainda não foram aplicadas, da mais antiga para a mais nova. */
export async function minhasEntregasPendentes(): Promise<EntregaDeTesouro[]> {
  const linhas = (await chamar((c) =>
    c
      .from('entregas_de_tesouro')
      .select(COLUNAS)
      .eq('usuario', usuarioAtual() ?? '')
      .eq('aplicado', false)
      .order('id'),
  )) as Record<string, unknown>[]
  return linhas.map(lerEntrega)
}

/** Entregas da campanha (o mestre vê o que está "aguardando" e o que já está "na ficha"), das mais recentes. */
export async function entregasDaCampanha(campanhaId: string): Promise<EntregaDeTesouro[]> {
  const linhas = (await chamar((c) =>
    c.from('entregas_de_tesouro').select(COLUNAS).eq('campanha_id', campanhaId).order('id', { ascending: false }).limit(40),
  )) as Record<string, unknown>[]
  return linhas.map(lerEntrega)
}

/** Depois de salvar na ficha: marca a entrega como aplicada. Confirmar de novo não faz nada. */
export async function confirmarEntrega(id: number): Promise<void> {
  await chamar((c) => c.rpc('confirmar_entrega_de_tesouro', { a: id }))
}

/** Avisa quando chega uma entrega (em qualquer tela do app). Devolve a função que para de ouvir. */
export function ouvirMinhasEntregas(aoChegar: () => void): () => void {
  let parar = () => {}
  let parado = false
  void obterCliente().then((c) => {
    if (parado) return
    const canal = c
      .channel(nomeDeCanal('minhas-entregas-de-tesouro'))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'entregas_de_tesouro' }, () => aoChegar())
      .subscribe()
    parar = () => void c.removeChannel(canal)
  })
  return () => {
    parado = true
    parar()
  }
}
