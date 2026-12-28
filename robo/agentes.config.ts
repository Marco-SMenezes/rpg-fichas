import { defineConfig } from '@playwright/test'
import config from './playwright.config'

/** Os roteiros que os agentes escrevem durante a rodada (ficam em saida/, fora do repositório). Ver AGENTES.md. */
export default defineConfig({
  ...config,
  testDir: './saida/agentes',
  testIgnore: [],
  outputDir: './saida/agentes-resultado',
  workers: 1,
  timeout: 5 * 60_000,
  use: { ...config.use, baseURL: 'http://localhost:4174/rpg-fichas/' },
  webServer: { command: 'npx vite preview --port 4174 --strictPort', url: 'http://localhost:4174/rpg-fichas/', cwd: '..', reuseExistingServer: true },
})
