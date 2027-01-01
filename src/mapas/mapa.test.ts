import { describe, expect, it } from 'vitest'
import {
  alcance,
  alternarCanto,
  casasDoObjeto,
  tirarObjeto,
  cantoEm,
  apagarArea,
  apagarEm,
  muroEm,
  usarParede,
  vestir,
  bordaEntre,
  mapaVazio,
  marcarBorda,
  metrosDoTexto,
  normalizarMapa,
  paredes,
  pintarArea,
  materialEm,
  chaoEm,
  usarPorta,
  usarJanela,
  portaEm,
  porObjeto,
  previaDoToque,
  redimensionar,
  revelarArea,
  revelarNoTamanhoNovo,
  vistaDaMesa,
  girarObjeto,
  moverAbertura,
  moverObjeto,
  paredePerto,
  pecaEm,
  pintarPeca,
  corDaPeca,
  limparPinturas,
} from './mapa'

const sala = () => pintarArea(mapaVazio(8, 6), { x: 1, y: 1 }, { x: 3, y: 3 }, 'p')
const chaves = (cs: { x: number; y: number }[]) => cs.map((c) => `${c.x},${c.y}`)

describe('mapa', () => {
  it('pinta uma área em qualquer sentido do arraste', () => {
    const m = pintarArea(mapaVazio(8, 6), { x: 3, y: 3 }, { x: 1, y: 1 }, 'p')
    expect(m.chao).toBe(sala().chao)
    expect([...m.chao].filter((c) => c === 'p')).toHaveLength(9)
  })
  it('desenha parede no contorno do piso', () => {
    expect(paredes(sala())).toHaveLength(12)
  })
  it('apagar tira piso, portas e objetos da área', () => {
    let m = porObjeto(sala(), { x: 1, y: 1 }, 'bau')
    m = marcarBorda(m, bordaEntre({ x: 1, y: 1 }, 'leste'), 'porta')
    m = apagarArea(m, { x: 1, y: 1 }, { x: 1, y: 1 })
    expect(m.objetos).toEqual([])
    expect(m.bordas).toEqual({})
  })
  it('marcar a mesma borda de novo tira a marca', () => {
    const b = bordaEntre({ x: 1, y: 1 }, 'leste')
    expect(b).toBe(bordaEntre({ x: 2, y: 1 }, 'oeste'))
    expect(marcarBorda(marcarBorda(sala(), b, 'parede'), b, 'parede').bordas).toEqual({})
  })
  it('alcance conta 1,5 m por casa, com diagonal, sem sair do piso', () => {
    const r = chaves(alcance(sala(), { x: 1, y: 1 }, 1.5))
    expect(r.sort()).toEqual(['1,2', '2,1', '2,2'])
  })
  it('alcance não atravessa parede e passa por porta', () => {
    let m = pintarArea(mapaVazio(5, 1), { x: 0, y: 0 }, { x: 4, y: 0 }, 'p')
    m = marcarBorda(m, bordaEntre({ x: 1, y: 0 }, 'leste'), 'parede')
    expect(chaves(alcance(m, { x: 0, y: 0 }, 9))).toEqual(['1,0'])
    m = marcarBorda(m, bordaEntre({ x: 1, y: 0 }, 'leste'), 'porta')
    expect(chaves(alcance(m, { x: 0, y: 0 }, 9))).toContain('4,0')
  })
  it('lê o primeiro deslocamento em metros do bloco do monstro', () => {
    expect(metrosDoTexto('9 m, escalada 6 m')).toBe(9)
    expect(metrosDoTexto('7,5 m')).toBe(7.5)
    expect(metrosDoTexto('')).toBeNull()
  })
  it('a vista da mesa não leva nada do que está escondido', () => {
    let m = porObjeto(sala(), { x: 3, y: 3 }, 'bau')
    m = marcarBorda(m, bordaEntre({ x: 3, y: 2 }, 'oeste'), 'porta')
    const revelado = revelarArea('0'.repeat(48), m, { x: 1, y: 1 }, { x: 1, y: 3 }, true)
    const v = vistaDaMesa(m, revelado)
    expect(v.objetos).toEqual([])
    expect(v.bordas).toEqual({})
    expect(v.chao[1 * 8 + 1]).toBe('p')
    expect(v.chao[1 * 8 + 3]).toBe('?')
    // A rocha encostada no que foi revelado aparece, para a parede ser desenhada.
    expect(v.chao[1 * 8 + 0]).toBe(' ')
    expect(v.chao[0 * 8 + 6]).toBe('?')
    expect(paredes(v).length).toBeGreaterThan(0)
  })
  it('sem esconder nada, a vista é o mapa inteiro', () => {
    expect(vistaDaMesa(sala(), null).chao).toBe(sala().chao)
  })
  it('mudar o tamanho mantém o revelado nas mesmas casas', () => {
    const r = revelarArea('0'.repeat(25), mapaVazio(5, 5), { x: 1, y: 1 }, { x: 1, y: 1 }, true)
    const novo = revelarNoTamanhoNovo(r, 5, mapaVazio(10, 5))
    expect(novo.indexOf('1')).toBe(11)
    expect(novo).toHaveLength(50)
  })
  it('cresce por cima e pela esquerda levando tudo junto', () => {
    let m = porObjeto(usarPorta(sala(), '1,1,h', 'ferro'), { x: 2, y: 2 }, 'bau')
    m = { ...m, muros: { '2,1,h': 'tijolo' } }
    const n = redimensionar(m, 10, 9, 2, 3)
    expect([chaoEm(n, { x: 3, y: 4 }), chaoEm(n, { x: 1, y: 1 })]).toEqual(['p', ' '])
    expect(n.objetos).toEqual([{ x: 4, y: 5, tipo: 'bau' }])
    expect(portaEm(n, '3,4,h')).toEqual({ tipo: 'ferro', aberta: false })
    expect(n.muros).toEqual({ '4,4,h': 'tijolo' })
    const r = revelarArea('0'.repeat(48), sala(), { x: 1, y: 1 }, { x: 1, y: 1 }, true)
    expect(revelarNoTamanhoNovo(r, 8, n, 2, 3).indexOf('1')).toBe(4 * 10 + 3)
  })
  it('diminuir por cima corta o que fica de fora, e a parede solta na rocha continua', () => {
    const piso = pintarArea(mapaVazio(8, 8), { x: 0, y: 0 }, { x: 0, y: 7 }, 'p')
    const m = { ...piso, bordas: { '5,6,h': 'parede' as const } }
    const n = redimensionar(m, 8, 5, 0, -3)
    expect(n.chao.split('p')).toHaveLength(6)
    expect(n.bordas).toEqual({ '5,3,h': 'parede' })
  })
  it('objeto grande ocupa várias casas, precisa caber e sai com um toque em qualquer delas', () => {
    const m = porObjeto(sala(), { x: 1, y: 1 }, 'mesa')
    expect(m.objetos).toHaveLength(1)
    expect(tirarObjeto(m, { x: 2, y: 2 }).objetos).toEqual([])
    expect(porObjeto(sala(), { x: 3, y: 3 }, 'cama').objetos).toEqual([])
    // Outro objeto em cima de uma casa ocupada toma o lugar.
    expect(porObjeto(m, { x: 2, y: 2 }, 'bau').objetos).toEqual([{ x: 2, y: 2, tipo: 'bau' }])
    expect(apagarArea(m, { x: 2, y: 2 }, { x: 2, y: 2 }).objetos).toEqual([])
  })
  it('a mesa só vai para os jogadores quando está inteira revelada', () => {
    const m = porObjeto(sala(), { x: 1, y: 1 }, 'mesa')
    const meia = revelarArea('0'.repeat(48), m, { x: 1, y: 1 }, { x: 1, y: 2 }, true)
    expect(vistaDaMesa(m, meia).objetos).toEqual([])
    const toda = revelarArea(meia, m, { x: 2, y: 1 }, { x: 2, y: 2 }, true)
    expect(vistaDaMesa(m, toda).objetos).toHaveLength(1)
  })
  it('o fundo continua ao redimensionar, vai para a mesa e valor desconhecido vira rocha', () => {
    const m = { ...sala(), fundo: 'grama' as const }
    expect(normalizarMapa(m).fundo).toBe('grama')
    expect(redimensionar(m, 10, 10).fundo).toBe('grama')
    expect(vistaDaMesa(m, '0'.repeat(48)).fundo).toBe('grama')
    expect(normalizarMapa({ ...m, fundo: 'lava' }).fundo).toBeUndefined()
  })
  it('guarda o material de cada casa e a parede do mapa, sem mostrar o que está escondido', () => {
    const lava = pintarArea(sala(), { x: 1, y: 1 }, { x: 1, y: 1 }, 'l')
    expect(chaoEm(lava, { x: 1, y: 1 })).toBe('a')
    expect(materialEm(lava, { x: 1, y: 1 })).toBe('l')
    const m = { ...pintarArea(lava, { x: 2, y: 1 }, { x: 2, y: 1 }, 'm'), muro: 'tijolo' as const }
    expect(materialEm(normalizarMapa(m), { x: 2, y: 1 })).toBe('m')
    expect(materialEm(redimensionar(m, 10, 10), { x: 1, y: 1 })).toBe('l')
    expect(redimensionar(m, 10, 10).muro).toBe('tijolo')
    expect(vistaDaMesa(m, '0'.repeat(48)).materiais).toBeUndefined()
    // Pintar de novo com o comum, ou apagar, tira o material.
    expect(pintarArea(lava, { x: 1, y: 1 }, { x: 1, y: 1 }, 'p').materiais).toBeUndefined()
    expect(apagarArea(lava, { x: 1, y: 1 }, { x: 1, y: 1 }).materiais).toBeUndefined()
    expect(normalizarMapa({ ...m, muro: 'ouro' }).muro).toBeUndefined()
  })
  it('a porta abre e fecha no toque, troca de tipo, e a secreta fechada vira parede para a mesa', () => {
    const k = '1,1,h'
    let m = usarPorta(sala(), k, 'ferro')
    expect(portaEm(m, k)).toEqual({ tipo: 'ferro', aberta: false })
    m = usarPorta(m, k, 'ferro')
    expect(portaEm(m, k).aberta).toBe(true)
    m = usarPorta(m, k, 'secreta')
    expect(portaEm(m, k)).toEqual({ tipo: 'secreta', aberta: true })
    expect(vistaDaMesa(m, null).bordas[k]).toBe('porta')
    m = usarPorta(m, k, 'secreta')
    expect(vistaDaMesa(m, null).bordas[k]).toBe('parede')
    expect(vistaDaMesa(m, null).portas).toBeUndefined()
    expect(normalizarMapa(m).portas).toEqual({ [k]: { tipo: 'secreta' } })
    expect(marcarBorda(m, k, 'porta').portas).toBeUndefined()
    expect(apagarArea(m, { x: 0, y: 0 }, { x: 7, y: 5 }).portas).toBeUndefined()
  })
  it('normaliza dados tortos', () => {
    const m = normalizarMapa({ largura: 999, altura: 2, chao: 'px', objetos: [{ x: 50, y: 0, tipo: 'bau' }, null], bordas: { x: 'porta' } })
    expect(m.largura).toBe(40)
    expect(m.altura).toBe(5)
    expect(m.chao).toHaveLength(200)
    expect(m.objetos).toEqual([])
    expect(m.bordas).toEqual({})
  })
})

describe('janelas e cantos', () => {
  const sala = () => pintarArea(mapaVazio(8, 8), { x: 1, y: 1 }, { x: 4, y: 4 }, 'p')

  it('a janela fica na parede de fora, sobrevive ao apagar o lado de fora e bloqueia o passo', () => {
    const m = marcarBorda(sala(), '1,1,h', 'janela')
    expect(m.bordas['1,1,h']).toBe('janela')
    expect(paredes(m)).toContain('1,1,h')
    expect(apagarArea(m, { x: 1, y: 0 }, { x: 1, y: 0 }).bordas['1,1,h']).toBe('janela')
    expect(normalizarMapa(m).bordas['1,1,h']).toBe('janela')
    const dentroDaSala = marcarBorda(sala(), '2,1,v', 'janela')
    expect(alcance(dentroDaSala, { x: 1, y: 1 }, 1.5).some((c) => c.x === 2 && c.y === 1)).toBe(false)
  })

  it('o canto só entra onde há dois lados vazios e troca as duas paredes por uma diagonal', () => {
    const m = alternarCanto(sala(), { x: 1, y: 1 })
    expect(cantoEm(m, { x: 1, y: 1 })).toBe('no')
    expect(paredes(m)).toContain('1,1,e')
    expect(paredes(m)).not.toContain('1,1,h')
    expect(paredes(m)).not.toContain('1,1,v')
    expect(cantoEm(alternarCanto(sala(), { x: 4, y: 1 }), { x: 4, y: 1 })).toBe('ne')
    expect(alternarCanto(sala(), { x: 2, y: 2 }).cantos).toBeUndefined()
    expect(alternarCanto(m, { x: 1, y: 1 }).cantos).toBeUndefined()
    expect(normalizarMapa(m).cantos).toEqual(['1,1'])
  })

  it('o canto some quando deixa de ser canto, e a mesa não recebe o escondido', () => {
    const m = alternarCanto(sala(), { x: 1, y: 1 })
    expect(pintarArea(m, { x: 0, y: 1 }, { x: 0, y: 1 }, 'p').cantos).toBeUndefined()
    expect(apagarArea(m, { x: 1, y: 1 }, { x: 1, y: 1 }).cantos).toBeUndefined()
    expect(vistaDaMesa(m, '0'.repeat(64)).cantos).toBeUndefined()
  })
})

describe('móveis', () => {
  const sala = () => pintarArea(mapaVazio(10, 10), { x: 1, y: 1 }, { x: 6, y: 6 }, 'p')

  it('tocar de novo no mesmo móvel gira, e o giro troca largura por altura', () => {
    const m = porObjeto(sala(), { x: 2, y: 2 }, 'cama')
    const g = porObjeto(m, { x: 2, y: 3 }, 'cama')
    expect(g.objetos).toEqual([{ x: 2, y: 2, tipo: 'cama', giro: 1 }])
    expect(casasDoObjeto(g.objetos[0]!)).toEqual([
      { x: 2, y: 2 },
      { x: 3, y: 2 },
    ])
    let volta = g
    for (let i = 0; i < 3; i++) volta = porObjeto(volta, { x: 2, y: 2 }, 'cama')
    expect(volta.objetos).toEqual([{ x: 2, y: 2, tipo: 'cama' }])
  })

  it('o giro pula a posição que não cabe', () => {
    const m = porObjeto(sala(), { x: 6, y: 2 }, 'cama')
    expect(porObjeto(m, { x: 6, y: 2 }, 'cama').objetos[0]!.giro).toBe(2)
  })

  it('o tapete fica por baixo dos outros móveis e tirar pega primeiro o de cima', () => {
    let m = porObjeto(sala(), { x: 2, y: 2 }, 'tapete')
    m = porObjeto(m, { x: 2, y: 2 }, 'mesa')
    expect(m.objetos.map((o) => o.tipo).sort()).toEqual(['mesa', 'tapete'])
    m = tirarObjeto(m, { x: 2, y: 2 })
    expect(m.objetos.map((o) => o.tipo)).toEqual(['tapete'])
    expect(tirarObjeto(m, { x: 2, y: 2 }).objetos).toEqual([])
  })

  it('guarda o giro ao ler e descarta giro inválido', () => {
    const m = {
      ...sala(),
      objetos: [
        { x: 2, y: 2, tipo: 'cama', giro: 3 },
        { x: 4, y: 4, tipo: 'cama', giro: 9 },
      ],
    }
    expect(normalizarMapa(m).objetos.map((o) => o.giro)).toEqual([3, undefined])
  })
})

describe('estilo e plantas', () => {
  it('o estilo continua ao redimensionar, vai para a mesa e valor desconhecido vira pintado', () => {
    const m = { ...sala(), estilo: 'realista' as const }
    expect(normalizarMapa(m).estilo).toBe('realista')
    expect(redimensionar(m, 10, 10).estilo).toBe('realista')
    expect(vistaDaMesa(m, null).estilo).toBe('realista')
    expect(normalizarMapa({ ...m, estilo: 'aquarela' }).estilo).toBeUndefined()
    expect(normalizarMapa({ ...m, estilo: 'pintado' }).estilo).toBeUndefined()
  })

  it('árvore e arbusto ficam fora da sala; móvel não', () => {
    const vazio = mapaVazio(10, 10)
    expect(porObjeto(vazio, { x: 1, y: 1 }, 'arvore').objetos).toHaveLength(1)
    expect(porObjeto(vazio, { x: 1, y: 1 }, 'mesa').objetos).toEqual([])
    expect(porObjeto(vazio, { x: 8, y: 8 }, 'arvore').objetos).toEqual([])
    expect(redimensionar(porObjeto(vazio, { x: 1, y: 1 }, 'arbusto'), 8, 8).objetos).toHaveLength(1)
  })
})

describe('janelas', () => {
  it('põe, troca de modelo e tira, guardando só o que não é em arco', () => {
    const sala = pintarArea(mapaVazio(12, 12), { x: 2, y: 2 }, { x: 5, y: 5 }, 'p')
    const chave = '3,2,h'
    const arco = usarJanela(sala, chave, 'arco')
    expect(arco.bordas[chave]).toBe('janela')
    expect(arco.janelas).toBeUndefined()
    const grade = usarJanela(arco, chave, 'grade')
    expect(grade.janelas).toEqual({ [chave]: 'grade' })
    expect(normalizarMapa(JSON.parse(JSON.stringify(grade))).janelas).toEqual({ [chave]: 'grade' })
    const sem = usarJanela(grade, chave, 'grade')
    expect(sem.bordas[chave]).toBeUndefined()
    expect(sem.janelas).toBeUndefined()
  })
})

describe('parede por trecho', () => {
  const casa = (x: number, y: number, dx = 0.5, dy = 0.5) => ({ x, y, fx: x + dx, fy: y + dy })

  it('a parede escolhida vale só para os muros novos', () => {
    const pedra = sala()
    const outra = vestir(pedra, pintarArea(pedra, { x: 5, y: 1 }, { x: 6, y: 2 }, 'p'), 'madeira')
    expect(muroEm(outra, '1,1,h')).toBe('pedra')
    expect(muroEm(outra, '5,1,h')).toBe('madeira')
    expect(normalizarMapa(outra).muros).toEqual(outra.muros)
    expect(redimensionar(outra, 10, 10).muros).toEqual(outra.muros)
  })

  it('a ferramenta de parede troca o tipo de um trecho que já existe', () => {
    const m = usarParede(sala(), '1,1,h', 'tijolo')
    expect(muroEm(m, '1,1,h')).toBe('tijolo')
    expect(muroEm(m, '2,1,h')).toBe('pedra')
    expect(paredes(m)).toContain('1,1,h')
  })

  it('apagar num toque tira primeiro a peça, depois o muro e por último o chão', () => {
    let m = porObjeto(sala(), { x: 1, y: 1 }, 'pilar')
    m = apagarEm(m, casa(1, 1, 0.5, 0.05))
    expect(m.objetos).toEqual([])
    expect(paredes(m)).toContain('1,1,h')
    m = apagarEm(m, casa(1, 1, 0.5, 0.05))
    expect(paredes(m)).not.toContain('1,1,h')
    expect(chaoEm(m, { x: 1, y: 1 })).toBe('p')
    expect(paredes(normalizarMapa(m))).not.toContain('1,1,h')
    expect(paredes(usarParede(m, '1,1,h', 'pedra'))).toContain('1,1,h')
    expect(chaoEm(apagarEm(m, casa(1, 1)), { x: 1, y: 1 })).toBe(' ')
  })

  it('apagar uma área não leva a árvore que está longe', () => {
    const m = porObjeto(sala(), { x: 5, y: 3 }, 'arbusto')
    expect(apagarArea(m, { x: 1, y: 1 }, { x: 1, y: 1 }).objetos).toHaveLength(1)
    expect(apagarArea(m, { x: 5, y: 3 }, { x: 5, y: 3 }).objetos).toEqual([])
  })
})

describe('prévia do que vai ser posto', () => {
  const no = (x: number, y: number, fx = 0.5, fy = 0.5) => ({ x, y, fx: x + fx, fy: y + fy })

  it('mostra a peça onde ela cabe e avisa onde não cabe', () => {
    expect(previaDoToque(sala(), no(1, 1), { objeto: 'mesa' })).toEqual({ peca: { x: 1, y: 1, tipo: 'mesa' }, cabe: true })
    expect(previaDoToque(sala(), no(3, 3), { objeto: 'mesa' })).toEqual({ peca: { x: 3, y: 3, tipo: 'mesa' }, cabe: false })
  })
  it('sobre uma peça igual, mostra ela girada', () => {
    const m = porObjeto(sala(), { x: 1, y: 1 }, 'cama')
    expect(previaDoToque(m, no(1, 1), { objeto: 'cama' })).toMatchObject({ peca: { giro: 1 }, cabe: true })
  })
  it('mostra a porta na borda mais perto, e nada quando o toque a tiraria', () => {
    const previa = previaDoToque(sala(), no(1, 1, 0.5, 0.05), { abertura: 'ferro' })
    expect(previa).toMatchObject({ borda: '1,1,h', mapa: { bordas: { '1,1,h': 'porta' } } })
    expect(previaDoToque(sala(), no(6, 4), { abertura: 'ferro' })).toMatchObject({ mapa: null })
    const comJanela = usarJanela(sala(), '1,1,h', 'arco')
    expect(previaDoToque(comJanela, no(1, 1, 0.5, 0.05), { abertura: 'janela-arco' })).toBeNull()
  })
})

describe('ajustar peças', () => {
  const sala = () => pintarArea(mapaVazio(10, 10), { x: 1, y: 1 }, { x: 6, y: 5 }, 'p')

  it('move o objeto só para onde ele cabe inteiro e sem subir em outro', () => {
    const m = porObjeto(porObjeto(sala(), { x: 1, y: 1 }, 'cama'), { x: 4, y: 1 }, 'bau')
    const cama = m.objetos[0]!
    expect(moverObjeto(m, cama, { x: 2, y: 2 }).objetos[0]).toMatchObject({ x: 2, y: 2, tipo: 'cama' })
    expect(moverObjeto(m, cama, { x: 4, y: 1 })).toBe(m)
    expect(moverObjeto(m, cama, { x: 1, y: 5 })).toBe(m)
  })

  it('gira chegando para o lado quando a peça está encostada no muro', () => {
    const m = porObjeto(sala(), { x: 6, y: 1 }, 'cama')
    const r = girarObjeto(m, m.objetos[0]!)
    expect(r.objeto).toMatchObject({ x: 5, y: 1, giro: 1 })
    expect(r.mapa.objetos).toEqual([r.objeto])
  })

  it('pega a porta pela borda e o objeto pelo meio da casa', () => {
    const m = porObjeto(usarPorta(sala(), '1,1,v', 'ferro'), { x: 1, y: 1 }, 'bau')
    expect(pecaEm(m, { x: 1, y: 1, fx: 1.05, fy: 1.5 })).toEqual({ chave: '1,1,v' })
    expect(pecaEm(m, { x: 1, y: 1, fx: 1.5, fy: 1.5 })).toMatchObject({ objeto: { tipo: 'bau' } })
    expect(pecaEm(m, { x: 3, y: 3, fx: 3.5, fy: 3.5 })).toBeNull()
  })

  it('leva a porta, com o tipo dela, a outra parede, e a parede volta ao lugar antigo', () => {
    let m = sala()
    for (let y = 1; y <= 5; y++) m = usarParede(m, `4,${y},v`, 'pedra')
    m = usarPorta(m, '4,2,v', 'ferro')
    const movida = moverAbertura(m, '4,2,v', '4,4,v')
    expect(movida.bordas['4,4,v']).toBe('porta')
    expect(movida.portas).toEqual({ '4,4,v': { tipo: 'ferro' } })
    expect(movida.bordas['4,2,v']).toBe('parede')
    // No contorno, o muro volta sozinho; no meio do nada, não há onde pôr a porta.
    const contorno = moverAbertura(usarPorta(sala(), '1,1,v', 'madeira'), '1,1,v', '1,3,v')
    expect(contorno.bordas).toEqual({ '1,3,v': 'porta' })
    expect(moverAbertura(m, '4,2,v', '2,3,v')).toBe(m)
    expect(paredePerto(m, 1.1, 3.5, '4,2,v')).toBe('1,3,v')
  })
})

describe('pintar peças', () => {
  const sala = () => pintarArea(mapaVazio(10, 10), { x: 1, y: 1 }, { x: 6, y: 5 }, 'p')

  it('pinta o objeto, a porta e a parede, e a cor sobrevive à gravação', () => {
    let m = usarPorta(porObjeto(sala(), { x: 3, y: 3 }, 'bau'), '1,1,v', 'ferro')
    m = pintarPeca(m, { objeto: m.objetos[0]! }, 'azul').mapa
    m = pintarPeca(m, { chave: '1,1,v' }, 'vermelho').mapa
    m = pintarPeca(m, { chave: '1,1,h' }, 'verde').mapa
    expect(m.objetos[0]!.cor).toBe('azul')
    expect(m.pinturas).toEqual({ 'porta:1,1,v': 'vermelho', 'muro:1,1,h': 'verde' })
    expect(normalizarMapa(JSON.parse(JSON.stringify(m)))).toEqual(m)
    expect(pecaEm(m, { x: 2, y: 1, fx: 2.5, fy: 1.05 })).toEqual({ chave: '2,1,h' })
  })

  it('pinta todas as paredes de uma vez e tira a cor', () => {
    const toda = pintarPeca(sala(), { chave: '1,1,h' }, 'roxo', true).mapa
    expect(Object.keys(toda.pinturas!)).toHaveLength(paredes(toda).length)
    expect(pintarPeca(toda, { chave: '1,1,h' }, undefined, true).mapa.pinturas).toBeUndefined()
  })

  it('a cor acompanha a porta e o tamanho novo, e some com o que saiu', () => {
    let m = pintarPeca(usarPorta(sala(), '1,1,v', 'ferro'), { chave: '1,1,v' }, 'azul').mapa
    m = moverAbertura(m, '1,1,v', '1,3,v')
    expect(corDaPeca(m, { chave: '1,3,v' })).toBe('azul')
    expect(redimensionar(m, 12, 10, 2, 0).pinturas).toEqual({ 'porta:3,3,v': 'azul' })
    expect(limparPinturas(marcarBorda(m, '1,3,v', 'porta')).pinturas).toBeUndefined()
  })
})

it('aceita a cor personalizada e recusa o que não é cor', () => {
  let m = porObjeto(pintarArea(mapaVazio(10, 10), { x: 1, y: 1 }, { x: 6, y: 5 }, 'p'), { x: 2, y: 2 }, 'bau')
  m = pintarPeca(m, { objeto: m.objetos[0]! }, '#3a7f9c').mapa
  expect(normalizarMapa(JSON.parse(JSON.stringify(m)))).toEqual(m)
  expect(normalizarMapa({ ...m, objetos: [{ ...m.objetos[0], cor: 'url(x)' }] }).objetos[0]).not.toHaveProperty('cor')
})

describe('miúdos em cima da mesa', () => {
  const sala = () => pintarArea(mapaVazio(10, 10), { x: 1, y: 1 }, { x: 6, y: 6 }, 'p')
  const toque = (fx: number, fy: number) => ({ x: Math.floor(fx), y: Math.floor(fy), fx, fy })
  const comMesa = () => porObjeto(sala(), { x: 2, y: 2 }, 'mesa')

  it('em cima da mesa entram onde o dedo tocou, e cabem vários; no chão, no meio do quadrado', () => {
    let m = porObjeto(comMesa(), toque(2.25, 2.25), 'caneca')
    m = porObjeto(m, toque(2.75, 2.75), 'pao')
    m = porObjeto(m, toque(5.25, 5.25), 'vela')
    expect(m.objetos.map((o) => [o.tipo, o.x, o.y])).toEqual([
      ['mesa', 2, 2],
      ['caneca', 1.75, 1.75],
      ['pao', 2.25, 2.25],
      ['vela', 5, 5],
    ])
    expect(casasDoObjeto(m.objetos[1]!)).toEqual([{ x: 2, y: 2 }])
    expect(normalizarMapa(JSON.parse(JSON.stringify(m))).objetos).toEqual(m.objetos)
  })

  it('o mesmo tocado de novo gira; outro em cima dele troca', () => {
    const uma = porObjeto(comMesa(), toque(2.5, 2.5), 'adaga')
    expect(porObjeto(uma, toque(2.55, 2.5), 'adaga').objetos[1]).toMatchObject({ tipo: 'adaga', giro: 1 })
    expect(porObjeto(uma, toque(2.55, 2.5), 'vela').objetos.map((o) => o.tipo)).toEqual(['mesa', 'vela'])
  })

  it('tirar leva o miúdo tocado antes da mesa, e a mesa quando o toque é longe dele', () => {
    const m = porObjeto(comMesa(), toque(2.5, 2.5), 'caneca')
    expect(tirarObjeto(m, toque(2.3, 2.3)).objetos.map((o) => o.tipo)).toEqual(['mesa'])
    expect(tirarObjeto(m, toque(3.5, 3.5)).objetos.map((o) => o.tipo)).toEqual(['caneca'])
  })

  it('não entra na rocha', () => {
    const m = sala()
    expect(porObjeto(m, toque(8.5, 8.5), 'caneca')).toBe(m)
  })
})
