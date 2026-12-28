# Instalar o Tomo e usar sem internet

Pedido do Marco (28/12): instalar no celular, com ícone próprio, e a ficha abrir sem internet.

## Caminhos considerados

- `vite-plugin-pwa` (Workbox): pronto, mas é mais uma dependência grande para poucas regras.
- **Service worker próprio, curto, com a lista de arquivos gerada no build (escolhido).**

## Desenho

- Manifesto e ícones em `public/`; o navegador oferece a instalação, sem botão novo no site.
- `src/pwa/sw.js` guarda o site construído (só arquivos públicos). A página vem da rede primeiro
  (4 s de espera), então quem está com internet recebe a versão nova; sem rede vale a guardada.
  Os desenhos dos mapas ficam guardados conforme são usados.
- Nada de outro endereço passa pelo service worker: fichas, contas e livros privados do Supabase
  nunca entram nesse cache. Os livros seguem como antes, guardados no aparelho de quem tem acesso.
- Sem internet a ficha já salva no aparelho e sobe depois. Se a mesma ficha mudou aqui e na nuvem
  desde a última sincronização, a versão mais nova fica no lugar e a outra vira uma cópia
  "(outra versão)". Nada se perde em silêncio.
- "Sair e apagar deste aparelho" também apaga as cópias dos livros.
