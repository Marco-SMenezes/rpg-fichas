/**
 * Recuperações no descanso que o jogador escolhe: Recuperação Arcana (mago), Recuperação Natural (druida do Círculo da Terra),
 * Restauração Feiticeira e Astúcia Mágica (2024). Cada uma vale uma vez entre dois descansos longos.
 */
import type { Personagem } from '../tipos'
import { calcularFicha } from './ficha'

/** Maior círculo que Recuperação Arcana e Recuperação Natural devolvem. */
const CIRCULO_MAXIMO = 5

export type Recuperacao =
  | { tipo: 'espacos'; id: string; nome: string; orcamento: number; gastos: number[] }
  | { tipo: 'pontos'; id: string; nome: string; quantos: number }
  | { tipo: 'pacto'; id: string; nome: string; quantos: number; circulo: number }

const usada = (p: Personagem, id: string) => (p.estado.recursosGastos?.[id] ?? 0) > 0
const marcar = (p: Personagem, id: string): Personagem => ({
  ...p,
  estado: { ...p.estado, recursosGastos: { ...p.estado.recursosGastos, [id]: 1 } },
})

/** Recuperações de espaços que a ficha tem neste nível: id do uso, nome e quantos círculos somados cabem. */
function fontesDeEspacos(p: Personagem): { id: string; nome: string; orcamento: number }[] {
  const meio = Math.ceil(p.nivel / 2)
  if (p.classeId === 'mago') return [{ id: 'recuperacao-arcana', nome: 'Recuperação Arcana', orcamento: meio }]
  if (p.classeId === 'mago-24') return [{ id: 'recuperacao-arcana24', nome: 'Recuperação Arcana', orcamento: meio }]
  if (p.classeId === 'druida' && p.subclasseId === 'terra' && p.nivel >= 2)
    return [{ id: 'recuperacao-natural', nome: 'Recuperação Natural', orcamento: meio }]
  if (p.classeId === 'druida-24' && p.subclasseId === 'terra-24' && p.nivel >= 6)
    return [{ id: 'recuperacao-natural24', nome: 'Recuperação Natural', orcamento: meio }]
  return []
}

/** O que dá para recuperar agora (só o que ainda não foi usado e tem algo gasto para devolver). */
export function recuperacoesDisponiveis(p: Personagem): Recuperacao[] {
  const f = calcularFicha(p)
  const lista: Recuperacao[] = []
  const gastos = f.conjuracao ? f.conjuracao.espacos.map((total, i) => Math.min(total, p.estado.espacosGastos[i] ?? 0)) : []
  for (const fonte of fontesDeEspacos(p)) {
    if (!usada(p, fonte.id) && gastos.some((g, i) => g > 0 && i < CIRCULO_MAXIMO)) lista.push({ tipo: 'espacos', ...fonte, gastos })
  }
  // Restauração Feiticeira (2024, nível 5): pontos de feitiçaria gastos, até metade do nível (para baixo).
  if (p.classeId === 'feiticeiro-24' && p.nivel >= 5 && !usada(p, 'restauracao-feiticeira24')) {
    const pontos = f.recursos.find((r) => r.id === 'pontos-feiticaria24')
    const quantos = Math.min(pontos?.gastos ?? 0, Math.floor(p.nivel / 2))
    if (quantos > 0) lista.push({ tipo: 'pontos', id: 'restauracao-feiticeira24', nome: 'Restauração Feiticeira', quantos })
  }
  // Astúcia Mágica (2024, nível 2): metade dos espaços de pacto (para cima). Pode ser feita a qualquer hora, não só em descanso.
  if (p.classeId === 'bruxo-24' && p.nivel >= 2 && f.conjuracao && !usada(p, 'astucia-magica24')) {
    const circulo = f.conjuracao.espacos.length
    const total = f.conjuracao.espacos[circulo - 1] ?? 0
    const quantos = Math.min(p.estado.espacosGastos[circulo - 1] ?? 0, Math.ceil(total / 2))
    if (quantos > 0) lista.push({ tipo: 'pacto', id: 'astucia-magica24', nome: 'Astúcia Mágica', quantos, circulo })
  }
  return lista
}

/** Devolve espaços escolhidos (`circulos`: um item por espaço, ex.: [3, 1]). Lança erro se não couber nas regras. */
export function recuperarEspacos(p: Personagem, id: string, circulos: number[]): Personagem {
  const r = recuperacoesDisponiveis(p).find((x) => x.id === id)
  if (!r || r.tipo !== 'espacos') throw new Error('Essa recuperação não está disponível.')
  if (!circulos.length) throw new Error('Escolha ao menos um espaço.')
  if (circulos.some((c) => !Number.isInteger(c) || c < 1 || c > CIRCULO_MAXIMO)) throw new Error('Só espaços de 1º a 5º círculo.')
  if (circulos.reduce((a, b) => a + b, 0) > r.orcamento) throw new Error(`Os círculos somados passam de ${r.orcamento}.`)
  const gastos = [...p.estado.espacosGastos]
  for (const c of circulos) {
    if ((gastos[c - 1] ?? 0) < 1) throw new Error(`Não há espaço de ${c}º círculo gasto.`)
    gastos[c - 1] = gastos[c - 1]! - 1
  }
  return marcar({ ...p, estado: { ...p.estado, espacosGastos: gastos } }, id)
}

/** Restauração Feiticeira: devolve os pontos de feitiçaria possíveis. */
export function restaurarPontos(p: Personagem): Personagem {
  const r = recuperacoesDisponiveis(p).find((x) => x.tipo === 'pontos')
  if (!r || r.tipo !== 'pontos') throw new Error('Essa recuperação não está disponível.')
  const atual = p.estado.recursosGastos?.['pontos-feiticaria24'] ?? 0
  const devolvido = {
    ...p,
    estado: { ...p.estado, recursosGastos: { ...p.estado.recursosGastos, 'pontos-feiticaria24': Math.max(0, atual - r.quantos) } },
  }
  return marcar(devolvido, r.id)
}

/** Astúcia Mágica: devolve metade (para cima) dos espaços de pacto. */
export function recuperarPacto(p: Personagem): Personagem {
  const r = recuperacoesDisponiveis(p).find((x) => x.tipo === 'pacto')
  if (!r || r.tipo !== 'pacto') throw new Error('Essa recuperação não está disponível.')
  const gastos = [...p.estado.espacosGastos]
  gastos[r.circulo - 1] = Math.max(0, (gastos[r.circulo - 1] ?? 0) - r.quantos)
  return marcar({ ...p, estado: { ...p.estado, espacosGastos: gastos } }, r.id)
}
