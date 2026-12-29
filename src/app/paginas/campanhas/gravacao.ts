/** A última gravação de um editor de mapa: a tela seguinte espera por ela antes de ler a nuvem. */
export const gravacao = { ultima: Promise.resolve() as Promise<unknown> }
