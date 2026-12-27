/**
 * Equipamento do Guia: as tabelas do capítulo de equipamento do SRD 5.1 (CC BY 4.0), em português e em metros e quilos.
 * Armas e armaduras saem dos dados do Tomo; o resto está aqui. Preços ficam na moeda original (pc, pp, po…).
 */
import { ARMADURAS, ARMAS, buscarItem } from '../regras/dnd5e/dados/equipamento'
import { MAESTRIAS, PROPRIEDADES_DE_MAESTRIA, propriedadeDeMaestria } from '../regras/dnd5e/maestrias'
import { NOME_PROPRIEDADE } from '../regras/dnd5e/motor/ficha'
import type { Cartao } from '../escudo/cartoes'

const kg = (libras: number) => String(libras / 2).replace('.', ',')
const virgula = (n: number) => String(n).replace('.', ',')
const milhar = (n: number) => n.toLocaleString('pt-BR')

/** Preço em po vindo dos dados do Tomo, na moeda que o livro usaria (0,1 po = 1 pp; 0,05 po = 5 pc). */
export function precoEmMoedas(po: number): string {
  if (po === 0) return '—'
  if (Number.isInteger(po)) return `${milhar(po)} po`
  if (Number.isInteger(po * 10)) return `${po * 10} pp`
  return `${Math.round(po * 100)} pc`
}

const tabela = (cabecalho: string, linhas: string[][]) => [cabecalho, ...linhas.map((l) => l.join(' | '))].join('\n')
const cartao = (id: string, titulo: string, texto: string): Cartao => ({ id: `guia-${id}`, titulo, texto, oculto: false })

/** Item: nome, preço, peso em libras do livro (convertido para kg). `null` = sem peso. */
type LinhaDeItem = [nome: string, preco: string, libras: number | null]
const itens = (l: LinhaDeItem[]) => l.map(([nome, preco, lb]) => [nome, preco, lb === null ? '—' : `${kg(lb)} kg`])

function moedas(): Cartao {
  return cartao(
    'moedas',
    'Moedas e câmbio',
    [
      tabela('Moeda | Sigla | Vale em po', [
        ['Peça de cobre', 'pc', '1/100'],
        ['Peça de prata', 'pp', '1/10'],
        ['Peça de electro', 'pe', '1/2'],
        ['Peça de ouro', 'po', '1'],
        ['Peça de platina', 'pl', '10'],
      ]),
      'Dez pc valem uma pp, dez pp valem uma po e dez po valem uma pl. Cinquenta moedas pesam meio quilo.',
    ].join('\n'),
  )
}

function armas(): Cartao {
  const linhas = ARMAS.filter((a) => a.so !== '2024').map((a) => {
    const props = a.propriedades.map((x) => NOME_PROPRIEDADE[x] ?? x)
    if (a.versatil) props.push(`versátil ${a.versatil}`)
    if (a.distancia) props.push(`${virgula(a.distancia[0])}/${virgula(a.distancia[1])} m`)
    const dano = { perfurante: 'perfurante', cortante: 'cortante', concussao: 'concussão' }[a.tipoDano]
    return [
      a.nome,
      `${a.categoria === 'simples' ? 'Simples' : 'Marcial'}, ${a.alcance === 'corpo' ? 'corpo a corpo' : 'à distância'}`,
      `${a.dano} ${dano}`,
      precoEmMoedas(a.precoPo),
      `${virgula(a.peso)} kg`,
      props.join(', ') || '—',
    ]
  })
  // Duas armas do livro que o Tomo ainda não usa nas fichas.
  linhas.push(
    ['Zarabatana', 'Marcial, à distância', '1 perfurante', '10 po', '0,5 kg', 'munição, recarga, 7,5/30 m'],
    ['Rede', 'Marcial, à distância', '—', '1 po', '1,5 kg', 'especial, arremesso, 1,5/4,5 m'],
  )
  return cartao('armas', 'Armas', tabela('Arma | Tipo | Dano | Preço | Peso | Propriedades', linhas))
}

function armaduras(): Cartao {
  const cat = { leve: 'Leve', media: 'Média', pesada: 'Pesada', escudo: 'Escudo' } as const
  const linhas = ARMADURAS.map((a) => [
    a.nome,
    cat[a.categoria],
    `${a.caBase}${a.limiteDes === null ? ' + Des' : a.limiteDes > 0 ? ` + Des (máx. ${a.limiteDes})` : ''}`.replace(/^2$/, '+2'),
    a.forcaMinima ? `For ${a.forcaMinima}` : '—',
    a.desvantagemFurtividade ? 'desvantagem' : '—',
    precoEmMoedas(a.precoPo),
    `${virgula(a.peso)} kg`,
  ])
  return cartao('armaduras', 'Armaduras e escudo', tabela('Armadura | Tipo | CA | Força | Furtividade | Preço | Peso', linhas))
}

function aventura(): Cartao {
  const geral: LinhaDeItem[] = [
    ['Ábaco', '2 po', 2],
    ['Ácido (frasco)', '25 po', 1],
    ['Algemas', '2 po', 6],
    ['Algibeira', '5 pp', 1],
    ['Ampulheta', '25 po', 1],
    ['Antitoxina (frasco)', '50 po', null],
    ['Aljava', '1 po', 1],
    ['Aríete portátil', '4 po', 35],
    ['Armadilha de caça', '5 po', 25],
    ['Balança de mercador', '5 po', 3],
    ['Balde', '5 pc', 2],
    ['Barril', '2 po', 70],
    ['Baú', '5 po', 25],
    ['Cadeado', '10 po', 1],
    ['Caixa de fogo', '5 pp', 1],
    ['Cantil', '2 pp', 5],
    ['Cesta', '4 pp', 2],
    ['Cobertor', '5 pp', 3],
    ['Corda de cânhamo (15 m)', '1 po', 10],
    ['Corda de seda (15 m)', '10 po', 5],
    ['Corrente (3 m)', '5 po', 10],
    ['Equipamento de pesca', '1 po', 4],
    ['Escada (3 m)', '1 pp', 25],
    ['Espelho de aço', '5 po', 0.5],
    ['Estojo de mapas ou pergaminhos', '1 po', 1],
    ['Estojo de virotes', '1 po', 1],
    ['Fogo alquímico (frasco)', '50 po', 1],
    ['Frasco', '1 po', null],
    ['Frasco ou caneca', '2 pc', 1],
    ['Garrafa de vidro', '2 po', 2],
    ['Giz (1 pedaço)', '1 pc', null],
    ['Gancho de escalada', '2 po', 4],
    ['Grimório', '50 po', 3],
    ['Jarra ou jarro', '2 pc', 4],
    ['Kit de curandeiro', '5 po', 3],
    ['Kit de escalada', '25 po', 12],
    ['Kit de refeição', '2 pp', 1],
    ['Lamparina', '5 pp', 1],
    ['Lanterna coberta', '5 po', 2],
    ['Lanterna de foco', '10 po', 2],
    ['Linha (3 m)', '—', null],
    ['Livro', '25 po', 5],
    ['Luneta', '1.000 po', 1],
    ['Lupa', '100 po', null],
    ['Marreta', '2 po', 10],
    ['Martelo', '1 po', 3],
    ['Mochila', '2 po', 5],
    ['Óleo (frasco)', '1 pp', 1],
    ['Panela de ferro', '2 po', 10],
    ['Papel (uma folha)', '2 pp', null],
    ['Pé de cabra', '2 po', 5],
    ['Pergaminho (uma folha)', '1 pp', null],
    ['Perfume (frasco)', '5 po', null],
    ['Picareta de mineiro', '2 po', 10],
    ['Píton', '5 pc', 0.25],
    ['Pedra de amolar', '1 pc', 1],
    ['Pá', '2 po', 5],
    ['Polia e talha', '1 po', 5],
    ['Poção de cura', '50 po', 0.5],
    ['Rações (1 dia)', '5 pp', 2],
    ['Roupas comuns', '5 pp', 3],
    ['Roupas de viajante', '2 po', 4],
    ['Roupas finas', '15 po', 6],
    ['Fantasia', '5 po', 4],
    ['Vestes', '1 po', 4],
    ['Sabão', '2 pc', null],
    ['Saco', '1 pc', 0.5],
    ['Saco de dormir', '1 po', 7],
    ['Sino', '1 po', null],
    ['Tenda (duas pessoas)', '2 po', 20],
    ['Tinta (frasco de 30 g)', '10 po', null],
    ['Pena de escrever', '2 pc', null],
    ['Tocha', '1 pc', 1],
    ['Veneno básico (frasco)', '100 po', null],
    ['Vara (3 m)', '5 pc', 7],
    ['Vela', '1 pc', null],
    ['Anel de sinete', '5 po', null],
    ['Apito de sinalização', '5 pc', null],
    ['Cera de selar', '5 pp', null],
    ['Bolsa de componentes', '25 po', 2],
  ]
  const geralOrdenado = [...geral].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
  const municao: LinhaDeItem[] = [
    ['Flechas (20)', '1 po', 1],
    ['Agulhas de zarabatana (50)', '1 po', 1],
    ['Virotes de besta (20)', '1 po', 1.5],
    ['Balas de funda (20)', '4 pc', 1.5],
  ]
  const focos: LinhaDeItem[] = [
    ['Foco arcano: cristal', '10 po', 1],
    ['Foco arcano: orbe', '20 po', 3],
    ['Foco arcano: bastão', '10 po', 2],
    ['Foco arcano: cajado', '5 po', 4],
    ['Foco arcano: varinha', '10 po', 1],
    ['Foco druídico: ramo de visgo', '1 po', null],
    ['Foco druídico: totem', '1 po', null],
    ['Foco druídico: cajado de madeira', '5 po', 4],
    ['Foco druídico: varinha de teixo', '10 po', 1],
    ['Símbolo sagrado: amuleto', '5 po', 1],
    ['Símbolo sagrado: emblema', '5 po', null],
    ['Símbolo sagrado: relicário', '5 po', 2],
    ['Água benta (frasco)', '25 po', 1],
    ['Abrolhos (saco com 20)', '1 po', 2],
    ['Esferas de metal (saco com 1.000)', '1 po', 2],
    ['Espetos de ferro (10)', '1 po', 5],
  ]
  const cab = 'Item | Preço | Peso'
  return cartao(
    'aventura',
    'Equipamento de aventura',
    [
      'Uso geral',
      tabela(cab, itens(geralOrdenado)),
      'Munição',
      tabela(cab, itens(municao)),
      'Focos, símbolos e outros',
      tabela(cab, itens(focos)),
    ].join('\n'),
  )
}

function ferramentas(): Cartao {
  const cab = 'Item | Preço | Peso'
  const artesao: LinhaDeItem[] = [
    ['Suprimentos de alquimista', '50 po', 8],
    ['Suprimentos de cervejeiro', '20 po', 9],
    ['Suprimentos de calígrafo', '10 po', 5],
    ['Ferramentas de carpinteiro', '8 po', 6],
    ['Ferramentas de cartógrafo', '15 po', 6],
    ['Ferramentas de sapateiro', '5 po', 5],
    ['Utensílios de cozinheiro', '1 po', 8],
    ['Ferramentas de vidreiro', '30 po', 5],
    ['Ferramentas de joalheiro', '25 po', 2],
    ['Ferramentas de coureiro', '5 po', 5],
    ['Ferramentas de pedreiro', '10 po', 8],
    ['Suprimentos de pintor', '10 po', 5],
    ['Ferramentas de oleiro', '10 po', 3],
    ['Ferramentas de ferreiro', '20 po', 8],
    ['Ferramentas de funileiro', '50 po', 10],
    ['Ferramentas de tecelão', '1 po', 5],
    ['Ferramentas de entalhador', '1 po', 5],
  ]
  const outras: LinhaDeItem[] = [
    ['Kit de disfarce', '25 po', 3],
    ['Kit de falsificação', '15 po', 5],
    ['Kit de herbalismo', '5 po', 3],
    ['Ferramentas de navegador', '25 po', 2],
    ['Kit de venenos', '50 po', 2],
    ['Ferramentas de ladrão', '25 po', 1],
  ]
  const jogos: LinhaDeItem[] = [
    ['Dados', '1 pp', null],
    ['Xadrez dracônico', '1 po', 0.5],
    ['Baralho', '5 pp', null],
    ['Aposta dos Três Dragões', '1 po', null],
  ]
  const musica: LinhaDeItem[] = [
    ['Gaita de foles', '30 po', 6],
    ['Tambor', '6 po', 3],
    ['Dulcimer', '25 po', 10],
    ['Flauta', '2 po', 1],
    ['Alaúde', '35 po', 2],
    ['Lira', '30 po', 2],
    ['Trompa', '3 po', 2],
    ['Flauta de Pã', '12 po', 2],
    ['Charamela', '2 po', 1],
    ['Viola', '30 po', 1],
  ]
  return cartao(
    'ferramentas',
    'Ferramentas, jogos e instrumentos',
    [
      'Ferramentas de artesão',
      tabela(cab, itens(artesao)),
      'Outros kits e ferramentas',
      tabela(cab, itens(outras)),
      'Jogos',
      tabela(cab, itens(jogos)),
      'Instrumentos musicais',
      tabela(cab, itens(musica)),
    ].join('\n'),
  )
}

function montarias(): Cartao {
  const animais: string[][] = [
    ['Camelo', '50 po', '15 m', '240 kg'],
    ['Burro ou mula', '8 po', '12 m', '210 kg'],
    ['Elefante', '200 po', '12 m', '660 kg'],
    ['Cavalo de tração', '50 po', '12 m', '270 kg'],
    ['Cavalo de montaria', '75 po', '18 m', '240 kg'],
    ['Mastim', '25 po', '12 m', '97,5 kg'],
    ['Pônei', '30 po', '12 m', '112,5 kg'],
    ['Cavalo de guerra', '400 po', '18 m', '270 kg'],
  ]
  const arreios: LinhaDeItem[] = [
    ['Freio e rédeas', '2 po', 1],
    ['Carruagem', '100 po', 600],
    ['Carroça pequena', '15 po', 200],
    ['Carro de guerra', '250 po', 100],
    ['Ração (por dia)', '5 pc', 10],
    ['Sela exótica', '60 po', 40],
    ['Sela de carga', '5 po', 15],
    ['Sela de montaria', '10 po', 25],
    ['Sela militar', '20 po', 30],
    ['Alforjes', '4 po', 8],
    ['Trenó', '20 po', 300],
    ['Estábulo (por dia)', '5 pp', null],
    ['Carroção', '35 po', 400],
  ]
  const barcos: string[][] = [
    ['Galé', '30.000 po', '6,5 km/h'],
    ['Barca fluvial', '3.000 po', '1,5 km/h'],
    ['Navio viking', '10.000 po', '5 km/h'],
    ['Bote a remo', '50 po', '2,5 km/h'],
    ['Veleiro', '10.000 po', '3 km/h'],
    ['Navio de guerra', '25.000 po', '4 km/h'],
  ]
  return cartao(
    'montarias',
    'Montarias e veículos',
    [
      'Animais de montaria e carga',
      tabela('Animal | Preço | Deslocamento | Carga', animais),
      'Arreios e veículos terrestres',
      'Barda (armadura de montaria): custa quatro vezes o preço da armadura equivalente e pesa o dobro.',
      tabela('Item | Preço | Peso', itens(arreios)),
      'Veículos aquáticos',
      tabela('Veículo | Preço | Velocidade', barcos),
    ].join('\n'),
  )
}

function mercadorias(): Cartao {
  return cartao(
    'mercadorias',
    'Mercadorias',
    tabela('Preço | Mercadoria', [
      ['1 pc', '0,5 kg de trigo'],
      ['2 pc', '0,5 kg de farinha, ou uma galinha'],
      ['5 pc', '0,5 kg de sal'],
      ['1 pp', '0,5 kg de ferro, ou um metro quadrado de lona'],
      ['5 pp', '0,5 kg de cobre, ou um metro quadrado de tecido de algodão'],
      ['1 po', '0,5 kg de gengibre, ou uma cabra'],
      ['2 po', '0,5 kg de canela ou pimenta, ou uma ovelha'],
      ['3 po', '0,5 kg de cravo, ou um porco'],
      ['5 po', '0,5 kg de prata, ou um metro quadrado de linho'],
      ['10 po', 'um metro quadrado de seda, ou uma vaca'],
      ['15 po', '0,5 kg de açafrão, ou um boi'],
      ['50 po', '0,5 kg de ouro'],
      ['500 po', '0,5 kg de platina'],
    ]),
  )
}

function servicos(): Cartao {
  return cartao(
    'servicos',
    'Serviços e estilo de vida',
    [
      'Serviços',
      tabela('Serviço | Preço', [
        ['Carruagem entre cidades', '3 pc por 1,5 km'],
        ['Carruagem dentro da cidade', '1 pc'],
        ['Empregado qualificado', '2 po por dia'],
        ['Empregado sem treino', '2 pp por dia'],
        ['Mensageiro', '2 pc por 1,5 km'],
        ['Pedágio de estrada ou portão', '1 pc'],
        ['Passagem de navio', '1 pp por 1,5 km'],
      ]),
      'Comida e bebida',
      tabela('Item | Preço', [
        ['Cerveja, caneca', '4 pc'],
        ['Cerveja, galão', '2 pp'],
        ['Banquete (por pessoa)', '10 po'],
        ['Pão, um pão', '2 pc'],
        ['Queijo, um pedaço', '1 pp'],
        ['Carne, um pedaço', '3 pp'],
        ['Vinho comum, jarra', '2 pp'],
        ['Vinho fino, garrafa', '10 po'],
      ]),
      'Hospedagem e refeições, por dia',
      tabela('Padrão | Quarto | Refeições', [
        ['Sórdido', '7 pc', '3 pc'],
        ['Pobre', '1 pp', '6 pc'],
        ['Modesto', '5 pp', '3 pp'],
        ['Confortável', '8 pp', '5 pp'],
        ['Rico', '2 po', '8 pp'],
        ['Aristocrático', '4 po', '2 po'],
      ]),
      'Estilo de vida, por dia',
      tabela('Estilo | Custo', [
        ['Miserável', 'grátis'],
        ['Sórdido', '1 pp'],
        ['Pobre', '2 pp'],
        ['Modesto', '1 po'],
        ['Confortável', '2 po'],
        ['Rico', '4 po'],
        ['Aristocrático', 'a partir de 10 po'],
      ]),
    ].join('\n'),
  )
}

function pacotes(): Cartao {
  return cartao(
    'pacotes',
    'Pacotes de equipamento',
    tabela('Pacote | Preço | Conteúdo', [
      ['Pacote de artista', '40 po', 'mochila, saco de dormir, 2 fantasias, 5 velas, 5 dias de rações, cantil, kit de disfarce'],
      [
        'Pacote de assaltante',
        '16 po',
        'mochila, esferas de metal (1.000), 3 m de linha, sino, 5 velas, pé de cabra, martelo, 10 pítons, lanterna coberta, 2 frascos de óleo, 5 dias de rações, caixa de fogo, cantil, corda de cânhamo (15 m)',
      ],
      [
        'Pacote de aventureiro',
        '12 po',
        'mochila, pé de cabra, martelo, 10 pítons, 10 tochas, caixa de fogo, 10 dias de rações, cantil, corda de cânhamo (15 m)',
      ],
      [
        'Pacote de diplomata',
        '39 po',
        'baú, 2 estojos de mapas ou pergaminhos, roupas finas, frasco de tinta, pena de escrever, lamparina, 2 frascos de óleo, 5 folhas de papel, frasco de perfume, cera de selar, sabão',
      ],
      [
        'Pacote de estudioso',
        '40 po',
        'mochila, livro de conhecimento, frasco de tinta, pena de escrever, 10 folhas de pergaminho, saquinho de areia, faca pequena',
      ],
      [
        'Pacote de explorador',
        '10 po',
        'mochila, saco de dormir, kit de refeição, caixa de fogo, 10 tochas, 10 dias de rações, cantil, corda de cânhamo (15 m)',
      ],
      [
        'Pacote de sacerdote',
        '19 po',
        'mochila, cobertor, 10 velas, caixa de fogo, caixa de esmolas, 2 blocos de incenso, incensário, vestes, 2 dias de rações, cantil',
      ],
    ]),
  )
}

/** Todas as tabelas de equipamento do livro, na ordem em que aparecem no Guia. */
/** Maestria em arma (2024): só existe com um livro de 2024 carregado, que diz qual arma tem qual propriedade. */
function maestrias(): Cartao[] {
  const porArma = Object.entries(MAESTRIAS)
  if (porArma.length === 0) return []
  const linhas = porArma.map(([armaId, propId]) => [buscarItem(armaId)?.nome ?? armaId, propriedadeDeMaestria(propId)?.nome ?? propId])
  const efeitos = PROPRIEDADES_DE_MAESTRIA.map((p) => [p.nome, p.resumo])
  return [
    cartao(
      'maestrias',
      'Maestria em arma (2024)',
      `${tabela('Propriedade | Efeito', efeitos)}\nQual arma tem qual maestria:\n${tabela('Arma | Maestria', linhas)}`,
    ),
  ]
}

export function cartoesDoLivro(): Cartao[] {
  return [moedas(), armas(), ...maestrias(), armaduras(), aventura(), ferramentas(), montarias(), mercadorias(), servicos(), pacotes()]
}
