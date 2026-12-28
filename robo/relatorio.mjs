/** Junta o que o robô anotou em dois textos: o mapa do site e os achados. Uso: node robo/relatorio.mjs [pasta] */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const pasta = process.argv[2] ?? process.env.TOMO_SAIDA ?? join(import.meta.dirname, 'saida')
const ler = (a) =>
  existsSync(join(pasta, a))
    ? readFileSync(join(pasta, a), 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : []

const achados = ler('achados.jsonl')
const grupos = new Map()
for (const a of achados) {
  const chave = `${a.regra}|${a.detalhe.replace(/\d+/g, '#')}`
  const g = grupos.get(chave) ?? grupos.set(chave, { ...a, onde: new Set() }).get(chave)
  g.onde.add(`${a.tela} (${a.aparelho})`)
}
const porRegra = Object.groupBy([...grupos.values()], (g) => g.regra)
let r = `# Achados do robô\n\n${grupos.size} problemas diferentes (${achados.length} ocorrências).\n`
for (const [regra, lista] of Object.entries(porRegra).sort((a, b) => b[1].length - a[1].length)) {
  r += `\n## ${regra} (${lista.length})\n\n`
  for (const g of lista)
    r += `- ${g.detalhe}\n  - onde: ${[...g.onde].slice(0, 4).join('; ')}${g.onde.size > 4 ? ` e mais ${g.onde.size - 4}` : ''}\n  - passos: ${g.passos ?? ''}. Print: ${g.print}\n`
}
writeFileSync(join(pasta, 'achados.md'), r)

const telas = Object.groupBy(ler('mapa.jsonl'), (u) => u.tela)
let m = '# Mapa do site\n\nCada tela e o que o robô usou nela, no computador e no celular.\n'
for (const [tela, usos] of Object.entries(telas)) {
  m += `\n## ${tela}\n\n`
  for (const [aparelho, us] of Object.entries(Object.groupBy(usos, (u) => u.aparelho))) {
    m += `**${aparelho}**\n`
    for (const u of us) m += `- ${u.controle}: ${u.situacao}\n`
  }
}
writeFileSync(join(pasta, 'mapa.md'), m)
console.log(`${grupos.size} problemas, ${Object.keys(telas).length} telas`)
for (const [regra, lista] of Object.entries(porRegra)) console.log(`  ${regra}: ${lista.length}`)
