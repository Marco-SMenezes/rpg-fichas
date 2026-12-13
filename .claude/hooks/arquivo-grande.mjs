#!/usr/bin/env node
// Hook PreToolUse (Read): recusa a leitura INTEIRA de arquivo de texto grande (mais de 40 KB ou 700 linhas),
// para não gastar o contexto à toa. Ler por trecho (offset e limit) sempre passa; arquivos pequenos também.
// Sai com código 2 para bloquear; a mensagem vai para o Claude, que usa Grep ou lê só o trecho.
import { readFileSync, statSync } from 'node:fs'
import { extname } from 'node:path'

let entrada
try {
  entrada = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  process.exit(0)
}

const dados = entrada?.tool_input ?? {}
const caminho = dados.file_path
if (entrada?.tool_name !== 'Read' || typeof caminho !== 'string') process.exit(0)
if (dados.offset != null || dados.limit != null || dados.pages != null) process.exit(0)

const TEXTO = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.css', '.md', '.sql', '.html', '.yml', '.yaml'])
if (!TEXTO.has(extname(caminho).toLowerCase())) process.exit(0)

const LIMITE_KB = 40
const LIMITE_LINHAS = 700
try {
  const bytes = statSync(caminho).size
  const linhas = bytes > LIMITE_KB * 1024 ? 0 : readFileSync(caminho, 'utf8').split('\n').length
  if (bytes <= LIMITE_KB * 1024 && linhas <= LIMITE_LINHAS) process.exit(0)
  const tamanho = bytes > LIMITE_KB * 1024 ? `${Math.round(bytes / 1024)} KB` : `${linhas} linhas`
  process.stderr.write(
    `Arquivo grande (${tamanho}): ${caminho}\n` +
      'Não leia inteiro: gasta contexto. Use Grep para achar o trecho e depois Read com offset e limit (uns 80 a 150 linhas).\n' +
      'Se precisa mesmo do arquivo todo, chame Read com allow_large: true.\n',
  )
  process.exit(dados.allow_large === true ? 0 : 2)
} catch {
  process.exit(0)
}
