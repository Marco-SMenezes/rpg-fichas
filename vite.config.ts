import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// GitHub Pages serve o site em /rpg-fichas/; na Vercel, defina BASE_PATH=/ .
const base = process.env.BASE_PATH ?? '/rpg-fichas/'

/** Grava dist/sw.js com a lista do que foi construído (os desenhos dos mapas ficam de fora: guardados no uso). */
function semInternet(): Plugin {
  let saida = 'dist'
  return {
    name: 'tomo-sem-internet',
    apply: 'build',
    configResolved(c) {
      saida = resolve(c.root, c.build.outDir)
    },
    closeBundle() {
      const arquivos = readdirSync(saida, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile())
        .map((d) => relative(saida, join(d.parentPath, d.name)).replaceAll('\\', '/'))
        .filter((a) => a !== 'sw.js' && !a.startsWith('mapas/'))
        .sort()
      const modelo = readFileSync(new URL('./src/pwa/sw.js', import.meta.url), 'utf8')
      const hash = createHash('sha256').update(modelo)
      for (const a of arquivos) hash.update(a).update(readFileSync(join(saida, a)))
      writeFileSync(
        join(saida, 'sw.js'),
        modelo.replace("'__VERSAO__'", `'${hash.digest('hex').slice(0, 12)}'`).replace('= __ARQUIVOS__', `= ${JSON.stringify(arquivos)}`),
      )
    },
  }
}

export default defineConfig({
  base,
  plugins: [react(), semInternet()],
  // A lista com as 361 magias do livro deixa o pacote em ~160 kB comprimido; o aviso padrão é 500 kB sem compressão.
  build: { chunkSizeWarningLimit: 700 },
  test: {
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/regras/dnd5e/testes/preparar.ts'],
  },
})
