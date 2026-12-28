-- Testes das regras de acesso (RLS). Roda num Postgres comum depois de
-- simular-supabase.sql e das migrações: supabase/testes/rodar.sh
\set ON_ERROR_STOP on
set client_min_messages = warning;

-- O dono do Tomo (vira administrador ao criar a conta).
insert into privado.config (chave, valor) values ('email_dono', 'mestre@x');
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'mestre@x'),
  ('00000000-0000-0000-0000-00000000000b', 'jogadora@x'),
  ('00000000-0000-0000-0000-00000000000c', 'intruso@x');
-- Nos testes de acesso abaixo, jogadora e intruso já foram aprovados; a aprovação em si é testada no fim.
insert into privado.aprovados (usuario) values
  ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');

create or replace function pg_temp.como(u text) returns void language sql as $$
  select set_config('role', 'authenticated', false), set_config('request.jwt.claim.sub', u, false)
$$;
create or replace function pg_temp.esperar(ok boolean, msg text) returns void language plpgsql as $$
begin
  if not ok then raise exception 'FALHOU: %', msg; end if;
  raise notice 'ok: %', msg;
end $$;
set client_min_messages = notice;

-- Fichas (0001)
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
insert into personagens (id, dados, atualizado_em) values ('pj-b', '{"nome":"Lia","racaId":"elfo","classeId":"ladino","nivel":3}', now());
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
insert into personagens (id, dados, atualizado_em) values ('pj-c', '{"nome":"Zed","nivel":1}', now());
select pg_temp.esperar((select count(*) from personagens) = 1, 'cada um só vê as próprias fichas');
update personagens set dados = '{}' where id = 'pj-b';
reset role;
select pg_temp.esperar((select dados ->> 'nome' from personagens where id = 'pj-b') = 'Lia', 'ninguém altera ficha alheia');

select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  insert into personagens (id, dono, dados, atualizado_em) values ('pj-x', '00000000-0000-0000-0000-00000000000b', '{}', now());
  raise exception 'FALHOU: criou ficha em nome de outra pessoa';
exception when insufficient_privilege then raise notice 'ok: não cria ficha em nome de outra pessoa';
end $$;

-- Campanhas (0002)
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into campanhas (nome) values ('A Mina Perdida');
create temp table if not exists pg_temp.criada (id uuid);
grant all on pg_temp.criada to authenticated;
with x as (insert into campanhas (nome) values ('Com retorno') returning id) insert into pg_temp.criada select id from x;
select pg_temp.esperar((select count(*) from pg_temp.criada) = 1, 'mestre cria campanha e recebe o id de volta');
delete from campanhas where nome = 'Com retorno';
select pg_temp.esperar((select count(*) from campanhas) = 1, 'mestre vê a própria campanha');
insert into notas_mestre (campanha_id, texto) select id, 'O vilão é o prefeito' from campanhas;
update notas_mestre set cartoes = '[{"id":"c1","titulo":"Regras da casa","texto":"x","oculto":false}]';
select pg_temp.esperar((select cartoes -> 0 ->> 'titulo' from notas_mestre) = 'Regras da casa', 'mestre guarda os cartões do escudo');
update notas_mestre set trilhas = '{"cenas":[{"id":"c1","nome":"Taverna","faixas":[]}]}';
select pg_temp.esperar((select trilhas -> 'cenas' -> 0 ->> 'nome' from notas_mestre) = 'Taverna', 'mestre guarda as trilhas sonoras');
select set_config('tomo.codigo', (select codigo from campanhas), false);
select set_config('tomo.campanha', (select id::text from campanhas), false);
select pg_temp.esperar(current_setting('tomo.codigo') ~ '^[A-Z2-9]{6}$', 'código de 6 caracteres');

select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar((select count(*) from campanhas) = 0, 'quem não está na mesa não vê a campanha');
select pg_temp.esperar((select count(*) from mesa_da_campanha(current_setting('tomo.campanha')::uuid)) = 0, 'quem não está na mesa não vê os membros');
do $$ begin
  insert into membros (campanha_id) values (current_setting('tomo.campanha')::uuid);
  raise exception 'FALHOU: entrou sem código';
exception when insufficient_privilege then raise notice 'ok: não entra sem código';
end $$;
do $$ begin
  perform entrar_na_campanha('ZZZZZZ');
  raise exception 'FALHOU: código errado aceito';
exception when no_data_found then raise notice 'ok: código errado recusado';
end $$;

select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar(entrar_na_campanha(lower(current_setting('tomo.codigo')), 'Ana') = current_setting('tomo.campanha')::uuid, 'jogadora entra pelo código (minúsculas valem)');
select entrar_na_campanha(current_setting('tomo.codigo'));
select pg_temp.esperar((select count(*) from membros) = 1, 'entrar de novo não duplica');
reset role;
update campanhas set imagem = 'data:image/jpeg;base64,AAAA' where nome = 'A Mina Perdida';
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select imagem from campanhas where nome = 'A Mina Perdida') = 'data:image/jpeg;base64,AAAA', 'jogadora vê a imagem da campanha');
select pg_temp.esperar((select notas from campanhas) = '', 'jogadora lê a campanha');
select pg_temp.esperar((select count(*) from notas_mestre) = 0, 'jogadora não lê as notas do mestre');
select pg_temp.esperar((select count(*) from notas_mestre where cartoes is not null) = 0, 'jogadora não lê o escudo');
select pg_temp.esperar((select count(*) from notas_mestre where trilhas is not null) = 0, 'jogadora não lê as trilhas');
update campanhas set nome = 'hackeada';
reset role;
select pg_temp.esperar((select nome from campanhas) = 'A Mina Perdida', 'jogadora não altera a campanha');
-- Capa do livro: o mestre escolhe, a mesa lê, ninguém mais altera.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select capa_estilo || '/' || coalesce(capa_matiz::text, 'auto') from campanhas where nome = 'A Mina Perdida') = 'pano/auto', 'capa começa em pano, cor automática');
update campanhas set capa_estilo = 'couro', capa_matiz = 190;
reset role;
select pg_temp.esperar((select capa_estilo from campanhas where nome = 'A Mina Perdida') = 'pano', 'jogadora não muda a capa');
update campanhas set capa_estilo = 'couro', capa_matiz = 190 where nome = 'A Mina Perdida';
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select capa_estilo || '/' || capa_matiz from campanhas where nome = 'A Mina Perdida') = 'couro/190', 'jogadora vê a capa que o mestre escolheu');
reset role;
do $$ begin
  update campanhas set capa_estilo = 'madeira';
  raise exception 'FALHOU: estilo de capa inválido aceito';
exception when check_violation then raise notice 'ok: estilo de capa só aceita pano ou couro';
end $$;
do $$ begin
  update campanhas set capa_matiz = 400;
  raise exception 'FALHOU: cor de capa fora de 0 a 359 aceita';
exception when check_violation then raise notice 'ok: cor da capa fica entre 0 e 359';
end $$;
update campanhas set capa_estilo = 'pano', capa_matiz = null where nome = 'A Mina Perdida';
do $$ begin
  update campanhas set imagem = 'javascript:alert(1)';
  raise exception 'FALHOU: imagem inválida aceita';
exception when check_violation then raise notice 'ok: imagem da campanha só aceita foto';
end $$;

-- Vincular ficha
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  update membros set personagem_id = 'pj-c';
  raise exception 'FALHOU: vinculou ficha alheia';
exception when insufficient_privilege then raise notice 'ok: não vincula ficha de outra pessoa';
end $$;
update membros set personagem_id = 'pj-b';
select pg_temp.esperar((select personagem_nome from mesa_da_campanha(current_setting('tomo.campanha')::uuid)) = 'Lia', 'mesa mostra o resumo da ficha');
select pg_temp.esperar((select sistema from mesa_da_campanha(current_setting('tomo.campanha')::uuid)) = 'dnd5e', 'ficha de D&D vem marcada como dnd5e');
insert into personagens (id, dados, atualizado_em) values
  ('livre-b', '{"sistema":"livre","nome":"Lia Livre","ficha":{"nome":"Lia Livre"},"modelo":{"nome":"Cyberpunk"}}', now());
do $$ begin
  update membros set personagem_id = 'livre-b';
  raise exception 'FALHOU: ficha personalizada entrou em campanha de D&D';
exception when insufficient_privilege then raise notice 'ok: campanha de D&D não aceita ficha personalizada';
end $$;

-- Campanha personalizada (0008)
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into campanhas (nome, sistema, tema, descricao) values ('Neon', 'personalizada', 'Cyberpunk', 'Uma cidade sem sol.');
select set_config('tomo.neon', (select id::text from campanhas where nome = 'Neon'), false);
select set_config('tomo.codigo_neon', (select codigo from campanhas where nome = 'Neon'), false);
do $$ begin
  update campanhas set sistema = 'dnd5e' where nome = 'Neon';
  raise exception 'FALHOU: sistema mudou';
exception when raise_exception then raise notice 'ok: o sistema da campanha não muda';
end $$;
do $$ begin
  insert into campanhas (nome, sistema) values ('X', 'gurps');
  raise exception 'FALHOU: sistema inválido aceito';
exception when check_violation then raise notice 'ok: só sistemas conhecidos';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select entrar_na_campanha(current_setting('tomo.codigo_neon'));
do $$ begin
  update membros set personagem_id = 'pj-b' where campanha_id = current_setting('tomo.neon')::uuid;
  raise exception 'FALHOU: ficha de D&D entrou em campanha personalizada';
exception when insufficient_privilege then raise notice 'ok: campanha personalizada não aceita ficha de D&D';
end $$;
update membros set personagem_id = 'livre-b' where campanha_id = current_setting('tomo.neon')::uuid;
select pg_temp.esperar((select personagem_nome || '/' || sistema || '/' || modelo_nome from mesa_da_campanha(current_setting('tomo.neon')::uuid)) = 'Lia Livre/livre/Cyberpunk', 'mesa mostra ficha personalizada com o modelo');
select pg_temp.esperar((select tema || '/' || sistema from campanhas where nome = 'Neon') = 'Cyberpunk/personalizada', 'jogadora lê tema e sistema');
reset role;
delete from campanhas where nome = 'Neon';
select pg_temp.como('00000000-0000-0000-0000-00000000000b');

select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) from personagens where id = 'pj-b') = 1, 'mestre lê a ficha vinculada');
select pg_temp.esperar((select count(*) from personagens where id = 'pj-c') = 0, 'mestre não lê ficha fora da mesa');
update personagens set dados = '{}' where id = 'pj-b';
reset role;
select pg_temp.esperar((select dados ->> 'nome' from personagens where id = 'pj-b') = 'Lia', 'mestre não altera a ficha');

-- Combate (0010)
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into combates (campanha_id) values (current_setting('tomo.campanha')::uuid);
select set_config('tomo.combate', (select id::text from combates), false);
insert into participantes (combate_id, tipo, personagem_id, usuario, nome, pv, pv_max, pv_temp, iniciativa)
  values (current_setting('tomo.combate')::uuid, 'jogador', 'pj-b', '00000000-0000-0000-0000-00000000000b', 'Lia', 10, 12, 0, 18);
insert into participantes (combate_id, tipo, nome, iniciativa) values (current_setting('tomo.combate')::uuid, 'monstro', 'Goblin 1', 15);
select set_config('tomo.pj', (select id::text from participantes where tipo = 'jogador'), false);
select set_config('tomo.mon', (select id::text from participantes where tipo = 'monstro'), false);
insert into segredos_do_combate (participante_id, pv, pv_max, ca) values (current_setting('tomo.mon')::uuid, 7, 7, 15);

select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from combates) = 1 and (select count(*) from participantes) = 2, 'mesa vê o combate');
select pg_temp.esperar((select count(*) from segredos_do_combate) = 0, 'jogadora não lê segredos dos monstros');
update combates set rodada = 9;
reset role;
select pg_temp.esperar((select rodada from combates) = 1, 'jogadora não passa o turno');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select atualizar_meu_participante(current_setting('tomo.pj')::uuid, '{"pv": 4, "nome": "x"}');
reset role;
select pg_temp.esperar((select pv || '/' || nome from participantes where tipo = 'jogador') = '4/Lia', 'jogadora mexe só na própria vida');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select atualizar_meu_participante(current_setting('tomo.pj')::uuid, '{"morte_sucessos": 2, "morte_falhas": 1}');
reset role;
select pg_temp.esperar((select morte_sucessos || '/' || morte_falhas from participantes where tipo = 'jogador') = '2/1', 'testes contra a morte ficam na linha para a mesa ver');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  perform atualizar_meu_participante(current_setting('tomo.mon')::uuid, '{"iniciativa": 1}');
  raise exception 'FALHOU: jogadora mexeu no monstro';
exception when insufficient_privilege then raise notice 'ok: jogadora não mexe no monstro';
end $$;
do $$ begin
  insert into ajustes_de_vida (participante_id, delta) values (current_setting('tomo.pj')::uuid, 5);
  raise exception 'FALHOU: jogadora criou ajuste';
exception when insufficient_privilege then raise notice 'ok: jogadora não cria ajuste';
end $$;

select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar((select count(*) from combates) = 0 and (select count(*) from participantes) = 0, 'intruso não vê o combate');
reset role;
update participantes set usuario = '00000000-0000-0000-0000-00000000000c' where tipo = 'jogador';
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform atualizar_meu_participante(current_setting('tomo.pj')::uuid, '{"pv": 1}');
  raise exception 'FALHOU: quem não está na mesa mexeu na linha';
exception when insufficient_privilege then raise notice 'ok: quem não está na mesa não mexe na linha do combate';
end $$;
reset role;
update participantes set usuario = '00000000-0000-0000-0000-00000000000b' where tipo = 'jogador';
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update participantes set pv = 9 where id = current_setting('tomo.pj')::uuid;
select pg_temp.esperar((select pv from participantes where id = current_setting('tomo.pj')::uuid) = 9, 'mestre atualiza na hora a vida do jogador na linha');

select pg_temp.como('00000000-0000-0000-0000-00000000000a');
do $$ begin
  insert into ajustes_de_vida (participante_id, delta) values (current_setting('tomo.mon')::uuid, -1);
  raise exception 'FALHOU: ajuste em monstro';
exception when insufficient_privilege then raise notice 'ok: ajuste de vida só para jogadores';
end $$;
insert into ajustes_de_vida (participante_id, delta) values (current_setting('tomo.pj')::uuid, -3);
select set_config('tomo.ajuste', (select id::text from ajustes_de_vida), false);
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar(pegar_ajuste(current_setting('tomo.ajuste')::bigint) is null, 'intruso não pega ajuste');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from ajustes_de_vida) = 1, 'jogadora vê o ajuste pedido para ela');
select pg_temp.esperar(pegar_ajuste(current_setting('tomo.ajuste')::bigint) = -3, 'mestre pede ajuste e a dona aplica');
select pg_temp.esperar(pegar_ajuste(current_setting('tomo.ajuste')::bigint) is null, 'o mesmo ajuste não é aplicado duas vezes');

-- Condições dos jogadores (0017)
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select atualizar_meu_participante(current_setting('tomo.pj')::uuid, '{"condicoes": ["Envenenado", "Caído"]}');
reset role;
select pg_temp.esperar((select array_to_string(condicoes, ',') from participantes where tipo = 'jogador') = 'Envenenado,Caído', 'jogadora manda as condições da ficha para a linha');
do $$ begin
  update participantes set condicoes = '{Cego}' where id = current_setting('tomo.mon')::uuid;
  raise exception 'FALHOU: condição pública em monstro';
exception when check_violation then raise notice 'ok: condições de monstro ficam só no segredo';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into ajustes_de_vida (participante_id, condicao, ligar) values (current_setting('tomo.pj')::uuid, 'Cego', true);
select set_config('tomo.ajuste2', (select max(id)::text from ajustes_de_vida), false);
do $$ begin
  insert into ajustes_de_vida (participante_id, delta, condicao, ligar) values (current_setting('tomo.pj')::uuid, 2, 'Cego', true);
  raise exception 'FALHOU: ajuste com vida e condição';
exception when check_violation then raise notice 'ok: ajuste é de vida ou de condição';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar(pegar_ajuste(current_setting('tomo.ajuste2')::bigint) is null, 'versão antiga não engole ajuste de condição');
select pg_temp.esperar(pegar_ajuste_completo(current_setting('tomo.ajuste2')::bigint) = '{"delta": null, "condicao": "Cego", "ligar": true, "morte_falhas": null, "morte_sucessos": null}', 'jogadora pega o ajuste de condição');
select pg_temp.esperar(pegar_ajuste_completo(current_setting('tomo.ajuste2')::bigint) is null, 'ajuste de condição só uma vez');

-- Histórico (0018)
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update segredos_do_combate set pv = 3, condicoes = '{Envenenado}' where participante_id = current_setting('tomo.mon')::uuid;
update combates set rodada = 2, vez = current_setting('tomo.pj')::uuid;
select pg_temp.esperar((select count(*) from historico_do_combate where so_mestre) = 2, 'mestre vê vida e condição do monstro no histórico');
select pg_temp.esperar((select count(*) from historico_do_combate where tipo = 'rodada' and para = 2) = 1 and (select count(*) from historico_do_combate where tipo = 'vez' and nome = 'Lia') = 1, 'rodada e vez entram no histórico');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from historico_do_combate where so_mestre) = 0, 'jogadora não vê segredos no histórico');
select pg_temp.esperar((select count(*) from historico_do_combate where tipo = 'vida' and nome = 'Lia' and de = 10 and para = 4) = 1, 'jogadora vê a vida dela no histórico');
select pg_temp.esperar((select count(*) from historico_do_combate where tipo = 'condicao' and detalhe = 'Caído' and para = 1) = 1, 'condição da jogadora no histórico');
select pg_temp.esperar((select count(*) from historico_do_combate where tipo = 'morte' and detalhe = 'sucesso' and para = 2) = 1, 'teste contra a morte no histórico');
select atualizar_meu_participante(current_setting('tomo.pj')::uuid, '{"pv": 3}');
select atualizar_meu_participante(current_setting('tomo.pj')::uuid, '{"pv": 1}');
select pg_temp.esperar((select de || '>' || para from historico_do_combate where tipo = 'vida' order by id desc limit 1) = '9>1', 'mudanças seguidas de vida viram uma entrada');
do $$ begin
  insert into historico_do_combate (combate_id, tipo) values (current_setting('tomo.combate')::uuid, 'vez');
  raise exception 'FALHOU: jogadora escreveu no histórico';
exception when insufficient_privilege then raise notice 'ok: ninguém escreve no histórico à mão';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar((select count(*) from historico_do_combate) = 0, 'intruso não vê o histórico');

-- Ataques (0019)
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select atualizar_meu_participante(current_setting('tomo.pj')::uuid, '{"ca": 16}');
select pg_temp.esperar((atacar(current_setting('tomo.pj')::uuid, current_setting('tomo.mon')::uuid, 'Espada', 14, 10) ->> 'acertou')::boolean = false, 'ataque abaixo da CA secreta erra');
select pg_temp.esperar((atacar(current_setting('tomo.pj')::uuid, current_setting('tomo.mon')::uuid, 'Espada', 2, 20) ->> 'acertou')::boolean, '20 natural sempre acerta');
select pg_temp.esperar((atacar(current_setting('tomo.pj')::uuid, current_setting('tomo.mon')::uuid, 'Espada', 30, 1) ->> 'acertou')::boolean = false, '1 natural sempre erra');
select set_config('tomo.ataque', atacar(current_setting('tomo.pj')::uuid, current_setting('tomo.mon')::uuid, 'Espada', 16, 12) ->> 'ataque', false);
select causar_dano(current_setting('tomo.ataque')::bigint, 2);
do $$ begin
  perform causar_dano(current_setting('tomo.ataque')::bigint, 50);
  raise exception 'FALHOU: dano aplicado duas vezes';
exception when insufficient_privilege then raise notice 'ok: o dano de um acerto vale uma vez só';
end $$;
select pg_temp.esperar((select count(*) from historico_do_combate where tipo = 'ataque' and nome = 'Lia' and de = 1 and para = 2 and detalhe = 'Goblin 1 · Espada') = 1, 'ataque com dano no histórico para a mesa');
-- Condições do alvo (0041): quem ataca vê só as que mudam o ataque.
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update segredos_do_combate set condicoes = '{Envenenado,Caído,Atordoado}' where participante_id = current_setting('tomo.mon')::uuid;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar(condicoes_do_alvo(current_setting('tomo.mon')::uuid) = '{Caído,Atordoado}', 'quem ataca vê só as condições que mudam o ataque');
select pg_temp.esperar((select count(*) from segredos_do_combate) = 0, 'jogadora continua sem ler o segredo');
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar(condicoes_do_alvo(current_setting('tomo.mon')::uuid) is null, 'intruso não vê condição de ninguém');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  perform atacar(current_setting('tomo.pj')::uuid, current_setting('tomo.pj')::uuid, 'Espada', 20, 15);
  raise exception 'FALHOU: jogadora atacou um jogador pelo banco';
exception when insufficient_privilege then raise notice 'ok: jogador só ataca monstro pelo banco';
end $$;
do $$ begin
  perform registrar_ataque_do_mestre(current_setting('tomo.mon')::uuid, current_setting('tomo.pj')::uuid, 'Garra', true, 5);
  raise exception 'FALHOU: jogadora registrou ataque do mestre';
exception when insufficient_privilege then raise notice 'ok: só o mestre registra o ataque dele';
end $$;
reset role;
select pg_temp.esperar((select pv from segredos_do_combate where participante_id = current_setting('tomo.mon')::uuid) = 1, 'dano do jogador sai da vida do monstro');
select pg_temp.esperar((select ca from participantes where id = current_setting('tomo.pj')::uuid) = 16, 'CA do jogador vem da ficha');
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform atacar(current_setting('tomo.pj')::uuid, current_setting('tomo.mon')::uuid, 'Espada', 20, 15);
  raise exception 'FALHOU: intruso atacou';
exception when insufficient_privilege then raise notice 'ok: quem não é dono não ataca';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select registrar_ataque_do_mestre(current_setting('tomo.mon')::uuid, current_setting('tomo.pj')::uuid, 'Garra', true, 5);
select pg_temp.esperar((select count(*) from historico_do_combate where tipo = 'ataque' and nome = 'Goblin 1' and para = 5) = 1, 'mestre registra o ataque do monstro');
do $$ begin
  update participantes set ca = 12 where id = current_setting('tomo.mon')::uuid;
  raise exception 'FALHOU: CA pública em monstro';
exception when check_violation then raise notice 'ok: CA de monstro fica só no segredo';
end $$;

select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select adicionar_monstros(current_setting('tomo.combate')::uuid, '[{"nome":"Orc 1","resumo":"Monstro · Humanoide","desempate":1,"pv":15,"pv_max":15,"ca":13,"monstro":{}},{"nome":"Orc 2","resumo":"Monstro · Humanoide","desempate":1,"pv":15,"pv_max":15,"ca":13,"monstro":{}}]');
select pg_temp.esperar((select count(*) from participantes p join segredos_do_combate s on s.participante_id = p.id where p.nome like 'Orc %') = 2, 'mestre adiciona monstros com vida de uma vez');
do $$ begin
  perform adicionar_monstros(current_setting('tomo.combate')::uuid, '[{"nome":"Orc 3","pv":15,"pv_max":15,"ca":13},{"nome":"Orc 4","ca":13}]');
  raise exception 'FALHOU: monstro sem vida entrou';
exception when not_null_violation then raise notice 'ok: monstro sem vida não entra';
end $$;
select pg_temp.esperar((select count(*) from participantes where nome in ('Orc 3', 'Orc 4')) = 0, 'adicionar monstros é tudo ou nada');
select adicionar_monstros(current_setting('tomo.combate')::uuid, '[{"nome":"Vilão","resumo":"Personagem do mestre","pv":30,"pv_max":30,"ca":16,"personagem_id":"pj-a","usuario":"00000000-0000-0000-0000-00000000000a"}]');
select pg_temp.esperar((select personagem_id || '/' || usuario::text from participantes where nome = 'Vilão') = 'pj-a/00000000-0000-0000-0000-00000000000a', 'mestre põe a própria ficha escondida no combate');
do $$ begin
  perform adicionar_monstros(current_setting('tomo.combate')::uuid, '[{"nome":"Falso","pv":1,"pv_max":1,"ca":1,"usuario":"00000000-0000-0000-0000-00000000000b"}]');
  raise exception 'FALHOU: ficha escondida em nome de outra pessoa';
exception when insufficient_privilege then raise notice 'ok: ficha escondida só em nome do próprio mestre';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  perform adicionar_monstros(current_setting('tomo.combate')::uuid, '[{"nome":"Orc 9","pv":1,"pv_max":1,"ca":1}]');
  raise exception 'FALHOU: jogadora adicionou monstro';
exception when insufficient_privilege then raise notice 'ok: jogadora não adiciona monstros';
end $$;
-- Trazer de volta (0021)
reset role;
update participantes set pv = 9, morte_sucessos = 0, morte_falhas = 0 where id = current_setting('tomo.pj')::uuid;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  perform trazer_de_volta(current_setting('tomo.pj')::uuid);
  raise exception 'FALHOU: trouxe de volta quem está vivo';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: quem está vivo não "volta" (não serve de cura)';
end $$;
reset role;
update participantes set pv = 0, morte_sucessos = 1, morte_falhas = 3 where id = current_setting('tomo.pj')::uuid;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform trazer_de_volta(current_setting('tomo.pj')::uuid);
  raise exception 'FALHOU: quem não está na mesa trouxe alguém de volta';
exception when insufficient_privilege then raise notice 'ok: quem não está na mesa não traz de volta';
end $$;
do $$ begin
  perform trazer_de_volta(current_setting('tomo.mon')::uuid);
  raise exception 'FALHOU: trouxe monstro de volta';
exception when insufficient_privilege or raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: monstro não volta por aqui';
end $$;
-- Outra pessoa da mesa (nem a dona, nem o mestre) também pode.
reset role;
insert into membros (campanha_id, usuario, apelido) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000c', 'Zed');
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select trazer_de_volta(current_setting('tomo.pj')::uuid);
reset role;
select pg_temp.esperar((select pv || '/' || morte_sucessos || '/' || morte_falhas from participantes where id = current_setting('tomo.pj')::uuid) = '1/0/0', 'outra pessoa da mesa traz de volta: 1 PV e testes zerados na linha');
select pg_temp.esperar((select count(*) from ajustes_de_vida where participante_id = current_setting('tomo.pj')::uuid and delta = 1 and not aplicado) = 1, 'fica um ajuste de +1 PV para a ficha da dona aplicar');
delete from membros where usuario = '00000000-0000-0000-0000-00000000000c' and campanha_id = current_setting('tomo.campanha')::uuid;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar(pegar_ajuste_completo((select id from ajustes_de_vida where delta = 1 and not aplicado)) = '{"delta": 1, "condicao": null, "ligar": null, "morte_falhas": null, "morte_sucessos": null}', 'a dona pega o ajuste e a ficha volta com 1 PV');
do $$ begin
  perform trazer_de_volta(current_setting('tomo.pj')::uuid);
  raise exception 'FALHOU: trouxe de volta duas vezes';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: não dá para trazer de volta quem já voltou';
end $$;
-- O mestre também.
reset role;
update participantes set pv = 0, morte_sucessos = 0, morte_falhas = 3 where id = current_setting('tomo.pj')::uuid;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select trazer_de_volta(current_setting('tomo.pj')::uuid);
select pg_temp.esperar((select pv || '/' || morte_falhas from participantes where id = current_setting('tomo.pj')::uuid) = '1/0', 'o mestre também traz de volta');
-- Conta sem aprovação não traz.
reset role;
update participantes set pv = 0, morte_falhas = 3 where id = current_setting('tomo.pj')::uuid;
delete from privado.aprovados where usuario = '00000000-0000-0000-0000-00000000000c';
insert into membros (campanha_id, usuario, apelido) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000c', 'Zed');
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform trazer_de_volta(current_setting('tomo.pj')::uuid);
  raise exception 'FALHOU: conta pendente trouxe alguém de volta';
exception when raise_exception or insufficient_privilege then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: conta pendente não traz de volta';
end $$;
reset role;
delete from membros where usuario = '00000000-0000-0000-0000-00000000000c' and campanha_id = current_setting('tomo.campanha')::uuid;
insert into privado.aprovados (usuario) values ('00000000-0000-0000-0000-00000000000c') on conflict do nothing;

-- Aliados criaturas (0022): linha de jogador sem ficha e sem dono, com vida pública e o bloco no segredo
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select adicionar_aliados(current_setting('tomo.combate')::uuid, '[{"nome":"Capitã Lia 1","resumo":"Aliado · Humanoide","desempate":2,"pv":20,"pv_max":20,"ca":15,"monstro":{"nome":"Capitã Lia","acoes":[{"nome":"Espada","texto":"+5"}]}},{"nome":"Capitã Lia 2","resumo":"Aliado · Humanoide","desempate":2,"pv":20,"pv_max":20,"ca":15,"monstro":{"nome":"Capitã Lia","acoes":[{"nome":"Espada","texto":"+5"}]}}]');
reset role;
select pg_temp.esperar((select count(*) from participantes where nome like 'Capitã Lia %' and tipo = 'jogador' and personagem_id is null and usuario is null) = 2, 'mestre adiciona aliados criatura de uma vez: jogador sem ficha e sem dono');
select pg_temp.esperar((select count(*) from segredos_do_combate s join participantes p on p.id = s.participante_id where p.nome like 'Capitã Lia %' and s.monstro ->> 'nome' = 'Capitã Lia') = 2, 'o bloco de estatísticas do aliado fica no segredo');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from participantes where nome like 'Capitã Lia %' and pv = 20 and ca = 15) = 2, 'jogadora vê a vida e a CA do aliado');
select pg_temp.esperar((select count(*) from segredos_do_combate) = 0, 'jogadora não lê o bloco do aliado');
do $$ begin
  perform adicionar_aliados(current_setting('tomo.combate')::uuid, '[{"nome":"Intruso","pv":5,"pv_max":5,"ca":10}]');
  raise exception 'FALHOU: jogadora adicionou aliado';
exception when insufficient_privilege then raise notice 'ok: jogadora não adiciona aliados';
end $$;
update participantes set pv = 99 where nome = 'Capitã Lia 2';
reset role;
select pg_temp.esperar((select pv from participantes where nome = 'Capitã Lia 2') = 20, 'jogadora não mexe na vida do aliado');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  perform atualizar_meu_participante((select id from participantes where nome = 'Capitã Lia 2'), '{"pv": 99}');
  raise exception 'FALHOU: jogadora mexeu no aliado pelo canal dela';
exception when insufficient_privilege then raise notice 'ok: o aliado sem dono não é de nenhuma jogadora';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
do $$
declare antes int;
begin
  select count(*) into antes from participantes;
  begin
    perform adicionar_aliados(current_setting('tomo.combate')::uuid, '[{"nome":"Boa","pv":5,"pv_max":5,"ca":10},{"nome":"Sem vida","ca":10}]');
    raise exception 'FALHOU: aliado sem vida entrou';
  exception when not_null_violation then raise notice 'ok: aliado sem vida não entra';
  end;
  if (select count(*) from participantes) <> antes then raise exception 'FALHOU: adicionar aliados ficou pela metade'; end if;
  raise notice 'ok: adicionar aliados é tudo ou nada';
end $$;
update participantes set pv = 14 where nome = 'Capitã Lia 1';
select pg_temp.esperar((select count(*) from historico_do_combate where tipo = 'vida' and nome = 'Capitã Lia 1' and de = 20 and para = 14) = 1, 'o histórico aguenta aliado sem dono e registra a vida');
reset role;
update participantes set pv = 0 where nome = 'Capitã Lia 2';
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
do $$ begin
  perform trazer_de_volta((select id from participantes where nome = 'Capitã Lia 2'));
  raise exception 'FALHOU: trouxe de volta um aliado criatura';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: aliado criatura não tem "trazer de volta"';
end $$;

-- Monstro morto (0023): com 0 PV no segredo, a linha pública diz "morto" (sem revelar a vida); com PV de volta, deixa de dizer
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update segredos_do_combate set pv = 3, pv_temp = 0 where participante_id = current_setting('tomo.mon')::uuid;
reset role;
select pg_temp.esperar((select not morto from participantes where id = current_setting('tomo.mon')::uuid), 'monstro com vida não está morto');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update segredos_do_combate set pv = 0 where participante_id = current_setting('tomo.mon')::uuid;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select morto from participantes where id = current_setting('tomo.mon')::uuid), 'a jogadora vê que o monstro com 0 PV está morto');
select pg_temp.esperar((select pv is null and pv_max is null from participantes where id = current_setting('tomo.mon')::uuid), 'a vida do monstro continua fora da linha pública');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update segredos_do_combate set pv = 1 where participante_id = current_setting('tomo.mon')::uuid;
reset role;
select pg_temp.esperar((select not morto from participantes where id = current_setting('tomo.mon')::uuid), 'o mestre traz o monstro de volta dando PV');
update segredos_do_combate set pv = 0, pv_temp = 4 where participante_id = current_setting('tomo.mon')::uuid;
select pg_temp.esperar((select not morto from participantes where id = current_setting('tomo.mon')::uuid), 'com PV temporário o monstro não está morto');
update segredos_do_combate set pv = 0 where participante_id = (select id from participantes where nome = 'Capitã Lia 1');
select pg_temp.esperar((select not morto from participantes where nome = 'Capitã Lia 1'), 'aliado não usa a marca de monstro morto');
do $$ begin
  update participantes set morto = true where tipo = 'jogador';
  raise exception 'FALHOU: jogador ficou com a marca de monstro morto';
exception when check_violation then raise notice 'ok: só monstro tem a marca de morto';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
update participantes set morto = true where id = current_setting('tomo.mon')::uuid;
reset role;
select pg_temp.esperar((select not morto from participantes where id = current_setting('tomo.mon')::uuid), 'a jogadora não marca o monstro como morto');

select pg_temp.como('00000000-0000-0000-0000-00000000000a');
delete from combates;
reset role;
select pg_temp.esperar((select count(*) from participantes) + (select count(*) from segredos_do_combate) + (select count(*) from ajustes_de_vida) + (select count(*) from historico_do_combate) = 0, 'encerrar o combate apaga participantes, segredos e ajustes');

-- XP (0025)
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into campanhas (nome, sistema) values ('Neon XP', 'personalizada');
do $$ begin
  update campanhas set xp_automatico = true where nome = 'Neon XP';
  raise exception 'FALHOU: XP automático ligou em campanha personalizada';
exception when check_violation then raise notice 'ok: o XP automático só liga com o sistema dnd5e';
end $$;
do $$ begin
  insert into campanhas (nome, sistema, xp_automatico) values ('Neon XP 2', 'personalizada', true);
  raise exception 'FALHOU: campanha personalizada nasceu com XP automático';
exception when check_violation then raise notice 'ok: campanha personalizada não nasce com XP automático';
end $$;
delete from campanhas where nome = 'Neon XP';
-- Antes de ligar: recado recusado.
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 100);
  raise exception 'FALHOU: recado em campanha sem XP automático';
exception when insufficient_privilege then raise notice 'ok: campanha sem XP automático recusa recado de nível';
end $$;
-- A jogadora não liga a opção; o mestre liga.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
update campanhas set xp_automatico = true where id = current_setting('tomo.campanha')::uuid;
reset role;
select pg_temp.esperar((select not xp_automatico from campanhas where id = current_setting('tomo.campanha')::uuid), 'jogadora não liga o XP automático');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update campanhas set xp_automatico = true where id = current_setting('tomo.campanha')::uuid;
select pg_temp.esperar((select xp_automatico from campanhas where id = current_setting('tomo.campanha')::uuid), 'mestre liga o XP automático');
-- Depois de ligado, ninguém desliga (nem o mestre, nem o dono do banco).
do $$ begin
  update campanhas set xp_automatico = false where id = current_setting('tomo.campanha')::uuid;
  raise exception 'FALHOU: mestre desligou o XP automático';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: nem o mestre desliga o XP automático';
end $$;
update campanhas set xp_automatico = true, nome = 'A Mina Perdida' where id = current_setting('tomo.campanha')::uuid;
select pg_temp.esperar((select xp_automatico from campanhas where id = current_setting('tomo.campanha')::uuid), 'ligar de novo e editar a campanha continua valendo');
reset role;
do $$ begin
  update campanhas set xp_automatico = false where id = current_setting('tomo.campanha')::uuid;
  raise exception 'FALHOU: o banco desligou o XP automático';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: nem direto no banco o XP automático desliga';
end $$;

-- Recados de nível: quem cria.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 100000);
  raise exception 'FALHOU: jogadora criou recado de XP para si';
exception when insufficient_privilege then raise notice 'ok: jogadora não cria recado de nível';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
insert into campanhas (nome) values ('Outra mesa');
select set_config('tomo.outra', (select id::text from campanhas where nome = 'Outra mesa'), false);
select set_config('tomo.codigo_outra', (select codigo from campanhas where nome = 'Outra mesa'), false);
update campanhas set xp_automatico = true where nome = 'Outra mesa';
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 100);
  raise exception 'FALHOU: mestre de outra campanha criou recado';
exception when insufficient_privilege then raise notice 'ok: mestre de outra campanha não cria recado';
end $$;
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp) values (current_setting('tomo.outra')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 100);
  raise exception 'FALHOU: recado para quem não é membro da campanha';
exception when insufficient_privilege then raise notice 'ok: recado só vale para membro da campanha';
end $$;

select pg_temp.como('00000000-0000-0000-0000-00000000000a');
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-c', 100);
  raise exception 'FALHOU: recado para ficha que não é a vinculada';
exception when insufficient_privilege then raise notice 'ok: recado só vale para a ficha vinculada';
end $$;
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000c', 'pj-c', 100);
  raise exception 'FALHOU: recado para alguém fora da mesa';
exception when insufficient_privilege then raise notice 'ok: recado para quem está fora da mesa é recusado';
end $$;
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp, aplicado) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 100, true);
  raise exception 'FALHOU: recado já nasceu aplicado';
exception when insufficient_privilege then raise notice 'ok: recado novo não nasce aplicado';
end $$;
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp, liberar) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 100, true);
  raise exception 'FALHOU: recado com XP e liberação juntos';
exception when check_violation then raise notice 'ok: recado é XP ou liberação, nunca os dois';
end $$;
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b');
  raise exception 'FALHOU: recado vazio';
exception when check_violation then raise notice 'ok: recado vazio é recusado';
end $$;
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberar) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', false);
  raise exception 'FALHOU: liberar falso aceito';
exception when check_violation then raise notice 'ok: liberar só vale como verdadeiro';
end $$;
do $$ declare v int; begin
  foreach v in array array[0, -5, 1000001] loop
    begin
      insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', v);
      raise exception 'FALHOU: XP % aceito', v;
    exception when check_violation then raise notice 'ok: XP % é recusado', v;
    end;
  end loop;
end $$;
insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 1000000);
insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberar) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', true);
insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 225);
select set_config('tomo.recado', (select id::text from ajustes_de_nivel where xp = 225), false);
select pg_temp.esperar((select count(*) from ajustes_de_nivel) = 3, 'mestre cria recados de XP (1.000.000 vale) e de liberação');
select pg_temp.esperar((select count(*) from ajustes_de_nivel where not aplicado) = 3, 'recados nascem pendentes');

-- Quem lê.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from ajustes_de_nivel) = 3, 'a dona lê os recados dela');
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar((select count(*) from ajustes_de_nivel) = 0, 'quem não é dono nem mestre não lê recados');
-- A dona não apaga nem edita; outros não confirmam.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
update ajustes_de_nivel set xp = 999999, aplicado = true;
delete from ajustes_de_nivel;
reset role;
select pg_temp.esperar((select count(*) from ajustes_de_nivel where not aplicado and xp is distinct from 999999) = 3, 'a dona não edita nem apaga recados direto');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update ajustes_de_nivel set xp = 999999;
delete from ajustes_de_nivel;
select confirmar_ajuste_de_nivel(current_setting('tomo.recado')::bigint);
reset role;
select pg_temp.esperar((select count(*) from ajustes_de_nivel where not aplicado and xp is distinct from 999999) = 3, 'o mestre não edita, apaga nem confirma recado da jogadora');
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select confirmar_ajuste_de_nivel(current_setting('tomo.recado')::bigint);
reset role;
select pg_temp.esperar((select count(*) from ajustes_de_nivel where not aplicado) = 3, 'só a dona confirma o recado (outra conta não consegue)');

-- A dona confirma, duas vezes sem erro.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select confirmar_ajuste_de_nivel(current_setting('tomo.recado')::bigint);
select confirmar_ajuste_de_nivel(current_setting('tomo.recado')::bigint);
select pg_temp.esperar((select aplicado from ajustes_de_nivel where id = current_setting('tomo.recado')::bigint), 'a dona confirma o recado');
select pg_temp.esperar((select count(*) from ajustes_de_nivel where not aplicado) = 2, 'confirmar duas vezes não dá erro nem mexe nos outros');
reset role;

-- Conta pendente não confirma.
delete from privado.aprovados where usuario = '00000000-0000-0000-0000-00000000000b';
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select confirmar_ajuste_de_nivel((select min(id) from ajustes_de_nivel));
reset role;
select pg_temp.esperar((select count(*) from ajustes_de_nivel where not aplicado) = 2, 'conta pendente não confirma recado');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from ajustes_de_nivel) = 0, 'conta pendente não lê recados');
reset role;
insert into privado.aprovados (usuario) values ('00000000-0000-0000-0000-00000000000b') on conflict do nothing;

-- Quem saiu da campanha não confirma.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select entrar_na_campanha(current_setting('tomo.codigo_outra'));
update membros set personagem_id = 'pj-b' where campanha_id = current_setting('tomo.outra')::uuid;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp) values (current_setting('tomo.outra')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 300);
select set_config('tomo.recado_outra', (select id::text from ajustes_de_nivel), false);
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
delete from membros where campanha_id = current_setting('tomo.outra')::uuid;
select confirmar_ajuste_de_nivel(current_setting('tomo.recado_outra')::bigint);
reset role;
select pg_temp.esperar((select not aplicado from ajustes_de_nivel where id = current_setting('tomo.recado_outra')::bigint), 'quem saiu da campanha não confirma o recado');
delete from campanhas where nome = 'Outra mesa';
select pg_temp.esperar((select count(*) from ajustes_de_nivel where campanha_id = current_setting('tomo.outra')::uuid) = 0, 'apagar a campanha apaga os recados');

-- Tempo real e contas aprovadas.
select pg_temp.esperar(
  (select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'ajustes_de_nivel') = 1
  or not exists (select 1 from pg_publication where pubname = 'supabase_realtime'),
  'recados de nível entram na publicação em tempo real');
select pg_temp.esperar((select count(*) from pg_policies where tablename = 'ajustes_de_nivel' and policyname = 'só contas aprovadas' and permissive = 'RESTRICTIVE') = 1, 'recados de nível só para contas aprovadas');

-- A mesa mostra XP e liberação lidos da ficha.
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select xp is null and not subida_liberada from mesa_da_campanha(current_setting('tomo.campanha')::uuid)), 'ficha sem XP: mesa devolve XP nulo e sem liberação');
reset role;
update personagens set dados = dados || '{"xp":1240,"subidaLiberada":true}' where id = 'pj-b';
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select xp = 1240 and subida_liberada from mesa_da_campanha(current_setting('tomo.campanha')::uuid)), 'mesa devolve o XP e a liberação da ficha');
update personagens set dados = '{}' where id = 'pj-b';
reset role;
select pg_temp.esperar((select dados ->> 'xp' from personagens where id = 'pj-b') = '1240', 'mestre continua sem alterar a ficha');
update personagens set dados = dados || '{"xp":"muito","subidaLiberada":"sim"}' where id = 'pj-b';
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select xp is null and not subida_liberada from mesa_da_campanha(current_setting('tomo.campanha')::uuid)), 'XP que não é número não quebra a mesa');
reset role;
update personagens set dados = dados - 'xp' - 'subidaLiberada' where id = 'pj-b';

-- A mesa mostra o retrato da ficha (0039): só foto guardada como data URL.
select pg_temp.esperar((select retrato is null from mesa_da_campanha(current_setting('tomo.campanha')::uuid)), 'ficha sem retrato: mesa devolve nulo');
reset role;
update personagens set dados = dados || '{"retrato":"data:image/jpeg;base64,AAAA"}' where id = 'pj-b';
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select retrato = 'data:image/jpeg;base64,AAAA' from mesa_da_campanha(current_setting('tomo.campanha')::uuid)), 'mesa devolve o retrato da ficha');
reset role;
update personagens set dados = dados || '{"retrato":"https://exemplo.com/rastreio.png"}' where id = 'pj-b';
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select retrato is null from mesa_da_campanha(current_setting('tomo.campanha')::uuid)), 'retrato que é endereço de fora não vai para a mesa');
reset role;
update personagens set dados = dados - 'retrato' where id = 'pj-b';

-- Opções da campanha e liberações do mestre (0026)
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select opcoes = '{}'::jsonb from campanhas where id = current_setting('tomo.campanha')::uuid), 'campanha começa sem opções');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
update campanhas set opcoes = '{"troca-de-truques":true}' where id = current_setting('tomo.campanha')::uuid;
reset role;
select pg_temp.esperar((select opcoes = '{}'::jsonb from campanhas where id = current_setting('tomo.campanha')::uuid), 'jogadora não muda as opções');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update campanhas set opcoes = '{"troca-de-truques":true}' where id = current_setting('tomo.campanha')::uuid;
select pg_temp.esperar((select opcoes ->> 'troca-de-truques' = 'true' from campanhas where id = current_setting('tomo.campanha')::uuid), 'mestre liga uma opção');
update campanhas set opcoes = '{"troca-de-truques":false}' where id = current_setting('tomo.campanha')::uuid;
select pg_temp.esperar((select opcoes ->> 'troca-de-truques' = 'false' from campanhas where id = current_setting('tomo.campanha')::uuid), 'mestre desliga a opção');
do $$ declare v text; begin
  foreach v in array array['[]', '"x"', '1', 'null'] loop
    begin
      update campanhas set opcoes = v::jsonb where id = current_setting('tomo.campanha')::uuid;
      raise exception 'FALHOU: opções % aceitas', v;
    exception when check_violation then raise notice 'ok: opções % são recusadas (só objeto)', v;
    end;
  end loop;
end $$;

-- Liberação vale em qualquer campanha: aqui uma sem XP automático e uma personalizada.
insert into campanhas (nome) values ('Sem XP');
select set_config('tomo.semxp', (select id::text from campanhas where nome = 'Sem XP'), false);
select set_config('tomo.codigo_semxp', (select codigo from campanhas where nome = 'Sem XP'), false);
insert into campanhas (nome, sistema) values ('Neon livre', 'personalizada');
select set_config('tomo.livre', (select id::text from campanhas where nome = 'Neon livre'), false);
select set_config('tomo.codigo_livre', (select codigo from campanhas where nome = 'Neon livre'), false);
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select entrar_na_campanha(current_setting('tomo.codigo_semxp'));
update membros set personagem_id = 'pj-b' where campanha_id = current_setting('tomo.semxp')::uuid;
select entrar_na_campanha(current_setting('tomo.codigo_livre'));
update membros set personagem_id = 'livre-b' where campanha_id = current_setting('tomo.livre')::uuid;

select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberacao) values (current_setting('tomo.semxp')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 'editar-magias');
insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberacao) values (current_setting('tomo.semxp')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 'editar-magias');
insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberacao) values (current_setting('tomo.semxp')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', repeat('a', 40));
select pg_temp.esperar((select count(*) from ajustes_de_nivel where campanha_id = current_setting('tomo.semxp')::uuid) = 3, 'mestre libera sem XP automático, quantas vezes quiser');
insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberacao) values (current_setting('tomo.livre')::uuid, '00000000-0000-0000-0000-00000000000b', 'livre-b', 'qualquer-coisa');
select pg_temp.esperar((select count(*) from ajustes_de_nivel where campanha_id = current_setting('tomo.livre')::uuid) = 1, 'campanha personalizada também aceita liberação');
insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberacao) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 'copiar-magia');
select pg_temp.esperar((select count(*) from ajustes_de_nivel where campanha_id = current_setting('tomo.campanha')::uuid and liberacao = 'copiar-magia') = 1, 'campanha com XP automático também aceita liberação');
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp) values (current_setting('tomo.semxp')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 100);
  raise exception 'FALHOU: XP em campanha sem XP automático';
exception when insufficient_privilege then raise notice 'ok: XP continua exigindo XP automático';
end $$;
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberar) values (current_setting('tomo.livre')::uuid, '00000000-0000-0000-0000-00000000000b', 'livre-b', true);
  raise exception 'FALHOU: liberar subida em campanha personalizada';
exception when insufficient_privilege then raise notice 'ok: liberar subida continua exigindo XP automático';
end $$;
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberacao) values (current_setting('tomo.semxp')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-c', 'editar-magias');
  raise exception 'FALHOU: liberação para ficha não vinculada';
exception when insufficient_privilege then raise notice 'ok: liberação só vale para a ficha vinculada';
end $$;
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberacao, aplicado) values (current_setting('tomo.semxp')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 'editar-magias', true);
  raise exception 'FALHOU: liberação nasceu aplicada';
exception when insufficient_privilege then raise notice 'ok: liberação não nasce aplicada';
end $$;
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, xp, liberacao) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 100, 'editar-magias');
  raise exception 'FALHOU: XP e liberação no mesmo recado';
exception when check_violation then raise notice 'ok: recado não é XP e liberação ao mesmo tempo';
end $$;
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberar, liberacao) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', true, 'editar-magias');
  raise exception 'FALHOU: subida e liberação no mesmo recado';
exception when check_violation then raise notice 'ok: recado não é subida e liberação ao mesmo tempo';
end $$;
do $$ declare v text; begin
  foreach v in array array['', 'Editar', 'com espaco', 'com_sublinhado', repeat('a', 41)] loop
    begin
      insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberacao) values (current_setting('tomo.semxp')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', v);
      raise exception 'FALHOU: chave "%" aceita', v;
    exception when check_violation then raise notice 'ok: chave "%" é recusada', v;
    end;
  end loop;
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberacao) values (current_setting('tomo.semxp')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 'editar-magias');
  raise exception 'FALHOU: jogadora liberou para si';
exception when insufficient_privilege then raise notice 'ok: jogadora não libera para si';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  insert into ajustes_de_nivel (campanha_id, usuario, personagem_id, liberacao) values (current_setting('tomo.semxp')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', 'editar-magias');
  raise exception 'FALHOU: intruso liberou';
exception when insufficient_privilege then raise notice 'ok: quem não é o mestre não libera';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
-- A confirmação dos recados de XP não consome liberação (uma aba com a versão antiga do app a chamaria sem entregar nada).
select confirmar_ajuste_de_nivel((select id from ajustes_de_nivel where campanha_id = current_setting('tomo.livre')::uuid));
select pg_temp.esperar((select not aplicado from ajustes_de_nivel where campanha_id = current_setting('tomo.livre')::uuid), 'a confirmação de XP não consome liberação');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select confirmar_liberacao_do_mestre((select id from ajustes_de_nivel where campanha_id = current_setting('tomo.livre')::uuid));
reset role;
select pg_temp.esperar((select not aplicado from ajustes_de_nivel where campanha_id = current_setting('tomo.livre')::uuid), 'o mestre não confirma a liberação da jogadora');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select confirmar_liberacao_do_mestre((select id from ajustes_de_nivel where campanha_id = current_setting('tomo.livre')::uuid));
select confirmar_liberacao_do_mestre((select id from ajustes_de_nivel where campanha_id = current_setting('tomo.livre')::uuid));
select pg_temp.esperar((select aplicado from ajustes_de_nivel where campanha_id = current_setting('tomo.livre')::uuid), 'a dona confirma a liberação, duas vezes sem erro');
reset role;
delete from campanhas where nome in ('Sem XP', 'Neon livre');

-- Rolagens
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
insert into rolagens (campanha_id, quem, rotulo, expressao, total) values (current_setting('tomo.campanha')::uuid, 'Lia', 'Furtividade', '1d20+7', 19);
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar((select count(*) from rolagens) = 0, 'intruso não vê rolagens');
do $$ begin
  insert into rolagens (campanha_id, quem, expressao, total) values (current_setting('tomo.campanha')::uuid, 'Zed', '1d20', 20);
  raise exception 'FALHOU: intruso rolou';
exception when insufficient_privilege then raise notice 'ok: intruso não rola na mesa';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) from rolagens) = 1, 'mestre vê a rolagem da jogadora');
do $$ begin
  insert into rolagens (campanha_id, autor, quem, expressao, total) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b', 'Lia', '1d20', 1);
  raise exception 'FALHOU: rolou em nome de outra pessoa';
exception when insufficient_privilege then raise notice 'ok: não rola em nome de outra pessoa';
end $$;

-- Trocar código e sair
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  perform trocar_codigo(current_setting('tomo.campanha')::uuid);
  raise exception 'FALHOU: jogadora trocou o código';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: só o mestre troca o código';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar(trocar_codigo(current_setting('tomo.campanha')::uuid) <> current_setting('tomo.codigo'), 'mestre troca o código');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
delete from membros;
select pg_temp.esperar((select count(*) from campanhas) = 0, 'quem sai deixa de ver a campanha');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) from personagens) = 0, 'mestre deixa de ver a ficha de quem saiu');
delete from campanhas;
reset role;
select pg_temp.esperar((select count(*) from rolagens) + (select count(*) from notas_mestre) = 0, 'apagar a campanha apaga rolagens e notas');

-- Aprovação de contas (0005)
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000d', 'nova@x', '{"nome": "Duda"}'),
  ('00000000-0000-0000-0000-00000000000e', 'bot@x', '{}');
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
select pg_temp.esperar((select not aprovado from minha_conta()), 'conta nova começa aguardando aprovação');
do $$ begin
  insert into personagens (id, dados, atualizado_em) values ('pj-d', '{}', now());
  raise exception 'FALHOU: conta pendente gravou ficha';
exception when insufficient_privilege then raise notice 'ok: conta pendente não grava fichas';
end $$;
do $$ begin
  perform entrar_na_campanha('ABCDEF');
  raise exception 'FALHOU: conta pendente entrou em campanha';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: conta pendente não entra em campanha';
end $$;
do $$ begin
  perform * from listar_contas();
  raise exception 'FALHOU: conta comum listou contas';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: só o dono lista as contas';
end $$;
do $$ begin
  perform aprovar_conta('00000000-0000-0000-0000-00000000000d');
  raise exception 'FALHOU: conta comum aprovou';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: só o dono aprova';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select admin and pendentes = 2 from minha_conta()), 'o dono vira administrador sozinho e vê 2 pedidos');
select pg_temp.esperar((select nome from listar_contas() where email = 'nova@x') = 'Duda', 'a lista mostra o nome informado no pedido');
select aprovar_conta('00000000-0000-0000-0000-00000000000d');
select recusar_conta('00000000-0000-0000-0000-00000000000e');
reset role;
select pg_temp.esperar((select count(*) from auth.users where email = 'bot@x') = 0, 'recusar um pedido apaga a conta');
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
insert into personagens (id, dados, atualizado_em) values ('pj-d', '{}', now());
select pg_temp.esperar((select count(*) from personagens where id = 'pj-d') = 1, 'depois de aprovada, a conta grava fichas');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select recusar_conta('00000000-0000-0000-0000-00000000000d');
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
select pg_temp.esperar((select count(*) from personagens) = 0, 'tirar o acesso esconde as fichas de novo (sem apagar)');

-- Dados dos livros (0027): só contas aprovadas leem; ninguém grava pelo app.
reset role;
insert into livros_dados (livro, versao, dados) values ('xge', 1, '{"subclasses":[]}');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from livros_dados) = 1, 'conta aprovada lê os dados dos livros');
do $$ begin
  insert into livros_dados (livro, versao, dados) values ('tce', 1, '{}');
  raise exception 'FALHOU: conta comum gravou dados de livro';
exception when insufficient_privilege then raise notice 'ok: conta aprovada não grava dados de livro';
end $$;
do $$ begin
  update livros_dados set dados = '{}';
  raise exception 'FALHOU: conta comum alterou dados de livro';
exception when insufficient_privilege then raise notice 'ok: conta aprovada não altera dados de livro';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000d');
select pg_temp.esperar((select count(*) from livros_dados) = 0, 'conta pendente não lê os dados dos livros');
reset role;
set role anon;
do $$ begin
  perform count(*) from livros_dados;
  raise exception 'FALHOU: visitante leu dados de livro';
exception when insufficient_privilege then raise notice 'ok: visitante sem conta não lê dados de livro';
end $$;
reset role;

-- Anotações da campanha em pastas (0028): cada pessoa da mesa cria as suas; a pasta é só de quem criou
-- ou fica compartilhada (a mesa lê, só o autor edita).
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
with n as (insert into campanhas (nome) values ('Anotações') returning id) select set_config('tomo.campanha', id::text, false) from n;
reset role;
insert into membros (campanha_id, usuario) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000b');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
with n as (insert into pastas_anotacoes (campanha_id, nome) values (current_setting('tomo.campanha')::uuid, 'Meu diário') returning id)
  select set_config('tomo.pasta_b', id::text, false) from n;
insert into anotacoes (campanha_id, pasta_id, titulo, texto) values (current_setting('tomo.campanha')::uuid, current_setting('tomo.pasta_b')::uuid, 'Dia 1', 'Segredo da jogadora');
select pg_temp.esperar((select count(*) from anotacoes) = 1, 'jogadora cria pasta e nota na campanha');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) from pastas_anotacoes) = 0 and (select count(*) from anotacoes) = 0, 'mestre não lê a pasta privada da jogadora');
with n as (insert into pastas_anotacoes (campanha_id, nome, compartilhada) values (current_setting('tomo.campanha')::uuid, 'Lugares', true) returning id)
  select set_config('tomo.pasta_a', id::text, false) from n;
insert into anotacoes (campanha_id, pasta_id, titulo, texto) values (current_setting('tomo.campanha')::uuid, current_setting('tomo.pasta_a')::uuid, 'Vila', 'Todos podem ler');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from anotacoes where titulo = 'Vila') = 1, 'jogadora lê a pasta compartilhada do mestre');
do $$ begin
  update anotacoes set texto = 'trocado' where titulo = 'Vila';
  if found then raise exception 'FALHOU: jogadora alterou nota do mestre'; end if;
  raise notice 'ok: jogadora não altera nota alheia';
end $$;
do $$ begin
  insert into anotacoes (campanha_id, pasta_id, titulo) values (current_setting('tomo.campanha')::uuid, current_setting('tomo.pasta_a')::uuid, 'Intrusa');
  raise exception 'FALHOU: jogadora escreveu na pasta do mestre';
exception when insufficient_privilege or foreign_key_violation or check_violation then raise notice 'ok: ninguém escreve na pasta alheia';
end $$;
do $$ begin
  update pastas_anotacoes set compartilhada = true where nome = 'Lugares';
  if found then raise exception 'FALHOU: jogadora mexeu na pasta do mestre'; end if;
  raise notice 'ok: jogadora não altera pasta alheia';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar((select count(*) from anotacoes) = 0 and (select count(*) from pastas_anotacoes) = 0, 'quem não está na mesa não lê anotações');
do $$ begin
  insert into pastas_anotacoes (campanha_id, nome) values (current_setting('tomo.campanha')::uuid, 'Invasora');
  raise exception 'FALHOU: intruso criou pasta';
exception when insufficient_privilege then raise notice 'ok: intruso não cria pasta na campanha';
end $$;
-- A jogadora compartilha a pasta dela: o mestre passa a ler; descompartilhar esconde de novo.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
update pastas_anotacoes set compartilhada = true where nome = 'Meu diário';
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) from anotacoes where titulo = 'Dia 1') = 1, 'pasta compartilhada pela jogadora aparece para o mestre');
-- O mestre modera: apaga nota compartilhada alheia, mas não edita.
delete from anotacoes where titulo = 'Dia 1';
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from anotacoes where titulo = 'Dia 1') = 0, 'mestre apaga nota compartilhada de outra pessoa');
do $$ begin
  insert into anotacoes (campanha_id, pasta_id, titulo, texto) values (current_setting('tomo.campanha')::uuid, current_setting('tomo.pasta_b')::uuid, 'x', repeat('a', 20001));
  raise exception 'FALHOU: nota gigante aceita';
exception when check_violation then raise notice 'ok: nota com mais de 20 mil caracteres é recusada';
end $$;
-- Apagar a pasta leva as notas.
insert into anotacoes (campanha_id, pasta_id, titulo) values (current_setting('tomo.campanha')::uuid, current_setting('tomo.pasta_b')::uuid, 'Dia 2');
delete from pastas_anotacoes where nome = 'Meu diário';
select pg_temp.esperar((select count(*) from anotacoes where titulo = 'Dia 2') = 0, 'apagar a pasta apaga as notas dela');
reset role;

-- Anotações soltas (0029): sem pasta, só do autor; compartilhada, a mesa lê.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
insert into anotacoes (campanha_id, titulo, texto) values (current_setting('tomo.campanha')::uuid, 'Solta privada', 'x');
insert into anotacoes (campanha_id, titulo, texto, compartilhada) values (current_setting('tomo.campanha')::uuid, 'Solta aberta', 'y', true);
select pg_temp.esperar((select count(*) from anotacoes where pasta_id is null) = 2, 'jogadora tem anotações soltas');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) from anotacoes where pasta_id is null) = 1 and (select titulo from anotacoes where pasta_id is null) = 'Solta aberta', 'mestre só lê a anotação solta compartilhada');
delete from anotacoes where titulo = 'Solta aberta';
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from anotacoes where pasta_id is null) = 1, 'mestre apaga solta compartilhada, mas não a privada');
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar((select count(*) from anotacoes) = 0, 'quem não está na mesa não lê soltas');
reset role;

-- Anotações pessoais (0030): sem campanha, só do autor; ligar a uma campanha a leva para as regras de lá.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
with n as (insert into pastas_anotacoes (nome) values ('Pessoal') returning id) select set_config('tomo.pasta_pessoal', id::text, false) from n;
insert into anotacoes (pasta_id, titulo, texto) values (current_setting('tomo.pasta_pessoal')::uuid, 'Diário', 'meu');
insert into anotacoes (titulo, texto) values ('Solta pessoal', 'x');
select pg_temp.esperar((select count(*) from anotacoes where campanha_id is null) = 2, 'jogadora tem anotações pessoais');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) from anotacoes where campanha_id is null) = 0 and (select count(*) from pastas_anotacoes where campanha_id is null) = 0, 'ninguém lê as anotações pessoais de outra pessoa');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  insert into anotacoes (campanha_id, pasta_id, titulo) values (current_setting('tomo.campanha')::uuid, current_setting('tomo.pasta_pessoal')::uuid, 'Misturada');
  raise exception 'FALHOU: anotação de campanha entrou em pasta pessoal';
exception when check_violation then raise notice 'ok: anotação e pasta precisam ser da mesma campanha';
end $$;
-- Ligar a nota solta à campanha: sai das pessoais, entra nas da campanha (privada até compartilhar).
update anotacoes set campanha_id = current_setting('tomo.campanha')::uuid where titulo = 'Solta pessoal';
select pg_temp.esperar((select count(*) from anotacoes where campanha_id is null) = 1, 'ligar à campanha tira a nota das pessoais');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) from anotacoes where titulo = 'Solta pessoal') = 0, 'nota ligada à campanha continua privada até compartilhar');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
update anotacoes set compartilhada = true where titulo = 'Solta pessoal';
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) from anotacoes where titulo = 'Solta pessoal') = 1, 'compartilhada, o mestre lê a nota ligada');
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  insert into anotacoes (campanha_id, titulo) values (current_setting('tomo.campanha')::uuid, 'Invasora');
  raise exception 'FALHOU: intruso ligou nota à campanha alheia';
exception when insufficient_privilege then raise notice 'ok: não dá para ligar nota a campanha de que não se faz parte';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
delete from pastas_anotacoes where id = current_setting('tomo.pasta_pessoal')::uuid;
select pg_temp.esperar((select count(*) from anotacoes where titulo = 'Diário') = 0, 'apagar a pasta pessoal apaga as notas dela');
reset role;

-- Etiquetas (0031): só as quatro conhecidas.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
insert into anotacoes (titulo, etiqueta) values ('Taverneiro', 'npc');
select pg_temp.esperar((select etiqueta from anotacoes where titulo = 'Taverneiro') = 'npc', 'nota guarda a etiqueta');
do $$ begin
  update anotacoes set etiqueta = 'segredo' where titulo = 'Taverneiro';
  raise exception 'FALHOU: etiqueta inventada aceita';
exception when check_violation then raise notice 'ok: etiqueta fora da lista é recusada';
end $$;
update anotacoes set etiqueta = null where titulo = 'Taverneiro';
select pg_temp.esperar((select etiqueta from anotacoes where titulo = 'Taverneiro') is null, 'dá para tirar a etiqueta');
reset role;

-- Ordem (0033): começa em zero e o autor muda.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select ordem from anotacoes where titulo = 'Taverneiro') = 0, 'a ordem começa em zero');
update anotacoes set ordem = 3 where titulo = 'Taverneiro';
select pg_temp.esperar((select ordem from anotacoes where titulo = 'Taverneiro') = 3, 'o autor muda a ordem da anotação');
update anotacoes set ordem = 0 where titulo = 'Taverneiro';
reset role;

-- Mostrar data (0034): começa ligado e o autor desliga só aquela anotação.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select mostrar_data from anotacoes where titulo = 'Taverneiro') is true, 'a data começa ligada');
update anotacoes set mostrar_data = false where titulo = 'Taverneiro';
select pg_temp.esperar((select mostrar_data from anotacoes where titulo = 'Taverneiro') is false, 'o autor desliga a data da anotação');
update anotacoes set mostrar_data = true where titulo = 'Taverneiro';
reset role;

-- Imagens das anotações (0032): quem lê a nota lê a imagem; só o autor acrescenta e apaga.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select set_config('tomo.nota_img', (insert_id::text), false) from (select id as insert_id from anotacoes where titulo = 'Taverneiro') x;
insert into anotacoes_imagens (anotacao_id, imagem, legenda) values (current_setting('tomo.nota_img')::uuid, 'data:image/png;base64,AAAA', 'Mapa');
select pg_temp.esperar((select count(*) from anotacoes_imagens) = 1, 'autor guarda a imagem da própria nota');
do $$ begin
  insert into anotacoes_imagens (anotacao_id, imagem) values (current_setting('tomo.nota_img')::uuid, 'http://sitemau/x.png');
  raise exception 'FALHOU: imagem que não é data URL aceita';
exception when check_violation then raise notice 'ok: só data URL de imagem é aceita';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) from anotacoes_imagens) = 0, 'quem não lê a nota não lê a imagem');
do $$ begin
  insert into anotacoes_imagens (anotacao_id, imagem) values (current_setting('tomo.nota_img')::uuid, 'data:image/png;base64,AAAA');
  raise exception 'FALHOU: outra pessoa acrescentou imagem à nota alheia';
exception when insufficient_privilege then raise notice 'ok: só o autor acrescenta imagem';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
do $$ begin
  for i in 1..12 loop
    insert into anotacoes_imagens (anotacao_id, imagem) values (current_setting('tomo.nota_img')::uuid, 'data:image/png;base64,AAAA');
  end loop;
  raise exception 'FALHOU: passou de 12 imagens';
exception when check_violation then raise notice 'ok: no máximo 12 imagens por anotação';
end $$;
delete from anotacoes where titulo = 'Taverneiro';
select pg_temp.esperar((select count(*) from anotacoes_imagens) = 0, 'apagar a nota apaga as imagens');
reset role;

-- Marcar testes contra a morte pela mesa (0035)
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
with n as (insert into combates (campanha_id) values (current_setting('tomo.campanha')::uuid) returning id) select set_config('tomo.combate', id::text, false) from n;
insert into participantes (combate_id, tipo, personagem_id, usuario, nome, pv, pv_max, pv_temp, iniciativa, morte_sucessos, morte_falhas)
  values (current_setting('tomo.combate')::uuid, 'jogador', 'pj-b', '00000000-0000-0000-0000-00000000000b', 'Lia', 0, 12, 0, 18, 0, 0);
insert into participantes (combate_id, tipo, nome, resumo, pv, pv_max, pv_temp, morte_sucessos, morte_falhas)
  values (current_setting('tomo.combate')::uuid, 'jogador', 'Aliada', 'Aliado', 0, 10, 0, 0, 0);
select adicionar_monstros(current_setting('tomo.combate')::uuid, '[{"nome":"Orc","resumo":"Monstro","desempate":1,"pv":5,"pv_max":5,"ca":12,"monstro":{}}]');
reset role;
select set_config('tomo.pj', (select id::text from participantes where nome = 'Lia'), false);
select set_config('tomo.aliada', (select id::text from participantes where nome = 'Aliada'), false);
select set_config('tomo.mon', (select id::text from participantes where nome = 'Orc'), false);
insert into membros (campanha_id, usuario, apelido) values (current_setting('tomo.campanha')::uuid, '00000000-0000-0000-0000-00000000000c', 'Zed') on conflict do nothing;
insert into privado.aprovados (usuario) values ('00000000-0000-0000-0000-00000000000c') on conflict do nothing;
-- Outra pessoa da mesa marca na ficha de uma jogadora: a linha muda e fica um ajuste para a dona.
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select marcar_morte(current_setting('tomo.pj')::uuid, 1, 2);
reset role;
select pg_temp.esperar((select morte_sucessos || '/' || morte_falhas from participantes where id = current_setting('tomo.pj')::uuid) = '1/2', 'a mesa marca os testes na linha da jogadora');
select pg_temp.esperar((select count(*) from ajustes_de_vida where participante_id = current_setting('tomo.pj')::uuid and morte_sucessos = 1 and morte_falhas = 2 and not aplicado) = 1, 'fica um ajuste de morte para a dona aplicar na ficha');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select (pegar_ajuste_completo(id) ->> 'morte_falhas')::int from ajustes_de_vida where morte_falhas is not null and not aplicado) = 2, 'a dona pega o ajuste de morte');
-- Aliado: sem ajuste, e três sucessos o levantam.
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select marcar_morte(current_setting('tomo.aliada')::uuid, 0, 2);
reset role;
select pg_temp.esperar((select morte_falhas from participantes where id = current_setting('tomo.aliada')::uuid) = 2, 'a mesa marca os testes do aliado');
select pg_temp.esperar((select count(*) from ajustes_de_vida where participante_id = current_setting('tomo.aliada')::uuid) = 0, 'aliado não gera ajuste');
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select marcar_morte(current_setting('tomo.aliada')::uuid, 3, 2);
reset role;
select pg_temp.esperar((select pv || '/' || morte_sucessos || '/' || morte_falhas from participantes where id = current_setting('tomo.aliada')::uuid) = '1/0/0', 'três sucessos levantam o aliado com 1 PV');
-- Quem está vivo, morto ou fora da mesa não marca; monstro não faz testes.
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform marcar_morte(current_setting('tomo.aliada')::uuid, 0, 1);
  raise exception 'FALHOU: marcou em quem está de pé';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: quem tem PV não faz testes contra a morte';
end $$;
do $$ begin
  perform marcar_morte(current_setting('tomo.mon')::uuid, 0, 1);
  raise exception 'FALHOU: marcou em monstro';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: monstro não faz testes contra a morte';
end $$;
reset role;
update participantes set pv = 0, morte_falhas = 3 where id = current_setting('tomo.aliada')::uuid;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform marcar_morte(current_setting('tomo.aliada')::uuid, 0, 0);
  raise exception 'FALHOU: marcou em quem já morreu';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: quem já morreu volta só pelo "Trazer de volta"';
end $$;
reset role;
delete from membros where usuario = '00000000-0000-0000-0000-00000000000c' and campanha_id = current_setting('tomo.campanha')::uuid;
update participantes set pv = 0, morte_falhas = 0 where id = current_setting('tomo.aliada')::uuid;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform marcar_morte(current_setting('tomo.aliada')::uuid, 0, 1);
  raise exception 'FALHOU: quem não está na mesa marcou';
exception when insufficient_privilege then raise notice 'ok: quem não está na mesa não marca';
end $$;
reset role;

-- Tesouro e butim (0036)
-- Mesas do teste: D&D 5e do mestre (a jogadora entra com pj-b), personalizada (livre-b) e uma de outro mestre.
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into campanhas (nome) values ('Tesouro');
insert into campanhas (nome, sistema) values ('Tesouro livre', 'personalizada');
select set_config('tomo.tesouro', (select id::text from campanhas where nome = 'Tesouro'), false);
select set_config('tomo.codigo_tesouro', (select codigo from campanhas where nome = 'Tesouro'), false);
select set_config('tomo.livre', (select id::text from campanhas where nome = 'Tesouro livre'), false);
select set_config('tomo.codigo_livre', (select codigo from campanhas where nome = 'Tesouro livre'), false);
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
insert into campanhas (nome) values ('Tesouro de outro');
select set_config('tomo.outra', (select id::text from campanhas where nome = 'Tesouro de outro'), false);
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select entrar_na_campanha(current_setting('tomo.codigo_tesouro'));
update membros set personagem_id = 'pj-b' where campanha_id = current_setting('tomo.tesouro')::uuid;
select entrar_na_campanha(current_setting('tomo.codigo_livre'));
update membros set personagem_id = 'livre-b' where campanha_id = current_setting('tomo.livre')::uuid;
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into butim_da_campanha (campanha_id, dados) values (current_setting('tomo.tesouro')::uuid, '{"itens":[{"uid":"a","nome":"Espada longa +1","quantidade":1}]}');
update butim_da_campanha set dados = '{"itens":[]}' where campanha_id = current_setting('tomo.tesouro')::uuid;
select pg_temp.esperar((select count(*) from butim_da_campanha) = 1, 'o mestre guarda e edita o butim');
do $$ begin
  update butim_da_campanha set dados = '[]';
  raise exception 'FALHOU: butim que não é objeto';
exception when check_violation then raise notice 'ok: o butim é um objeto';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from butim_da_campanha) = 0, 'a jogadora não lê o butim');
update butim_da_campanha set dados = '{"itens":["x"]}';
delete from butim_da_campanha;
do $$ begin
  insert into butim_da_campanha (campanha_id, dados) values (current_setting('tomo.tesouro')::uuid, '{}');
  raise exception 'FALHOU: jogadora criou butim';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: a jogadora não cria butim';
end $$;
reset role;
select pg_temp.esperar((select count(*) from butim_da_campanha where dados = '{"itens":[]}') = 1, 'a jogadora não edita nem apaga o butim');

-- Entregas.
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into entregas_de_tesouro (campanha_id, usuario, personagem_id, moedas, itens)
  values (current_setting('tomo.tesouro')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', '{"pc":0,"pp":287,"pe":0,"po":105,"pl":7}', '[{"nome":"Poção de cura","quantidade":2}]');
select set_config('tomo.entrega', (select id::text from entregas_de_tesouro limit 1), false);
select pg_temp.esperar((select count(*) from entregas_de_tesouro where not aplicado) = 1, 'o mestre deixa uma entrega, que nasce pendente');
do $$ declare m text; begin
  foreach m in array array['{"po":1}', '{"pc":0,"pp":0,"pe":0,"po":-1,"pl":0}', '{"pc":0,"pp":0,"pe":0,"po":1.5,"pl":0}', '{"pc":0,"pp":0,"pe":0,"po":"9","pl":0}', '{"pc":0,"pp":0,"pe":0,"po":100000001,"pl":0}', '[]'] loop
    begin
      insert into entregas_de_tesouro (campanha_id, usuario, personagem_id, moedas) values (current_setting('tomo.tesouro')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', m::jsonb);
      raise exception 'FALHOU: moedas % aceitas', m;
    exception when check_violation then raise notice 'ok: moedas % recusadas', m;
    end;
  end loop;
end $$;
do $$ begin
  insert into entregas_de_tesouro (campanha_id, usuario, personagem_id, moedas, itens) values (current_setting('tomo.tesouro')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', '{"pc":0,"pp":0,"pe":0,"po":1,"pl":0}', '{}');
  raise exception 'FALHOU: itens que não são lista';
exception when check_violation then raise notice 'ok: itens precisam ser uma lista';
end $$;
do $$ begin
  insert into entregas_de_tesouro (campanha_id, usuario, personagem_id, moedas, itens) values (current_setting('tomo.tesouro')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', '{"pc":0,"pp":0,"pe":0,"po":1,"pl":0}', (select jsonb_agg('{"nome":"x"}'::jsonb) from generate_series(1, 51)));
  raise exception 'FALHOU: mais de 50 itens numa entrega';
exception when check_violation then raise notice 'ok: no máximo 50 itens por entrega';
end $$;
do $$ begin
  insert into entregas_de_tesouro (campanha_id, usuario, personagem_id, moedas) values (current_setting('tomo.tesouro')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-x', '{"pc":0,"pp":0,"pe":0,"po":1,"pl":0}');
  raise exception 'FALHOU: entrega para ficha não vinculada';
exception when insufficient_privilege then raise notice 'ok: só entrega para a ficha vinculada do membro';
end $$;
do $$ begin
  insert into entregas_de_tesouro (campanha_id, usuario, personagem_id, moedas) values (current_setting('tomo.outra')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', '{"pc":0,"pp":0,"pe":0,"po":1,"pl":0}');
  raise exception 'FALHOU: entrega em campanha de outro mestre';
exception when insufficient_privilege then raise notice 'ok: só o mestre da campanha entrega';
end $$;
do $$ begin
  insert into entregas_de_tesouro (campanha_id, usuario, personagem_id, moedas) values (current_setting('tomo.livre')::uuid, '00000000-0000-0000-0000-00000000000b', 'livre-b', '{"pc":0,"pp":0,"pe":0,"po":1,"pl":0}');
  raise exception 'FALHOU: entrega em campanha personalizada';
exception when insufficient_privilege then raise notice 'ok: tesouro só em campanha de D&D 5e';
end $$;
do $$ begin
  insert into entregas_de_tesouro (campanha_id, usuario, personagem_id, moedas, aplicado) values (current_setting('tomo.tesouro')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', '{"pc":0,"pp":0,"pe":0,"po":1,"pl":0}', true);
  raise exception 'FALHOU: entrega já nascida aplicada';
exception when insufficient_privilege then raise notice 'ok: a entrega nasce pendente';
end $$;

-- Quem lê, quem confirma.
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from entregas_de_tesouro) = 1, 'a dona lê a entrega dela');
do $$ begin
  insert into entregas_de_tesouro (campanha_id, usuario, personagem_id, moedas) values (current_setting('tomo.tesouro')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', '{"pc":0,"pp":0,"pe":0,"po":999,"pl":0}');
  raise exception 'FALHOU: a jogadora se deu tesouro';
exception when insufficient_privilege then raise notice 'ok: a jogadora não cria entrega';
end $$;
update entregas_de_tesouro set aplicado = true, moedas = '{"pc":0,"pp":0,"pe":0,"po":999,"pl":0}';
delete from entregas_de_tesouro;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar((select count(*) from entregas_de_tesouro) = 0, 'quem não é dono nem mestre não lê entregas');
select confirmar_entrega_de_tesouro(current_setting('tomo.entrega')::bigint);
reset role;
select pg_temp.esperar((select count(*) from entregas_de_tesouro where not aplicado and (moedas ->> 'po') = '105') = 1, 'a dona não edita nem apaga, e outra conta não confirma');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select confirmar_entrega_de_tesouro(current_setting('tomo.entrega')::bigint);
reset role;
select pg_temp.esperar((select count(*) from entregas_de_tesouro where not aplicado) = 1, 'o mestre não confirma a entrega da jogadora');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select confirmar_entrega_de_tesouro(current_setting('tomo.entrega')::bigint);
select confirmar_entrega_de_tesouro(current_setting('tomo.entrega')::bigint);
reset role;
select pg_temp.esperar((select aplicado from entregas_de_tesouro where id = current_setting('tomo.entrega')::bigint), 'a dona confirma, duas vezes sem erro');

-- Conta pendente não lê nem confirma; campanha apagada leva o butim e as entregas.
insert into entregas_de_tesouro (campanha_id, usuario, personagem_id, moedas) values (current_setting('tomo.tesouro')::uuid, '00000000-0000-0000-0000-00000000000b', 'pj-b', '{"pc":1,"pp":0,"pe":0,"po":0,"pl":0}');
delete from privado.aprovados where usuario = '00000000-0000-0000-0000-00000000000b';
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from entregas_de_tesouro) = 0, 'conta pendente não lê entregas');
select confirmar_entrega_de_tesouro((select max(id) from entregas_de_tesouro));
reset role;
select pg_temp.esperar((select count(*) from entregas_de_tesouro where not aplicado) = 1, 'conta pendente não confirma entrega');
insert into privado.aprovados (usuario) values ('00000000-0000-0000-0000-00000000000b') on conflict do nothing;
-- Encontros salvos do montador (0037): só o mestre da campanha lê e escreve.
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into encontros (campanha_id, nome, criaturas, presentes)
  values (current_setting('tomo.campanha')::uuid, 'Emboscada na estrada', '[{"monstro":{"nome":"Goblin"},"quantidade":3}]', '["00000000-0000-0000-0000-00000000000b"]');
select pg_temp.esperar((select count(*) from encontros) = 1, 'mestre salva e lê o encontro');
update encontros set nome = 'Emboscada' where nome = 'Emboscada na estrada';
select pg_temp.esperar((select nome from encontros) = 'Emboscada', 'mestre renomeia o encontro');
do $$ begin
  insert into encontros (campanha_id, nome, criaturas) values (current_setting('tomo.campanha')::uuid, '', '[]');
  raise exception 'FALHOU: aceitou encontro sem nome';
exception when check_violation then raise notice 'ok: encontro precisa de nome';
end $$;
do $$ begin
  insert into encontros (campanha_id, nome, criaturas) values (current_setting('tomo.campanha')::uuid, 'Torto', '{"a":1}');
  raise exception 'FALHOU: aceitou criaturas que não é lista';
exception when check_violation then raise notice 'ok: criaturas precisa ser uma lista';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from encontros) = 0, 'jogador da mesa não vê os encontros');
update encontros set nome = 'Hackeado';
delete from encontros;
do $$ begin
  insert into encontros (campanha_id, nome, criaturas) values (current_setting('tomo.campanha')::uuid, 'Do jogador', '[]');
  raise exception 'FALHOU: jogador criou encontro';
exception when insufficient_privilege then raise notice 'ok: jogador não cria encontro';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar((select count(*) from encontros) = 0, 'quem não está na mesa não vê os encontros');
reset role;
select pg_temp.esperar((select nome from encontros) = 'Emboscada', 'ninguém além do mestre altera ou apaga encontro');
delete from campanhas where id = current_setting('tomo.campanha')::uuid;
select pg_temp.esperar((select count(*) from encontros) = 0, 'apagar a campanha apaga os encontros');

-- Mapas de batalha (0038): o mapa inteiro é só do mestre; a mesa recebe a vista filtrada e as posições reveladas.
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into campanhas (nome) values ('Cripta');
select set_config('tomo.mapas', (select id::text from campanhas where nome = 'Cripta'), false);
select set_config('tomo.mapas_codigo', (select codigo from campanhas where nome = 'Cripta'), false);
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select entrar_na_campanha(current_setting('tomo.mapas_codigo'));
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into mapas (campanha_id, nome, dados) values (current_setting('tomo.mapas')::uuid, 'Torre', '{"largura":5,"altura":5}');
select pg_temp.esperar((select count(*) from mapas) = 1, 'mestre salva e lê o mapa');
insert into combates (campanha_id) values (current_setting('tomo.mapas')::uuid);
select set_config('tomo.cb', (select id::text from combates where campanha_id = current_setting('tomo.mapas')::uuid), false);
insert into participantes (combate_id, tipo, usuario, nome) values (current_setting('tomo.cb')::uuid, 'jogador', '00000000-0000-0000-0000-00000000000b', 'Lia');
insert into participantes (combate_id, tipo, nome) values (current_setting('tomo.cb')::uuid, 'monstro', 'Goblin');
select set_config('tomo.lia', (select id::text from participantes where nome = 'Lia' and combate_id = current_setting('tomo.cb')::uuid), false);
select set_config('tomo.goblin', (select id::text from participantes where nome = 'Goblin' and combate_id = current_setting('tomo.cb')::uuid), false);
-- Vista 5 × 5: só as duas primeiras casas da primeira linha estão reveladas.
insert into mapas_na_mesa (combate_id, mapa_id, dados)
  select current_setting('tomo.cb')::uuid, id, jsonb_build_object('largura', 5, 'altura', 5, 'chao', 'pp' || repeat('?', 23)) from mapas;
insert into posicoes_no_mapa (participante_id, combate_id, x, y) values
  (current_setting('tomo.lia')::uuid, current_setting('tomo.cb')::uuid, 0, 0),
  (current_setting('tomo.goblin')::uuid, current_setting('tomo.cb')::uuid, 4, 4);
select pg_temp.esperar((select count(*) from posicoes_no_mapa) = 2, 'mestre põe qualquer ficha em qualquer casa');

select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.esperar((select count(*) from mapas) = 0, 'jogador não lê o mapa inteiro');
select pg_temp.esperar((select count(*) from mapas_na_mesa) = 1, 'jogador lê a vista da mesa');
select pg_temp.esperar((select count(*) from posicoes_no_mapa) = 1, 'jogador não lê ficha em casa escondida');
update mapas_na_mesa set dados = '{}';
delete from mapas_na_mesa;
-- O jogador só olha (0040): não anda, não entra e não tira ficha do mapa.
update posicoes_no_mapa set x = 1;
delete from posicoes_no_mapa;
select pg_temp.esperar((select x from posicoes_no_mapa where participante_id = current_setting('tomo.lia')::uuid) = 0, 'jogador não move nem tira a própria ficha');
do $$ begin
  insert into posicoes_no_mapa (participante_id, combate_id, x, y) values (current_setting('tomo.lia')::uuid, current_setting('tomo.cb')::uuid, 1, 0)
    on conflict (participante_id) do update set x = 1;
  raise exception 'FALHOU: jogador gravou posição';
exception when insufficient_privilege then raise notice 'ok: jogador não grava posição';
end $$;
do $$ begin
  insert into mapas (campanha_id, nome) values (current_setting('tomo.mapas')::uuid, 'Do jogador');
  raise exception 'FALHOU: jogador criou mapa';
exception when insufficient_privilege then raise notice 'ok: jogador não cria mapa';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar((select count(*) from mapas_na_mesa) + (select count(*) from posicoes_no_mapa) = 0, 'quem não está na mesa não vê mapa nem posições');
reset role;
select pg_temp.esperar((select x = 4 and y = 4 from posicoes_no_mapa where participante_id = current_setting('tomo.goblin')::uuid), 'o monstro continua onde o mestre pôs');
delete from combates where id = current_setting('tomo.cb')::uuid;
select pg_temp.esperar((select count(*) from mapas_na_mesa) + (select count(*) from posicoes_no_mapa) = 0, 'encerrar o combate tira o mapa da mesa');
select pg_temp.esperar((select count(*) from mapas) = 1, 'o mapa salvo continua');
delete from campanhas where id = current_setting('tomo.mapas')::uuid;
select pg_temp.esperar((select count(*) from mapas) = 0, 'apagar a campanha apaga os mapas');

-- Senha esquecida (0042): quem pede fica de fora; só o dono do Tomo aprova.
reset role;
insert into auth.users (id, email, encrypted_password) values
  ('00000000-0000-0000-0000-00000000000e', 'esquecida@x', extensions.crypt('Antiga123', extensions.gen_salt('bf')));
insert into auth.sessions (user_id) values ('00000000-0000-0000-0000-00000000000e');
select set_config('role', 'anon', false), set_config('request.jwt.claim.sub', '', false);
select set_config('tomo.senha1', pedir_senha_nova(' Esquecida@X ', 'Primeira123'), false);
select set_config('tomo.senha2', pedir_senha_nova('esquecida@x', 'Dragao4242'), false);
select pg_temp.esperar(pedir_senha_nova('ninguem@x', 'Dragao4242') ~ '^[0-9]{4}$', 'e-mail sem conta recebe um código igual aos outros');
select pg_temp.esperar(pedir_senha_nova('mestre@x', 'Invasor1234') ~ '^[0-9]{4}$', 'pedido para a conta do dono responde igual');
do $$ begin
  perform pedir_senha_nova('esquecida@x', 'fraca');
  raise exception 'FALHOU: aceitou senha fraca';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: senha fraca recusada';
end $$;
do $$ begin
  perform listar_pedidos_de_senha();
  raise exception 'FALHOU: visitante viu os pedidos';
exception when insufficient_privilege then raise notice 'ok: visitante não vê os pedidos';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform aprovar_senha('00000000-0000-0000-0000-00000000000e', current_setting('tomo.senha2'));
  raise exception 'FALHOU: intruso aprovou';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: só o dono aprova senha';
end $$;
do $$ begin
  perform listar_pedidos_de_senha();
  raise exception 'FALHOU: intruso viu os pedidos';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: só o dono vê os pedidos';
end $$;
reset role;
select pg_temp.esperar((select encrypted_password = extensions.crypt('Antiga123', encrypted_password) from auth.users where email = 'esquecida@x'), 'pedir não troca a senha');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) = 1 and min(codigo) = current_setting('tomo.senha2') from listar_pedidos_de_senha()), 'o dono vê um pedido por conta, com o código mais novo, e nenhum da própria conta');
select pg_temp.esperar((select pendentes from minha_conta()) >= 1, 'o pedido de senha entra no aviso do dono');
do $$ begin
  perform aprovar_senha('00000000-0000-0000-0000-00000000000e', 'xxxx');
  raise exception 'FALHOU: aprovou código velho';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: código que não é o atual não aprova';
end $$;
select aprovar_senha('00000000-0000-0000-0000-00000000000e', current_setting('tomo.senha2'));
select pg_temp.esperar((select count(*) from listar_pedidos_de_senha()) = 0, 'aprovado sai da lista');
reset role;
select pg_temp.esperar((select encrypted_password = extensions.crypt('Dragao4242', encrypted_password) from auth.users where email = 'esquecida@x'), 'a senha nova passa a valer');
select pg_temp.esperar((select count(*) from auth.sessions where user_id = '00000000-0000-0000-0000-00000000000e') = 0, 'os aparelhos abertos com a senha velha saem');
select set_config('role', 'anon', false);
select set_config('tomo.senha3', pedir_senha_nova('esquecida@x', 'Outra12345'), false);
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select recusar_senha('00000000-0000-0000-0000-00000000000e');
select pg_temp.esperar((select count(*) from listar_pedidos_de_senha()) = 0, 'recusado sai da lista');
reset role;
select set_config('role', 'anon', false);
select set_config('tomo.senha4', pedir_senha_nova('esquecida@x', 'Velha123456'), false);
reset role;
update privado.pedidos_de_senha set criado_em = now() - interval '8 days';
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select count(*) from listar_pedidos_de_senha()) = 0, 'pedido de mais de 7 dias vence');
do $$ begin
  perform aprovar_senha('00000000-0000-0000-0000-00000000000e', current_setting('tomo.senha4'));
  raise exception 'FALHOU: aprovou pedido vencido';
exception when raise_exception then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: pedido vencido não aprova';
end $$;
reset role;

-- Mapa de região para os jogadores (0043): a mesa lê só a vista que o mestre liberou.
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into campanhas (nome) values ('Vale');
select set_config('tomo.vale', (select id::text from campanhas where nome = 'Vale'), false);
select set_config('tomo.vale_codigo', (select codigo from campanhas where nome = 'Vale'), false);
insert into mapas (campanha_id, nome, dados) values (current_setting('tomo.vale')::uuid, 'Reino', '{"regiao":1}');
select set_config('tomo.reino', (select id::text from mapas where nome = 'Reino'), false);
insert into regioes_dos_jogadores (mapa_id, campanha_id, nome, dados)
  values (current_setting('tomo.reino')::uuid, current_setting('tomo.vale')::uuid, 'Reino', '{"regiao":1}');
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select entrar_na_campanha(current_setting('tomo.vale_codigo'));
select pg_temp.esperar((select count(*) from regioes_dos_jogadores) = 1, 'jogador lê a região liberada');
select pg_temp.esperar((select count(*) from mapas) = 0, 'jogador continua sem ler o mapa inteiro');
update regioes_dos_jogadores set nome = 'do jogador';
delete from regioes_dos_jogadores;
do $$ begin
  insert into regioes_dos_jogadores (mapa_id, campanha_id, nome, dados)
    values (current_setting('tomo.reino')::uuid, current_setting('tomo.vale')::uuid, 'x', '{}');
  raise exception 'FALHOU: jogador publicou uma região';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: jogador não publica região';
end $$;
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.esperar((select nome from regioes_dos_jogadores) = 'Reino', 'jogador não muda nem apaga a região');
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.esperar((select count(*) from regioes_dos_jogadores) = 0, 'quem não está na mesa não vê a região');
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
-- O mapa precisa ser da campanha da linha: outra campanha do mestre não serve.
insert into campanhas (nome) values ('Vale2');
do $$ begin
  update regioes_dos_jogadores set campanha_id = (select id from campanhas where nome = 'Vale2');
  raise exception 'FALHOU: região em campanha alheia';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
  raise notice 'ok: a região fica na campanha do mapa';
end $$;
delete from mapas where id = current_setting('tomo.reino')::uuid;
select pg_temp.esperar((select count(*) from regioes_dos_jogadores) = 0, 'apagar o mapa tira a vista dos jogadores');
delete from campanhas where nome in ('Vale', 'Vale2');
reset role;
