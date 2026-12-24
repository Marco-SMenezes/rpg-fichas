import type { ModeloDeEspirito } from '../tipos'

/** Espírito inventado para os testes: números sem relação com nenhum livro. */
export const ESPIRITO_DE_TESTE: ModeloDeEspirito = {
  nome: 'Espírito de Teste',
  circuloBase: 2,
  rotulo: 'Forma',
  opcoes: ['Alfa', 'Beta'],
  ca: { base: 10, extra: { Beta: 2 } },
  pv: { base: { Alfa: 10, Beta: 20 }, porCirculo: 4, acima: 2 },
  deslocamento: { Alfa: '9 m', Beta: '9 m, voo 9 m' },
  sentidos: 'Visão no escuro 18 m',
  atributos: { for: 12, des: 12, con: 12 },
  ataques: [
    { nome: 'Golpe', dado: '1d6', fixo: 1, tipo: 'cortante' },
    { nome: 'Raio', so: ['Beta'], dado: '2d4', fixo: 0, tipo: 'ígneo', distancia: true },
  ],
  tracos: [
    { nome: 'Ataques múltiplos', texto: 'Faz {n/2} ataque(s) por ação.' },
    { nome: 'Grito', texto: 'Resistência de Sabedoria (CD {cd}); cura 2d8+{n}.', so: ['Beta'] },
  ],
}
