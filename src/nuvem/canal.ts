/**
 * O Supabase reaproveita o canal de mesmo nome, inclusive o que ainda está saindo: a tela nova ficava sem ouvir nada
 * (ou dava erro com duas ouvindo juntas). Cada escuta usa um nome só seu.
 */
let escutas = 0
export const nomeDeCanal = (base: string) => `${base}:${++escutas}`
