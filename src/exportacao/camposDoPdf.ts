/**
 * Da ficha do Tomo para os campos do PDF editável de D&D em português (modelo de 3 páginas, 353 campos).
 * Só monta nomes de campo e valores: não conhece a biblioteca de PDF nem o arquivo do modelo.
 */
import { obterAntecedente, obterClasse, obterRaca, obterSubclasse, obterSubraca } from '../regras/dnd5e/dados'
import { ATRIBUTOS } from '../regras/dnd5e/dados/atributos'
import { MAGIA_POR_ID } from '../regras/dnd5e/dados/magias'
import { buscarItem } from '../regras/dnd5e/dados/equipamento'
import { maestriaDaArma } from '../regras/dnd5e/maestrias'
import { calcularFicha, habilidadesEmUso, regrasComOpcionais, substituidasPorOpcionais } from '../regras/dnd5e/motor/ficha'
import { magiasDeTalentos, magiasSempre } from '../regras/dnd5e/motor/magias'
import { xpEfetivo } from '../regras/dnd5e/motor/xp'
import type { Atributo, Personagem } from '../regras/dnd5e/tipos'

export interface CamposDoPdf {
  /** Campos de texto: nome do campo → valor. */
  texto: Record<string, string>
  /** Caixas a marcar. */
  marcadas: string[]
  /** Texto da seção Aparência da ficha. O modelo tem ali só uma caixa de imagem, então é escrito por cima da página. */
  aparencia: string
}

/** Todos os campos da seção Aparência do site, um por linha, e a descrição por último. */
export function textoDeAparencia(h: Personagem['historia']): string {
  const linhas: [string, string][] = [
    ['Gênero', h.genero],
    ['Idade', h.idade],
    ['Altura', h.altura],
    ['Peso', h.peso],
    ['Olhos', h.olhos],
    ['Cabelo', h.cabelo],
    ['Pele', h.pele],
  ]
  const campos = linhas.filter(([, v]) => v.trim()).map(([n, v]) => `${n}: ${v.trim()}`)
  return [campos.join('\n'), h.aparencia.trim()].filter(Boolean).join('\n\n')
}

const NOME_DO_ATRIBUTO: Record<Atributo, string> = {
  for: 'Força',
  des: 'Destreza',
  con: 'Constituição',
  int: 'Inteligência',
  sab: 'Sabedoria',
  car: 'Carisma',
}

export const sinal = (n: number) => (n >= 0 ? `+${n}` : String(n))

const virgula = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')

/** Escolhas de classe e subclasse já feitas (estilo de luta, invocações, metamagias, manobras, pacto, totem…) e as maestrias. */
function escolhasFeitas(p: Personagem, trocas: ReturnType<typeof calcularFicha>['trocas']): string[] {
  const substituidas = substituidasPorOpcionais(p)
  const vistas = new Set<string>()
  const linhas: string[] = []
  const armas = new Set(p.maestriasEscolhidas ?? [])
  for (const e of regrasComOpcionais(p).flatMap((r) => r.escolhas ?? [])) {
    if (e.nivel > p.nivel || substituidas.has(e.id) || vistas.has(e.id)) continue
    vistas.add(e.id)
    const valor = trocas.find((t) => t.id === e.id)?.valor ?? p.escolhasDeClasse?.[e.id]
    const opcao = e.opcoes.find((o) => o.id === valor)
    if (!opcao) continue
    if (e.id.startsWith('maestria')) armas.add(opcao.id)
    else linhas.push(`${e.rotulo}: ${opcao.nome}${opcao.resumo ? `. ${opcao.resumo}` : ''}`)
  }
  for (const arma of armas) {
    const m = maestriaDaArma(arma)
    linhas.push(`Maestria em Arma: ${buscarItem(arma)?.nome ?? arma}${m ? ` (${m.nome}). ${m.resumo}` : ''}`)
  }
  return linhas
}

/** Uma linha do equipamento, com o que a ficha mostra do item: +N, quantidade, equipado, sintonizado e as anotações. */
function linhaDoItem(i: Personagem['inventario'][number]): string {
  const bonus = i.magico?.bonus && !/\+\d/.test(i.nome) ? ` +${i.magico.bonus}` : ''
  const marcas = [
    i.equipado ? 'equipado' : '',
    i.magico?.sintonia ? (i.magico.sintonizado ? 'sintonizado' : 'exige sintonia') : '',
    i.cargas ? `cargas ${i.cargas.atual}/${i.cargas.maximo}` : '',
  ].filter(Boolean)
  const notas = i.notas?.trim().replace(/\s*\n\s*/g, ' ')
  return `${i.nome}${bonus}${i.quantidade > 1 ? ` (${i.quantidade})` : ''}${marcas.length ? ` [${marcas.join(', ')}]` : ''}${notas ? `: ${notas}` : ''}`
}

/** Linhas de magia por nível no modelo (1º ao 9º). Os rótulos seguem o nome dos campos do PDF. */
const LINHAS_DE_MAGIA = [12, 13, 13, 13, 9, 9, 9, 7, 7]
const LINHAS_DE_TRUQUE = 8

function textoDeAtaques(ataques: ReturnType<typeof calcularFicha>['ataques']): string {
  return ataques.map((a) => `${a.nome}: ${sinal(a.bonusAtaque)}, ${a.dano} ${a.tipoDano}${a.alcance ? ` (${a.alcance})` : ''}`).join('\n')
}

export function camposDoPdf(p: Personagem): CamposDoPdf {
  const f = calcularFicha(p)
  const classe = obterClasse(p.classeId)
  const subclasse = obterSubclasse(classe, p.subclasseId)
  const raca = obterRaca(p.racaId)
  const subraca = obterSubraca(raca, p.subracaId)
  const antecedente = obterAntecedente(p.antecedenteId)

  const texto: Record<string, string> = {}
  const marcadas: string[] = []
  const t = (campo: string, valor: string | number | null | undefined) => {
    if (valor === null || valor === undefined || valor === '') return
    texto[campo] = String(valor)
  }

  t('Nome do Personagem', p.nome)
  t('Nome do Personagem 2', p.nome)
  t('Classe & Nível', `${classe.nome}${subclasse ? ` (${subclasse.nome})` : ''} ${p.nivel}`)
  t('Raça', subraca?.nome ?? raca.nome)
  t('Antecedentes', antecedente.nome)
  t('Tendência', p.historia.tendencia)
  t('Nome do Jogador', p.jogador)
  t('Experiência', xpEfetivo(p))

  t('Traços de Personalidade', p.personalidade.tracos)
  t('Ideais', p.personalidade.ideais)
  t('Vínculos', p.personalidade.vinculos)
  t('Fraquezas', p.personalidade.defeitos)

  for (const { id } of ATRIBUTOS) {
    const v = f.atributos[id]
    t(NOME_DO_ATRIBUTO[id], v.valor)
    t(`Modificador de ${NOME_DO_ATRIBUTO[id]}`, sinal(v.modificador))
    const r = f.resistencias[id]
    t(`Teste de Resistência - ${NOME_DO_ATRIBUTO[id]}`, sinal(r.bonus))
    if (r.proficiente) marcadas.push(`Check Box - Teste de Resistência - ${NOME_DO_ATRIBUTO[id]}`)
  }
  for (const per of f.pericias) {
    t(`Perícia - ${per.nome}`, sinal(per.bonus))
    if (per.grau >= 1) marcadas.push(`Check Box -Perícia - ${per.nome}`)
  }

  t('Bônus de Proficiência', sinal(f.proficiencia))
  t('Bônus de Inspiração', p.estado.inspiracao ? '1' : '')
  t('Sabedoria Passiva', f.percepcaoPassiva)
  t('Classe de Armadura', f.ca.valor)
  t('Iniciativa', sinal(f.iniciativa))
  t('Deslocamento', `${String(f.deslocamento).replace('.', ',')} m`)
  t('Pontos de Vida Máximo', f.pvMaximo)
  t('Pontos de Vida Atual', p.estado.pvAtual)
  t('Pontos de Vida Temporário', p.estado.pvTemporario || '')
  t('Dados de Vida Total', `${f.dadosDeVidaTotal}d${f.dadoDeVida}`)
  t('Dados de Vida', f.dadosDeVidaRestantes)
  for (let i = 0; i < Math.min(p.estado.morte.sucessos, 3); i++) marcadas.push(`Teste Contra a Morte - Sucesso ${i + 1}`)
  for (let i = 0; i < Math.min(p.estado.morte.falhas, 3); i++) marcadas.push(`Teste Contra a Morte - Falha ${i + 1}`)

  f.ataques.slice(0, 3).forEach((a, i) => {
    t(`Arma ${i + 1}`, a.nome)
    t(`Bônus de Ataque ${i + 1}`, sinal(a.bonusAtaque))
    t(`Dano / Tipo ${i + 1}`, `${a.dano} ${a.tipoDano}`)
  })
  t(
    'Ataques & Magias',
    [
      textoDeAtaques(f.ataques.slice(3)),
      ...f.ataques.filter((a) => a.danoVersatil).map((a) => `${a.nome} com duas mãos: ${a.danoVersatil} ${a.tipoDano}`),
      ...f.danosExtras.map((d) => {
        const dado = d.porEspaco ? `${d.porEspaco.dadosBase}d${d.expressao.split('d')[1]} ou mais, gastando espaço` : d.expressao
        const alvo = d.contra ? `, mais ${d.contra.expressao} contra ${d.contra.rotulo}` : ''
        return `Dano extra, ${d.nome}: ${dado}${d.ataque ? `, ${sinal(d.ataque)} no ataque` : ''}${alvo}. ${d.detalhe}`
      }),
      f.ataquesPorAcao > 1 ? `Ataques por ação: ${f.ataquesPorAcao}` : '',
      f.ataqueFurtivo ? `Ataque Furtivo: ${f.ataqueFurtivo}` : '',
      f.sopro ? `Sopro: ${f.sopro.dano} ${f.sopro.tipo}, ${f.sopro.area} (CD ${f.sopro.cd} de ${NOME_DO_ATRIBUTO[f.sopro.teste]})` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  )

  t('Peças de Cobre', p.moedas.pc || '')
  t('Peças de Prata', p.moedas.pp || '')
  t('Peças de Electrum', p.moedas.pe || '')
  t('Peças de Ouro', p.moedas.po || '')
  t('Peças de Platina', p.moedas.pl || '')
  t(
    'Equipamento',
    [
      ...p.inventario.map(linhaDoItem),
      p.inventario.length ? `Carga: ${virgula(f.carga.peso)} kg de ${virgula(f.carga.capacidade)} kg` : '',
      f.sintonia.usados ? `Sintonia: ${f.sintonia.usados} de ${f.sintonia.limite}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  )

  const prof = f.proficiencias
  t(
    'Outras Proficiências & Idiomas',
    [
      prof.idiomas.length ? `Idiomas: ${prof.idiomas.join(', ')}` : '',
      prof.armaduras.length ? `Armaduras: ${prof.armaduras.join(', ')}` : '',
      prof.armas.length ? `Armas: ${prof.armas.join(', ')}` : '',
      prof.ferramentas.length ? `Ferramentas: ${prof.ferramentas.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  )
  const habilidades = habilidadesEmUso(f.habilidades, p)
  const escolhas = escolhasFeitas(p, f.trocas)
  // O que o jogador escreveu numa habilidade sai junto dela.
  const anotacao = (id: string) => p.anotacoesHabilidades?.[id]?.trim()
  t(
    'Características e Traços',
    [...escolhas, ...habilidades.map((h) => `${h.nome}: ${h.resumo}${anotacao(h.id) ? `\nAnotação: ${anotacao(h.id)}` : ''}`)].join('\n'),
  )

  t('Idade', p.historia.idade)
  t('Altura', p.historia.altura)
  t('Peso', p.historia.peso)
  t('Olhos', p.historia.olhos)
  t('Pele', p.historia.pele)
  t('Cabelo', p.historia.cabelo)
  t('História do Personagem', [p.historia.objetivo && `Objetivo: ${p.historia.objetivo}`, p.historia.passado].filter(Boolean).join('\n\n'))

  // Magias
  if (f.conjuracao) {
    t('Nome e Classe Conjuradora', classe.nome)
    t('Habilidade de Conjuração', NOME_DO_ATRIBUTO[f.conjuracao.atributo])
    t('CD da Magia', f.conjuracao.cd)
    t('Bônus de Ataque de Magia', sinal(f.conjuracao.ataque))
    f.conjuracao.espacos.forEach((n, i) => {
      if (i < 9 && n > 0) {
        t(`Espaços Totais ${i + 1}`, n)
        t(`Espaços Gastos ${i + 1}`, p.estado.espacosGastos[i] || '')
      }
    })
  }
  const porNivel: string[][] = Array.from({ length: 10 }, () => [])
  const preparadasPorNivel: boolean[][] = Array.from({ length: 10 }, () => [])
  // As sempre preparadas (domínio, juramento, círculo…) não ficam em p.magias; se também estiverem lá, saem uma vez só.
  const sempre = magiasSempre(p)
  const idsSempre = new Set(sempre.map((m) => m.id))
  for (const magia of sempre) {
    porNivel[magia.nivel]!.push(magia.nome)
    preparadasPorNivel[magia.nivel]!.push(magia.nivel > 0)
  }
  for (const m of p.magias) {
    const magia = MAGIA_POR_ID[m.id]
    if (!magia || idsSempre.has(m.id)) continue
    porNivel[magia.nivel]!.push(magia.nome)
    preparadasPorNivel[magia.nivel]!.push(m.preparada)
  }
  // Talentos e espécie (Iniciado em Magia…): não ficam em p.magias; as de círculo vão como preparadas.
  for (const { magia } of magiasDeTalentos(p)) {
    if (idsSempre.has(magia.id)) continue
    porNivel[magia.nivel]!.push(magia.nome)
    preparadasPorNivel[magia.nivel]!.push(magia.nivel > 0)
  }
  const sobra: string[] = []
  porNivel[0]!.forEach((nome, i) => (i < LINHAS_DE_TRUQUE ? t(`Preces e Truques ${i + 1}`, nome) : sobra.push(`Truque: ${nome}`)))
  for (let nivel = 1; nivel <= 9; nivel++) {
    const limite = LINHAS_DE_MAGIA[nivel - 1]!
    porNivel[nivel]!.forEach((nome, i) => {
      if (i < limite) {
        t(`Nome da Magia ${nivel}.${i + 1}`, nome)
        if (preparadasPorNivel[nivel]![i]) marcadas.push(`Check Box Nome da Magia ${nivel}.${i + 1}`)
      } else sobra.push(`${nivel}º nível: ${nome}`)
    })
  }
  const adicionais = [
    // O campo Deslocamento é pequeno: escalada, natação e voo entram aqui.
    f.movimentos.length
      ? `Deslocamento de ${f.movimentos.map((m) => `${{ escalada: 'escalada', natacao: 'natação', voo: 'voo' }[m.tipo]} ${String(m.metros).replace('.', ',')} m`).join(', ')}`
      : '',
    ...f.recursos.map(
      (r) =>
        `${r.nome}: ${r.maximo === null ? 'ilimitado' : `${Math.max(0, r.maximo - r.gastos)}/${r.maximo}`} (${r.recarga === 'curto' ? 'descanso curto' : 'descanso longo'})`,
    ),
    ...f.extras.map((e) => `${e.nome}: ${e.valor}`),
    f.resistenciasDano.length ? `Resistências a dano: ${f.resistenciasDano.join(', ')}` : '',
    f.imunidadesDano.length ? `Imunidades a dano: ${f.imunidadesDano.join(', ')}` : '',
    f.visaoNoEscuro ? `Visão no escuro: ${f.visaoNoEscuro} m` : '',
    f.ferramentasDeLadrao !== null ? `Ferramentas de ladrão: ${sinal(f.ferramentasDeLadrao)}` : '',
    p.estado.condicoes?.length ? `Condições: ${p.estado.condicoes.join(', ')}` : '',
    f.exaustao ? `Exaustão: nível ${f.exaustao}` : '',
    p.anotacoes.trim() ? `Anotações:\n${p.anotacoes.trim()}` : '',
    sobra.length ? `Magias que não couberam na página 3:\n${sobra.join('\n')}` : '',
  ].filter(Boolean)
  t('Características & Traços Adicionais', adicionais.join('\n'))

  return { texto, marcadas, aparencia: textoDeAparencia(p.historia) }
}
