-- Tomo · ordem das anotações: a pessoa escolhe quem vem antes na lista (subir e descer).
-- A ordem é um número por anotação; empate desempata pela data de criação. As regras de acesso que já
-- existem (autor altera) cobrem a coluna nova. Pode rodar mais de uma vez.

alter table public.anotacoes add column if not exists ordem integer not null default 0;
