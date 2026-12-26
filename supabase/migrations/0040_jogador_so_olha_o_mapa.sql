-- Tomo · no mapa, o jogador só olha: quem põe e move as fichas é o mestre (desfaz as políticas da 0038).
-- Pode rodar mais de uma vez.
drop policy if exists "jogador entra no mapa" on public.posicoes_no_mapa;
drop policy if exists "jogador anda" on public.posicoes_no_mapa;
