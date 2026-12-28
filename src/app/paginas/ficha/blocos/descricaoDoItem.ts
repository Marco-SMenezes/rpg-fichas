/**
 * O que aparece ao tocar num item da janela "Adicionar item": linhas curtas, em palavras próprias, com as regras do SRD 5.1.
 * Armas e armaduras saem dos dados do catálogo; o resto está em TEXTOS.
 */
import { buscarItem, itemDaEdicao } from '../../../../regras/dnd5e/dados/equipamento'
import { maestriaDaArma } from '../../../../regras/dnd5e/maestrias'
import { NOME_PROPRIEDADE } from '../../../../regras/dnd5e/motor/ficha'
import { precoEmMoedas } from '../../../../guia/equipamento'
import type { Edicao } from '../../../../regras/dnd5e/edicoes'

export const TEXTOS: Record<string, string> = {
  algibeira: 'Bolsinha de cinto para moedas e miudezas. Guarda até 3 kg.',
  aljava: 'Estojo que guarda até 20 flechas.',
  baralho: 'Jogo de cartas. Quem tem proficiência soma o bônus nos testes do jogo.',
  caixaDeFogo: 'Pederneira, isqueiro e mecha. Acende uma tocha ou algo bem inflamável com uma ação; outras fogueiras levam 1 minuto.',
  cantil: 'Recipiente para levar água na viagem.',
  cordaCanhamo: '15 metros de corda. Tem 2 pontos de vida e arrebenta com um teste de Força CD 17.',
  dados: 'Dados para jogos de azar. Quem tem proficiência soma o bônus nos testes do jogo.',
  esferas: 'Com uma ação, cobre um quadrado de 3 m. Quem passar correndo faz salvaguarda de Destreza CD 10 ou cai; a meio deslocamento não precisa testar.',
  ferramentasDeLadrao: 'Gazuas, lima, espelho e alicate. Com proficiência, soma o bônus para abrir fechaduras e desarmar armadilhas.',
  flechas: 'Munição de arco.',
  kitDeDisfarce: 'Maquiagem, tintura e pequenos adereços. Com proficiência, soma o bônus para montar um disfarce.',
  kitDeHerbalismo: 'Pinças, pilão e sacos de ervas. Com proficiência, soma o bônus para reconhecer e preparar ervas; serve para fazer antitoxina e poção de cura.',
  kitDeFalsificacao: 'Papéis, tintas, penas e selos. Com proficiência, soma o bônus para falsificar documentos.',
  kitDeRefeicao: 'Lata com talheres, que serve de prato e panela.',
  lanternaCoberta: 'Luz plena num raio de 9 m e penumbra por mais 9 m, 6 horas por frasco de óleo. Fechando a cobertura, sobra penumbra num raio de 1,5 m.',
  linha: '3 metros de linha.',
  martelo: 'Ferramenta para cravar pítons e pregos.',
  mochila: 'Guarda até 15 kg de equipamento.',
  oleo: 'Abastece lanterna ou lâmpada por 6 horas. Pode ser derramado no chão e aceso, ou arremessado numa criatura: se ela pegar fogo em 1 minuto, sofre 5 de dano de fogo a mais.',
  peDeCabra: 'Dá vantagem nos testes de Força em que uma alavanca ajuda.',
  piton: 'Pino de ferro para cravar na pedra e prender corda.',
  racoes: 'Comida seca para um dia de viagem.',
  roupasComuns: 'Roupa do dia a dia.',
  roupasEscuras: 'Roupa escura e simples, com capuz.',
  roupasFinas: 'Roupa de boa qualidade, para ocasiões formais.',
  sacoDeDormir: 'Para dormir ao relento.',
  sino: 'Sino pequeno, útil como alarme.',
  tocha: 'Queima por 1 hora: luz plena num raio de 6 m e penumbra por mais 6 m. Um golpe com ela acesa causa 1 de dano de fogo.',
  vela: 'Queima por 1 hora: luz plena num raio de 1,5 m e penumbra por mais 1,5 m.',
  ferramentasDeTrapaca: 'Material para aplicar golpes, à escolha do personagem.',
  fantasia: 'Traje para apresentações ou para se passar por outra pessoa.',
  bau: 'Caixa de madeira reforçada. Guarda até 150 kg.',
  portaMapas: 'Tubo que protege até 10 folhas de papel ou 5 de pergaminho.',
  tinta: 'Tinta para escrever.',
  canetaTinteiro: 'Pena para escrever com tinta.',
  lampada: 'Luz plena num raio de 4,5 m e penumbra por mais 9 m, 6 horas por frasco de óleo.',
  papel: 'Uma folha para escrever.',
  perfume: 'Um frasco de perfume.',
  parafina: 'Cera para selar cartas e documentos.',
  sabao: 'Uma barra de sabão.',
  livro: 'Livro sobre um assunto de estudo.',
  pergaminho: 'Uma folha para escrever, mais resistente que o papel.',
  saquinhoDeAreia: 'Areia fina para secar a tinta.',
  facaPequena: 'Faquinha de uso geral, como para apontar penas.',
  cobertor: 'Cobertor para o frio.',
  caixaDeEsmolas: 'Caixa para recolher doações.',
  incenso: 'Para queimar em rituais e orações.',
  incensario: 'Recipiente onde o incenso queima.',
  vestes: 'Traje religioso ou cerimonial.',
  simboloSagrado: 'Foco de conjuração de clérigos e paladinos. Substitui os componentes materiais sem preço indicado.',
  bolsaDeComponentes: 'Guarda os componentes das magias. Substitui os componentes materiais sem preço indicado.',
  focoArcano: 'Cristal, orbe, cajado ou varinha. Substitui os componentes materiais sem preço indicado.',
  focoDruidico: 'Ramo, totem ou cajado. Substitui os componentes materiais sem preço indicado.',
  grimorio: 'Livro de 100 páginas onde o mago guarda suas magias.',
  virotes: 'Munição de besta.',
  instrumento: 'Com proficiência, soma o bônus nos testes para tocar.',
  acido: 'Arremessado numa criatura a até 6 m como ataque à distância: se acertar, 2d6 de dano de ácido.',
  aguaBenta: 'Arremessada como ataque à distância a até 6 m: 2d6 de dano radiante em corruptores e mortos-vivos.',
  antitoxina: 'Quem bebe tem vantagem em resistências contra veneno por 1 hora.',
  apito: 'Som agudo para dar sinais.',
  arieteportatil: 'Arromba portas: +4 no teste de Força, com vantagem se alguém ajudar.',
  armadilhaDeCaca: 'Anel de aço dentado: quem pisa faz resistência de Destreza CD 13 ou sofre 1d4 perfurante e fica preso pela corrente.',
  arpeu: 'Gancho para prender uma corda numa beirada e escalar.',
  balas: 'Munição de arma de fogo.',
  balde: 'Balde para carregar água e outras coisas.',
  baliza: 'Vara de 3 m para tocar ou cutucar coisas à distância.',
  barril: 'Guarda líquidos ou mantimentos.',
  cadeado: 'Vem com chave. Sem ela, abre-se com ferramentas de ladrão (teste de Destreza CD 15).',
  cesta: 'Cesta para carregar coisas.',
  corrente: 'Tem 10 pontos de vida e arrebenta com um teste de Força CD 20.',
  escada: 'Escada de 3 m.',
  espelho: 'Para se olhar, espiar esquinas ou fazer sinais com a luz.',
  estacasDeFerro: 'Para cravar em portas, frestas e no chão.',
  estojoDeVirotes: 'Guarda até 20 virotes.',
  estrepes: 'Com uma ação, cobre um quadrado de 1,5 m. Quem entrar faz resistência de Destreza CD 15 ou para de andar, sofre 1 perfurante e perde 3 m de deslocamento até se curar.',
  fogoAlquimico: 'Arremessado como ataque à distância a até 6 m: 1d4 de fogo no começo de cada turno do alvo, até apagarem com um teste de Destreza CD 10.',
  frasco: 'Frasco pequeno para líquidos.',
  garrafaDeVidro: 'Garrafa para líquidos.',
  grilhoes: 'Prendem uma criatura Pequena ou Média. Escapar: Destreza CD 20; arrebentar: Força CD 20. Vêm com chave.',
  jarro: 'Jarro para líquidos.',
  kitDeCurandeiro: 'Dez usos. Com uma ação, estabiliza uma criatura com 0 pontos de vida sem teste de Medicina.',
  kitDeEscalada: 'Pítons, biqueiras, luvas e arnês. Ancorado, você não cai mais de 7,5 m.',
  lanternaFocaFacho: 'Luz plena num cone de 18 m e penumbra por mais 18 m, 6 horas por frasco de óleo.',
  luneta: 'Faz o que está longe parecer duas vezes maior.',
  lupa: 'Vantagem em testes para examinar coisas pequenas ou cheias de detalhes. Também acende fogo ao sol.',
  mapa: 'Mapa de um lugar.',
  pa: 'Pá para cavar.',
  pocaoDeCura: 'Beber ou dar de beber gasta uma ação e devolve 2d4+2 pontos de vida.',
  pote: 'Pote de barro.',
  poteDeFerro: 'Panela grande de ferro.',
  redeDeArremesso: 'Substitui um ataque: criatura Grande ou menor a até 4,5 m faz resistência de Destreza (CD 8 + Des + proficiência) ou fica Contida até escapar.',
  roldana: 'Ajuda a içar até quatro vezes o peso que você levantaria.',
  roupasDeViagem: 'Roupa resistente para a estrada.',
  saca: 'Saca de pano.',
  tenda: 'Abrigo de lona para duas pessoas.',
  venenoBasico: 'Passado numa arma ou em três munições, por 1 minuto: quem for ferido faz resistência de Constituição CD 10 ou sofre 1d4 de veneno.',
}

/** O que o Livro do Jogador de 2024 descreve diferente. */
const TEXTOS_DE_2024: Record<string, string> = {
  acido: 'No lugar de um ataque, arremessa numa criatura ou objeto a até 6 m: resistência de Destreza (CD 8 + Des + proficiência) ou 2d6 de dano de ácido.',
  aguaBenta: 'No lugar de um ataque, arremessa a até 6 m: corruptor ou morto-vivo faz resistência de Destreza (CD 8 + Des + proficiência) ou sofre 2d8 radiante.',
  antitoxina: 'Ação bônus para beber: por 1 hora, vantagem nas resistências para evitar ou encerrar Envenenado.',
  cadeado: 'Vem com chave. Sem ela, abre-se com ferramentas de ladrão (Prestidigitação CD 15).',
  caixaDeFogo: 'Acender vela, lâmpada, lanterna ou tocha é uma ação bônus; outras fogueiras levam 1 minuto.',
  cordaCanhamo: '15 metros. Amarrar um nó pede Prestidigitação CD 10; romper pede Atletismo CD 20. Prende uma criatura Contida, Imobilizada ou Incapacitada; escapar pede Acrobacia CD 15.',
  corrente: 'Enrola uma criatura Contida, Imobilizada ou Incapacitada (Atletismo CD 13). Escapar: Acrobacia CD 18; arrebentar: Atletismo CD 20.',
  esferas: 'Ação Usar Objeto: cobre um quadrado de 3 m. Quem entrar faz resistência de Destreza CD 10 ou fica Caído. Recolher leva 10 minutos.',
  estrepes: 'Ação Usar Objeto: cobre um quadrado de 1,5 m. Quem entrar faz resistência de Destreza CD 15 ou sofre 1 perfurante e fica com deslocamento 0 até o começo do próximo turno.',
  fogoAlquimico: 'No lugar de um ataque, arremessa a até 6 m: resistência de Destreza (CD 8 + Des + proficiência) ou 1d4 de fogo e o alvo pega fogo.',
  grilhoes: 'Prendem uma criatura Pequena ou Média Contida, Imobilizada ou Incapacitada (Prestidigitação CD 13). Escapar: Prestidigitação CD 20; arrebentar: Atletismo CD 25.',
  livro: 'Consultar um livro sobre o tema dá +5 no teste de Arcanismo, História, Natureza ou Religião.',
  oleo: 'No lugar de um ataque, arremessa a até 6 m: resistência de Destreza (CD 8 + Des + proficiência) ou fica coberto e sofre 5 de fogo a mais se pegar fogo em 1 minuto. Derramado num quadrado de 1,5 m e aceso, queima 2 rodadas e causa 5 de fogo. Abastece lanterna ou lâmpada por 6 horas.',
  venenoBasico: 'Ação bônus para passar numa arma ou em três munições: o próximo dano perfurante ou cortante soma 1d4 de veneno. Dura 1 minuto ou até causar o dano.',
  mapa: 'Consultar um mapa detalhado dá +5 em Sobrevivência para achar o caminho naquele lugar.',
  pocaoDeCura: 'Ação bônus para beber ou dar a alguém: devolve 2d4+2 pontos de vida.',
}

const PROPRIEDADES: Record<string, string> = {
  acuidade: 'usa Força ou Destreza no ataque e no dano',
  leve: 'permite lutar com uma arma em cada mão',
  arremesso: 'pode ser arremessada',
  municao: 'cada disparo gasta uma munição',
  duasMaos: 'precisa das duas mãos para atacar',
  alcance: 'ataca a 1,5 m a mais',
  recarga: 'um disparo por ação',
  versatil: 'pode ser usada com uma ou duas mãos',
}

const DANO = { perfurante: 'perfurante', cortante: 'cortante', concussao: 'de concussão' }
const ARMADURA = { leve: 'Armadura leve', media: 'Armadura média', pesada: 'Armadura pesada', escudo: 'Escudo' }
const numero = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 3 })
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export function descricaoDoItem(id: string, edicao: Edicao): string[] {
  const doCatalogo = buscarItem(id)
  if (!doCatalogo) return []
  const item = itemDaEdicao(doCatalogo, edicao)
  const linhas: string[] = []
  if (item.tipo === 'arma') {
    const a = item
    linhas.push(`Arma ${a.categoria === 'simples' ? 'simples' : 'marcial'}, ${a.alcance === 'corpo' ? 'corpo a corpo' : 'à distância'}.`)
    linhas.push(a.dano === '0' ? 'Não causa dano: o alvo Grande ou menor fica Contido até escapar (Força CD 10).' : `Dano ${a.dano} ${DANO[a.tipoDano]}${a.versatil ? ` (${a.versatil} com duas mãos)` : ''}.`)
    if (a.distancia) linhas.push(`Alcance ${numero(a.distancia[0])} m; até ${numero(a.distancia[1])} m com desvantagem.`)
    for (const p of a.propriedades) {
      const pesada = edicao === '2024' ? 'desvantagem se o atributo do ataque for menor que 13' : 'criaturas Pequenas atacam com desvantagem'
      linhas.push(`${maiuscula(NOME_PROPRIEDADE[p] ?? p)}: ${p === 'pesada' ? pesada : PROPRIEDADES[p]}.`)
    }
    if (id === 'lancaDeMontaria') linhas.push(edicao === '2024' ? 'Pede as duas mãos, a menos que você esteja montado.' : 'Especial: desvantagem contra alvos a até 1,5 m e, a pé, pede as duas mãos.')
    const maestria = edicao === '2024' ? maestriaDaArma(id) : null
    if (maestria) linhas.push(`Maestria ${maestria.nome}: ${maestria.resumo}`)
  } else if (item.tipo === 'armadura') {
    const ca = item.categoria === 'escudo' ? '+2 na CA.' : `CA ${item.caBase}${item.limiteDes === null ? ' + Destreza' : item.limiteDes > 0 ? ` + Destreza (máx. ${item.limiteDes})` : ''}.`
    linhas.push(`${ARMADURA[item.categoria]}.`, ca)
    if (item.forcaMinima) linhas.push(`Pede Força ${item.forcaMinima}; com menos, o deslocamento cai 3 m.`)
    if (item.desvantagemFurtividade) linhas.push('Desvantagem em Furtividade.')
  } else if (TEXTOS[id]) {
    linhas.push((edicao === '2024' && TEXTOS_DE_2024[id]) || TEXTOS[id])
  }
  const preco = item.precoPo ? ` · ${precoEmMoedas(item.precoPo)}` : ''
  linhas.push(`${item.peso ? `${numero(item.peso)} kg` : 'Sem peso'}${preco}`)
  return linhas
}
