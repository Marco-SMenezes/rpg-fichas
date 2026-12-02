/**
 * Equipamento do Guia: as tabelas do capítulo de equipamento do SRD 5.1 (CC BY 4.0), em português e em metros e quilos.
 * Armas e armaduras saem dos dados do Tomo; o resto está aqui. Sem preços nas tabelas de itens; Moedas, Mercadorias e Serviços mostram os valores.
 */
import { ARMADURAS, ARMAS } from '../regras/dnd5e/dados/equipamento'
import { NOME_PROPRIEDADE } from '../regras/dnd5e/motor/ficha'
import type { Cartao } from '../escudo/cartoes'

const kg = (libras: number) => String(libras / 2).replace('.', ',')
const virgula = (n: number) => String(n).replace('.', ',')

const tabela = (cabecalho: string, linhas: string[][]) => [cabecalho, ...linhas.map((l) => l.join(' | '))].join('\n')
const cartao = (id: string, titulo: string, texto: string): Cartao => ({ id: `guia-${id}`, titulo, texto, oculto: false })

/** Item: nome e peso em libras do livro (convertido para kg). `null` = sem peso. */
type LinhaDeItem = [nome: string, libras: number | null]
const itens = (l: LinhaDeItem[]) => l.map(([nome, lb]) => [nome, lb === null ? '—' : `${kg(lb)} kg`])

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
  const linhas = ARMAS.map((a) => {
    const props = a.propriedades.map((x) => NOME_PROPRIEDADE[x] ?? x)
    if (a.versatil) props.push(`versátil ${a.versatil}`)
    if (a.distancia) props.push(`${virgula(a.distancia[0])}/${virgula(a.distancia[1])} m`)
    const dano = { perfurante: 'perfurante', cortante: 'cortante', concussao: 'concussão' }[a.tipoDano]
    return [a.nome, `${a.categoria === 'simples' ? 'Simples' : 'Marcial'}, ${a.alcance === 'corpo' ? 'corpo a corpo' : 'à distância'}`, `${a.dano} ${dano}`, `${virgula(a.peso)} kg`, props.join(', ') || '—']
  })
  // Duas armas do livro que o Tomo ainda não usa nas fichas.
  linhas.push(
    ['Zarabatana', 'Marcial, à distância', '1 perfurante', '0,5 kg', 'munição, recarga, 7,5/30 m'],
    ['Rede', 'Marcial, à distância', '—', '1,5 kg', 'especial, arremesso, 1,5/4,5 m'],
  )
  return cartao('armas', 'Armas', tabela('Arma | Tipo | Dano | Peso | Propriedades', linhas))
}

function armaduras(): Cartao {
  const cat = { leve: 'Leve', media: 'Média', pesada: 'Pesada', escudo: 'Escudo' } as const
  const linhas = ARMADURAS.map((a) => [
    a.nome,
    cat[a.categoria],
    `${a.caBase}${a.limiteDes === null ? ' + Des' : a.limiteDes > 0 ? ` + Des (máx. ${a.limiteDes})` : ''}`.replace(/^2$/, '+2'),
    a.forcaMinima ? `For ${a.forcaMinima}` : '—',
    a.desvantagemFurtividade ? 'desvantagem' : '—',
    `${virgula(a.peso)} kg`,
  ])
  return cartao('armaduras', 'Armaduras e escudo', tabela('Armadura | Tipo | CA | Força | Furtividade | Peso', linhas))
}

function aventura(): Cartao {
  const geral: LinhaDeItem[] = [
    ['Ábaco', 2],
    ['Ácido (frasco)', 1],
    ['Algemas', 6],
    ['Algibeira', 1],
    ['Ampulheta', 1],
    ['Antitoxina (frasco)', null],
    ['Aljava', 1],
    ['Aríete portátil', 35],
    ['Armadilha de caça', 25],
    ['Balança de mercador', 3],
    ['Balde', 2],
    ['Barril', 70],
    ['Baú', 25],
    ['Cadeado', 1],
    ['Caixa de fogo', 1],
    ['Cantil', 5],
    ['Cesta', 2],
    ['Cobertor', 3],
    ['Corda de cânhamo (15 m)', 10],
    ['Corda de seda (15 m)', 5],
    ['Corrente (3 m)', 10],
    ['Equipamento de pesca', 4],
    ['Escada (3 m)', 25],
    ['Espelho de aço', 0.5],
    ['Estojo de mapas ou pergaminhos', 1],
    ['Estojo de virotes', 1],
    ['Fogo alquímico (frasco)', 1],
    ['Frasco', null],
    ['Frasco ou caneca', 1],
    ['Garrafa de vidro', 2],
    ['Giz (1 pedaço)', null],
    ['Gancho de escalada', 4],
    ['Grimório', 3],
    ['Jarra ou jarro', 4],
    ['Kit de curandeiro', 3],
    ['Kit de escalada', 12],
    ['Kit de refeição', 1],
    ['Lamparina', 1],
    ['Lanterna coberta', 2],
    ['Lanterna de foco', 2],
    ['Linha (3 m)', null],
    ['Livro', 5],
    ['Luneta', 1],
    ['Lupa', null],
    ['Marreta', 10],
    ['Martelo', 3],
    ['Mochila', 5],
    ['Óleo (frasco)', 1],
    ['Panela de ferro', 10],
    ['Papel (uma folha)', null],
    ['Pé de cabra', 5],
    ['Pergaminho (uma folha)', null],
    ['Perfume (frasco)', null],
    ['Picareta de mineiro', 10],
    ['Píton', 0.25],
    ['Pedra de amolar', 1],
    ['Pá', 5],
    ['Polia e talha', 5],
    ['Poção de cura', 0.5],
    ['Rações (1 dia)', 2],
    ['Roupas comuns', 3],
    ['Roupas de viajante', 4],
    ['Roupas finas', 6],
    ['Fantasia', 4],
    ['Vestes', 4],
    ['Sabão', null],
    ['Saco', 0.5],
    ['Saco de dormir', 7],
    ['Sino', null],
    ['Tenda (duas pessoas)', 20],
    ['Tinta (frasco de 30 g)', null],
    ['Pena de escrever', null],
    ['Tocha', 1],
    ['Veneno básico (frasco)', null],
    ['Vara (3 m)', 7],
    ['Vela', null],
    ['Anel de sinete', null],
    ['Apito de sinalização', null],
    ['Cera de selar', null],
    ['Bolsa de componentes', 2],
  ]
  const geralOrdenado = [...geral].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
  const municao: LinhaDeItem[] = [
    ['Flechas (20)', 1],
    ['Agulhas de zarabatana (50)', 1],
    ['Virotes de besta (20)', 1.5],
    ['Balas de funda (20)', 1.5],
  ]
  const focos: LinhaDeItem[] = [
    ['Foco arcano: cristal', 1],
    ['Foco arcano: orbe', 3],
    ['Foco arcano: bastão', 2],
    ['Foco arcano: cajado', 4],
    ['Foco arcano: varinha', 1],
    ['Foco druídico: ramo de visgo', null],
    ['Foco druídico: totem', null],
    ['Foco druídico: cajado de madeira', 4],
    ['Foco druídico: varinha de teixo', 1],
    ['Símbolo sagrado: amuleto', 1],
    ['Símbolo sagrado: emblema', null],
    ['Símbolo sagrado: relicário', 2],
    ['Água benta (frasco)', 1],
    ['Abrolhos (saco com 20)', 2],
    ['Esferas de metal (saco com 1.000)', 2],
    ['Espetos de ferro (10)', 5],
  ]
  const cab = 'Item | Peso'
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
  const cab = 'Item | Peso'
  const artesao: LinhaDeItem[] = [
    ['Suprimentos de alquimista', 8],
    ['Suprimentos de cervejeiro', 9],
    ['Suprimentos de calígrafo', 5],
    ['Ferramentas de carpinteiro', 6],
    ['Ferramentas de cartógrafo', 6],
    ['Ferramentas de sapateiro', 5],
    ['Utensílios de cozinheiro', 8],
    ['Ferramentas de vidreiro', 5],
    ['Ferramentas de joalheiro', 2],
    ['Ferramentas de coureiro', 5],
    ['Ferramentas de pedreiro', 8],
    ['Suprimentos de pintor', 5],
    ['Ferramentas de oleiro', 3],
    ['Ferramentas de ferreiro', 8],
    ['Ferramentas de funileiro', 10],
    ['Ferramentas de tecelão', 5],
    ['Ferramentas de entalhador', 5],
  ]
  const outras: LinhaDeItem[] = [
    ['Kit de disfarce', 3],
    ['Kit de falsificação', 5],
    ['Kit de herbalismo', 3],
    ['Ferramentas de navegador', 2],
    ['Kit de venenos', 2],
    ['Ferramentas de ladrão', 1],
  ]
  const jogos: LinhaDeItem[] = [
    ['Dados', null],
    ['Xadrez dracônico', 0.5],
    ['Baralho', null],
    ['Aposta dos Três Dragões', null],
  ]
  const musica: LinhaDeItem[] = [
    ['Gaita de foles', 6],
    ['Tambor', 3],
    ['Dulcimer', 10],
    ['Flauta', 1],
    ['Alaúde', 2],
    ['Lira', 2],
    ['Trompa', 2],
    ['Flauta de Pã', 2],
    ['Charamela', 1],
    ['Viola', 1],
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
    ['Camelo', '15 m', '240 kg'],
    ['Burro ou mula', '12 m', '210 kg'],
    ['Elefante', '12 m', '660 kg'],
    ['Cavalo de tração', '12 m', '270 kg'],
    ['Cavalo de montaria', '18 m', '240 kg'],
    ['Mastim', '12 m', '97,5 kg'],
    ['Pônei', '12 m', '112,5 kg'],
    ['Cavalo de guerra', '18 m', '270 kg'],
  ]
  const arreios: LinhaDeItem[] = [
    ['Freio e rédeas', 1],
    ['Carruagem', 600],
    ['Carroça pequena', 200],
    ['Carro de guerra', 100],
    ['Ração (por dia)', 10],
    ['Sela exótica', 40],
    ['Sela de carga', 15],
    ['Sela de montaria', 25],
    ['Sela militar', 30],
    ['Alforjes', 8],
    ['Trenó', 300],
    ['Estábulo (por dia)', null],
    ['Carroção', 400],
  ]
  const barcos: string[][] = [
    ['Galé', '6,5 km/h'],
    ['Barca fluvial', '1,5 km/h'],
    ['Navio viking', '5 km/h'],
    ['Bote a remo', '2,5 km/h'],
    ['Veleiro', '3 km/h'],
    ['Navio de guerra', '4 km/h'],
  ]
  return cartao(
    'montarias',
    'Montarias e veículos',
    [
      'Animais de montaria e carga',
      tabela('Animal | Deslocamento | Carga', animais),
      'Arreios e veículos terrestres',
      'Barda (armadura de montaria): custa quatro vezes o preço da armadura equivalente e pesa o dobro.',
      tabela('Item | Peso', itens(arreios)),
      'Veículos aquáticos',
      tabela('Veículo | Velocidade', barcos),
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
    tabela('Pacote | Conteúdo', [
      ['Pacote de artista', 'mochila, saco de dormir, 2 fantasias, 5 velas, 5 dias de rações, cantil, kit de disfarce'],
      ['Pacote de assaltante', 'mochila, esferas de metal (1.000), 3 m de linha, sino, 5 velas, pé de cabra, martelo, 10 pítons, lanterna coberta, 2 frascos de óleo, 5 dias de rações, caixa de fogo, cantil, corda de cânhamo (15 m)'],
      ['Pacote de aventureiro', 'mochila, pé de cabra, martelo, 10 pítons, 10 tochas, caixa de fogo, 10 dias de rações, cantil, corda de cânhamo (15 m)'],
      ['Pacote de diplomata', 'baú, 2 estojos de mapas ou pergaminhos, roupas finas, frasco de tinta, pena de escrever, lamparina, 2 frascos de óleo, 5 folhas de papel, frasco de perfume, cera de selar, sabão'],
      ['Pacote de estudioso', 'mochila, livro de conhecimento, frasco de tinta, pena de escrever, 10 folhas de pergaminho, saquinho de areia, faca pequena'],
      ['Pacote de explorador', 'mochila, saco de dormir, kit de refeição, caixa de fogo, 10 tochas, 10 dias de rações, cantil, corda de cânhamo (15 m)'],
      ['Pacote de sacerdote', 'mochila, cobertor, 10 velas, caixa de fogo, caixa de esmolas, 2 blocos de incenso, incensário, vestes, 2 dias de rações, cantil'],
    ]),
  )
}

/** Todas as tabelas de equipamento do livro, na ordem em que aparecem no Guia. */
export function cartoesDoLivro(): Cartao[] {
  return [moedas(), armas(), armaduras(), aventura(), ferramentas(), montarias(), mercadorias(), servicos(), pacotes()]
}
