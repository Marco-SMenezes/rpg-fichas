#!/usr/bin/env bash
# Roda tipos, regras e navegador e imprime só o resumo: tudo certo, ou a lista do que falhou.
# Uso: scripts/verificar.sh [rapido]   ("rapido" pula o navegador). O log completo fica em /tmp/tomo-verificar/.
set -u
cd "$(dirname "$0")/.."
log=/tmp/tomo-verificar
mkdir -p "$log"
falhou=0

if npx tsc -b >"$log/tipos.txt" 2>&1; then
  echo "tipos: ok"
else
  falhou=1
  echo "tipos: FALHOU"
  grep -E 'error TS' "$log/tipos.txt" | head -15
fi

if npx vitest run >"$log/regras.txt" 2>&1; then
  echo "regras: $(grep -E '^ *Tests ' "$log/regras.txt" | sed 's/^ *//')"
else
  falhou=1
  echo "regras: FALHOU"
  grep -E '(FAIL|AssertionError|Error:)' "$log/regras.txt" | head -15
fi

if [ "${1:-}" != "rapido" ]; then
  if npx playwright test --trace off --reporter=dot >"$log/navegador.txt" 2>&1; then
    echo "navegador: $(grep -E '^ *[0-9]+ passed' "$log/navegador.txt" | sed 's/^ *//')"
  else
    falhou=1
    echo "navegador: FALHOU"
    grep -E '^ +[0-9]+\) ' "$log/navegador.txt" | head -15
    grep -E '^ *[0-9]+ (failed|flaky|passed)' "$log/navegador.txt"
  fi
fi

[ "$falhou" = 0 ] && echo "TUDO CERTO" || echo "Detalhes: $log/*.txt"
exit "$falhou"
