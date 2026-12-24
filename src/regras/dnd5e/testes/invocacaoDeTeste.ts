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

/** Várias criaturas por conjuração, inventadas: CA fixa por tamanho, dano com o modificador e dados a mais por círculo. */
export const GRUPO_DE_TESTE: ModeloDeEspirito = {
  nome: 'Grupo de Teste',
  circuloBase: 4,
  rotulo: 'Tamanho',
  opcoes: ['Pequeno', 'Grande'],
  ca: { base: { Pequeno: 12, Grande: 15 }, fixa: true },
  pv: { base: { Pequeno: 10, Grande: 30 }, porCirculo: 0, acima: 0 },
  deslocamento: '9 m',
  sentidos: 'Visão às cegas 9 m',
  atributos: { Pequeno: { for: 8, des: 14, con: 10 }, Grande: { for: 16, des: 8, con: 10 } },
  ataques: [
    { nome: 'Pancada', so: ['Pequeno'], dado: '1d4', fixo: 2, tipo: 'energético', semCirculo: true, maisDado: { acima: 4, dado: '1d4' } },
    {
      nome: 'Pancada',
      so: ['Grande'],
      dado: '2d6',
      fixo: 3,
      tipo: 'energético',
      semCirculo: true,
      somaMod: true,
      bonus: 9,
      maisDado: { acima: 4, dado: '1d6' },
    },
  ],
  tracos: [],
  varios: { limite: 'mod', porCirculo: 2, acima: 4, custo: { Pequeno: 1, Grande: 2 } },
}
