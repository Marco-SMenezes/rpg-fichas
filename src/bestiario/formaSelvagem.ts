import { ataquesDoMonstro } from '../combate/ataques'
import type { Monstro } from '../regras/dnd5e/dados/monstros/tipos'
import type { FormaSelvagemAtiva } from '../regras/dnd5e/tipos'

/** A fera como a Forma Selvagem a guarda: CA, PV, deslocamento, FOR/DES/CON, ataques e traços. */
export function formaDoMonstro(m: Monstro): FormaSelvagemAtiva {
  return {
    monstroId: m.id,
    nome: m.nome,
    nd: m.nd,
    ca: m.ca,
    pv: m.pv,
    pvMaximo: m.pv,
    deslocamento: m.deslocamento,
    sentidos: m.sentidos,
    atributos: { for: m.atributos.for, des: m.atributos.des, con: m.atributos.con },
    salvaguardas: { ...m.salvaguardas },
    pericias: m.pericias.map((x) => ({ ...x })),
    ataques: ataquesDoMonstro(m),
    tracos: m.tracos.map((t) => ({ nome: t.nome, texto: t.texto })),
  }
}
