import { defineConfig, devices } from '@playwright/test'

/**
 * Robô que usa o site inteiro (npm run robo). Fica fora de `npm run e2e`: demora bem mais e roda uma vez por semana.
 * Os livros além do SRD não entram no repositório (é público): vêm da pasta em TOMO_LIVROS. Ver robo/LEIA.md.
 */
export default defineConfig({
  testDir: '.',
  // Os roteiros que os agentes escrevem em saida/ rodam à parte (agentes.config.ts).
  testIgnore: 'saida/**',
  outputDir: './saida/playwright',
  fullyParallel: true,
  workers: Number(process.env.TOMO_TRABALHADORES ?? 3),
  timeout: 20 * 60_000,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173/rpg-fichas/', trace: 'off', reducedMotion: 'reduce', actionTimeout: 5000 },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    { name: 'celular', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/rpg-fichas/',
    cwd: '..',
    reuseExistingServer: true,
    timeout: 180_000,
  },
})
