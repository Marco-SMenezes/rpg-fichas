import { defineConfig, devices } from '@playwright/test'
import { readFileSync } from 'node:fs'

const phb14 = JSON.parse(readFileSync(new URL('./src/regras/dnd5e/testes/phb14-teste.json', import.meta.url), 'utf8'))

// Testes no navegador (npm run e2e). Usam o site já construído e uma nuvem
// simulada (e2e/nuvem-simulada.ts): nada chega ao Supabase de verdade.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Fora do CI, uma bolinha por teste (saída curta); no CI, a lista completa.
  reporter: process.env.CI ? [['list']] : [['dot']],
  use: {
    baseURL: 'http://localhost:4173/rpg-fichas/',
    trace: 'off',
    // O service worker passaria na frente da nuvem simulada; só o teste de usar sem internet o liga.
    serviceWorkers: 'block',
    // As animações (janela subindo, itens entrando) mexem na posição dos elementos por uns 300 ms: os testes medem o layout parado.
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    // O Livro do Jogador além do SRD vem da nuvem; nos testes ele já está guardado no aparelho (com os textos trocados por um texto de teste).
    storageState: {
      cookies: [],
      origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'tomo:livro:phb14', value: JSON.stringify({ versao: 1, dados: phb14 }) }] }],
    },
  },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    { name: 'celular', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/rpg-fichas/',
    // Um `vite preview` esquecido na porta 4173 faria os testes rodarem no build velho: com a porta ocupada, o Playwright para e avisa.
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
