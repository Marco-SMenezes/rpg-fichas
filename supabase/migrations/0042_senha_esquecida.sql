-- Tomo · senha esquecida, sem e-mail: a pessoa escolhe a senha nova na tela de
-- entrar, recebe um código de 4 números e o passa ao dono do Tomo, que aprova na
-- página Contas. Só então a senha nova vale.
-- "security definer" porque quem pede não está conectado e a senha mora em auth.users.
-- O banco guarda só o resumo (bcrypt) da senha pedida, o mesmo formato do Supabase Auth.
-- Pode rodar mais de uma vez.

create table if not exists privado.pedidos_de_senha (
  usuario uuid primary key references auth.users (id) on delete cascade,
  senha text not null,
  codigo text not null,
  criado_em timestamptz not null default now()
);
revoke all on privado.pedidos_de_senha from public, anon, authenticated;

-- Responde sempre com um código, exista a conta ou não, para não revelar quem tem conta.
-- A conta do dono fica de fora: ninguém pede a troca da senha dele.
create or replace function public.pedir_senha_nova(p_email text, p_senha text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_codigo text := lpad(floor(random() * 10000)::int::text, 4, '0');
  v_resumo text;
  v_usuario uuid;
begin
  -- A mesma regra da criação de conta (src/nuvem/senha.ts); o bcrypt só lê 72 bytes.
  if p_senha is null or length(p_senha) < 8 or octet_length(p_senha) > 72
     or p_senha !~ '[a-z]' or p_senha !~ '[A-Z]' or p_senha !~ '[0-9]' then
    raise exception 'A senha não serve.' using errcode = 'P0001';
  end if;
  v_resumo := extensions.crypt(p_senha, extensions.gen_salt('bf', 10));
  select u.id into v_usuario from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1;
  if v_usuario is not null and not privado.eh_admin(v_usuario) then
    insert into privado.pedidos_de_senha (usuario, senha, codigo) values (v_usuario, v_resumo, v_codigo)
    on conflict (usuario) do update set senha = excluded.senha, codigo = excluded.codigo, criado_em = now();
  end if;
  return v_codigo;
end;
$$;

create or replace function public.listar_pedidos_de_senha()
returns table (usuario uuid, email text, nome text, codigo text, criado_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.eh_admin(auth.uid()) then
    raise exception 'Só o dono do Tomo vê os pedidos.' using errcode = 'P0001';
  end if;
  return query
    select p.usuario, u.email::text, coalesce(u.raw_user_meta_data ->> 'nome', ''), p.codigo, p.criado_em
    from privado.pedidos_de_senha p join auth.users u on u.id = p.usuario
    where p.criado_em > now() - interval '7 days'
    order by p.criado_em desc;
end;
$$;

-- O código vai junto: se chegou outro pedido depois de a página abrir, o antigo não vale.
create or replace function public.aprovar_senha(p_usuario uuid, p_codigo text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_senha text;
begin
  if not privado.eh_admin(auth.uid()) then
    raise exception 'Só o dono do Tomo aprova senhas.' using errcode = 'P0001';
  end if;
  delete from privado.pedidos_de_senha
    where usuario = p_usuario and codigo = p_codigo and criado_em > now() - interval '7 days'
    returning senha into v_senha;
  if v_senha is null then
    raise exception 'Não dá para aprovar: esse pedido mudou ou venceu. Atualize a página.' using errcode = 'P0001';
  end if;
  update auth.users set encrypted_password = v_senha, updated_at = now() where id = p_usuario;
  -- Quem estava conectado com a senha antiga sai.
  delete from auth.sessions where user_id = p_usuario;
end;
$$;

create or replace function public.recusar_senha(p_usuario uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not privado.eh_admin(auth.uid()) then
    raise exception 'Só o dono do Tomo recusa pedidos.' using errcode = 'P0001';
  end if;
  delete from privado.pedidos_de_senha where usuario = p_usuario;
end;
$$;

-- O aviso do dono soma os pedidos de conta e os de senha.
create or replace function public.minha_conta()
returns table (aprovado boolean, admin boolean, pendentes int)
language sql stable security definer set search_path = '' as $$
  select privado.aprovado(auth.uid()),
         privado.eh_admin(auth.uid()),
         case when privado.eh_admin(auth.uid()) then
           (select count(*)::int from auth.users u
             where not exists (select 1 from privado.aprovados a where a.usuario = u.id)
               and not exists (select 1 from privado.admins d where d.usuario = u.id))
           + (select count(*)::int from privado.pedidos_de_senha p where p.criado_em > now() - interval '7 days')
         else 0 end
$$;

revoke execute on function public.pedir_senha_nova(text, text) from public;
grant execute on function public.pedir_senha_nova(text, text) to anon, authenticated;
revoke execute on function public.listar_pedidos_de_senha(), public.aprovar_senha(uuid, text), public.recusar_senha(uuid)
  from public, anon;
grant execute on function public.listar_pedidos_de_senha(), public.aprovar_senha(uuid, text), public.recusar_senha(uuid)
  to authenticated;
