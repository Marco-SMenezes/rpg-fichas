/** Como se desenha (à mão ou pintado) e de onde se olha (com fachada ou de cima): uma escolha não prende a outra. */
export type Visao = 'mao' | 'pintado' | 'cima' | 'mao-cima'
export const ehMao = (v: string) => v.startsWith('mao')
export const ehDeCima = (v: string) => v.endsWith('cima')
/** A paleta das construções: de cima, quem não é à mão usa a do normal (`cima` é só a do terreno). */
export const coresDe = (v: Visao) => (ehMao(v) ? 'mao' : 'pintado')
