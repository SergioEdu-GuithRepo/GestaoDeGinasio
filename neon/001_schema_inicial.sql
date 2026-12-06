-- ============================================================================
-- AcessoGym - Schema Inicial para Neon Serverless Postgres
-- Multi-tenant + Funções PL/pgSQL Atômicas (Fuso: Africa/Luanda UTC+1)
-- Execute via `npm run db:setup` ou diretamente no SQL Editor do Neon Console
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Ginásios (Clientes do SaaS)
create table if not exists public.ginasios (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 2 and 120),
  cidade_bairro text,
  whatsapp_dono text not null check (char_length(whatsapp_dono) between 9 and 20),
  dados_pagamento text,
  evolution_instance text,
  tolerancia_dias integer not null default 0 check (tolerancia_dias between 0 and 15),
  valor_saas_kz integer not null default 25000 check (valor_saas_kz >= 0),
  vencimento_saas date not null default ((now() at time zone 'Africa/Luanda')::date + 7),
  status_saas text not null default 'ativo' check (status_saas in ('ativo', 'bloqueado')),
  created_at timestamptz not null default now()
);

-- 2. Utilizadores / Perfis (Autenticação própria no Neon com hash scrypt)
create table if not exists public.usuarios (
  id uuid primary key default gen_random_uuid(),
  ginasio_id uuid references public.ginasios(id) on delete cascade,
  email text not null unique check (char_length(email) between 5 and 254),
  password_hash text not null,
  nome text not null check (char_length(nome) between 2 and 120),
  role text not null check (role in ('superadmin', 'dono', 'recepcionista')),
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Planos de mensalidade oferecidos por cada ginásio
create table if not exists public.planos (
  id uuid primary key default gen_random_uuid(),
  ginasio_id uuid not null references public.ginasios(id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 80),
  valor_kz integer not null check (valor_kz > 0),
  duracao_dias integer not null check (duracao_dias between 1 and 366),
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Alunos
create table if not exists public.alunos (
  id uuid primary key default gen_random_uuid(),
  ginasio_id uuid not null references public.ginasios(id) on delete cascade,
  codigo_qr text not null unique check (char_length(codigo_qr) between 4 and 64),
  nome text not null check (char_length(nome) between 2 and 120),
  whatsapp text not null check (char_length(whatsapp) between 9 and 20),
  foto_url text,
  plano_id uuid references public.planos(id) on delete set null,
  data_vencimento date not null,
  ultimo_checkin timestamptz,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Check-ins (Log imutável de entradas na portaria)
create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(),
  ginasio_id uuid not null references public.ginasios(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  registrado_por uuid references public.usuarios(id) on delete set null,
  registrado_por_nome text,
  resultado text not null check (resultado in ('liberado', 'bloqueado_vencido', 'liberado_excecao')),
  motivo_excecao text check (motivo_excecao is null or char_length(motivo_excecao) <= 300),
  created_at timestamptz not null default now()
);

-- 6. Pagamentos (Registo financeiro imutável para o caixa diário)
create table if not exists public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  ginasio_id uuid not null references public.ginasios(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  plano_id uuid references public.planos(id) on delete set null,
  valor_kz integer not null check (valor_kz > 0),
  metodo text not null check (metodo in ('dinheiro', 'tpa', 'transferencia', 'express')),
  comprovativo_url text,
  registrado_por uuid references public.usuarios(id) on delete set null,
  registrado_por_nome text,
  created_at timestamptz not null default now()
);

-- 7. Log de envios WhatsApp (deduplicação diária)
create table if not exists public.notificacoes_log (
  id uuid primary key default gen_random_uuid(),
  ginasio_id uuid not null references public.ginasios(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade,
  tipo text not null check (tipo in ('cartao_qr', 'cobranca_d3', 'cobranca_d1', 'resgate_sumido', 'fecho_noturno', 'cobranca_saas')),
  data_referencia date not null default ((now() at time zone 'Africa/Luanda')::date),
  status text not null check (status in ('enviado', 'erro')),
  detalhe text,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_notif_dedupe_aluno
  on public.notificacoes_log (ginasio_id, aluno_id, tipo, data_referencia)
  where aluno_id is not null and status = 'enviado';

create unique index if not exists idx_notif_dedupe_ginasio
  on public.notificacoes_log (ginasio_id, tipo, data_referencia)
  where aluno_id is null and status = 'enviado';

-- Índices de performance
create index if not exists idx_usuarios_ginasio on public.usuarios (ginasio_id);
create index if not exists idx_usuarios_email_lower on public.usuarios (lower(email));
create index if not exists idx_planos_ginasio on public.planos (ginasio_id);
create index if not exists idx_alunos_ginasio_venc on public.alunos (ginasio_id, data_vencimento);
create index if not exists idx_alunos_codigo_qr on public.alunos (codigo_qr);
create index if not exists idx_checkins_ginasio_data on public.checkins (ginasio_id, created_at desc);
create index if not exists idx_pagamentos_ginasio_data on public.pagamentos (ginasio_id, created_at desc);

-- ============================================================================
-- Funções Atômicas de Negócio
-- ============================================================================

-- 1. Registar pagamento e renovar vencimento do aluno automaticamente
create or replace function public.registrar_pagamento_e_renovar(
  p_ginasio_id uuid,
  p_usuario_id uuid,
  p_aluno_id uuid,
  p_plano_id uuid,
  p_metodo text,
  p_comprovativo_url text default null
)
returns date
language plpgsql
set search_path = public
as $$
declare
  v_status_saas text;
  v_user_nome text;
  v_valor integer;
  v_dias integer;
  v_hoje date := (now() at time zone 'Africa/Luanda')::date;
  v_venc_atual date;
  v_novo_venc date;
begin
  select status_saas into v_status_saas
  from public.ginasios
  where id = p_ginasio_id;

  if v_status_saas is distinct from 'ativo' then
    raise exception 'Ginásio inativo ou sem permissão.';
  end if;

  select nome into v_user_nome
  from public.usuarios
  where id = p_usuario_id and ginasio_id = p_ginasio_id;

  select valor_kz, duracao_dias into v_valor, v_dias
  from public.planos
  where id = p_plano_id and ginasio_id = p_ginasio_id and ativo = true;

  select data_vencimento into v_venc_atual
  from public.alunos
  where id = p_aluno_id and ginasio_id = p_ginasio_id
  for update;

  if v_valor is null or v_venc_atual is null then
    raise exception 'Plano ou aluno inválido para este ginásio.';
  end if;

  v_novo_venc := greatest(v_venc_atual, v_hoje) + v_dias;

  insert into public.pagamentos (
    ginasio_id, aluno_id, plano_id, valor_kz, metodo, comprovativo_url, registrado_por, registrado_por_nome
  )
  values (
    p_ginasio_id, p_aluno_id, p_plano_id, v_valor, p_metodo, p_comprovativo_url, p_usuario_id, coalesce(v_user_nome, 'Recepção')
  );

  update public.alunos
  set data_vencimento = v_novo_venc,
      plano_id = p_plano_id,
      ativo = true
  where id = p_aluno_id and ginasio_id = p_ginasio_id;

  return v_novo_venc;
end;
$$;

-- 2. Registar check-in na portaria (normal ou exceção com motivo)
create or replace function public.registrar_checkin(
  p_ginasio_id uuid,
  p_usuario_id uuid,
  p_aluno_id uuid,
  p_forcar_excecao boolean default false,
  p_motivo_excecao text default null
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_status_saas text;
  v_user_nome text;
  v_tolerancia integer := 0;
  v_hoje date := (now() at time zone 'Africa/Luanda')::date;
  v_aluno record;
  v_dias_atraso integer;
  v_resultado text;
begin
  select status_saas, tolerancia_dias into v_status_saas, v_tolerancia
  from public.ginasios
  where id = p_ginasio_id;

  if v_status_saas is distinct from 'ativo' then
    raise exception 'Ginásio bloqueado ou sem permissão.';
  end if;

  select nome into v_user_nome
  from public.usuarios
  where id = p_usuario_id and ginasio_id = p_ginasio_id;

  select * into v_aluno
  from public.alunos
  where id = p_aluno_id and ginasio_id = p_ginasio_id
  for update;

  if not found then
    raise exception 'Aluno não encontrado neste ginásio.';
  end if;

  v_dias_atraso := v_hoje - v_aluno.data_vencimento;

  if v_dias_atraso <= v_tolerancia then
    v_resultado := 'liberado';
  elsif p_forcar_excecao then
    if p_motivo_excecao is null or char_length(trim(p_motivo_excecao)) < 3 then
      raise exception 'Informe o motivo para liberar entrada com mensalidade vencida.';
    end if;
    v_resultado := 'liberado_excecao';
  else
    v_resultado := 'bloqueado_vencido';
  end if;

  insert into public.checkins (
    ginasio_id, aluno_id, registrado_por, registrado_por_nome, resultado, motivo_excecao
  )
  values (
    p_ginasio_id, p_aluno_id, p_usuario_id, coalesce(v_user_nome, 'Recepção'), v_resultado,
    case when v_resultado = 'liberado_excecao' then trim(p_motivo_excecao) else null end
  );

  if v_resultado in ('liberado', 'liberado_excecao') then
    update public.alunos
    set ultimo_checkin = now()
    where id = p_aluno_id and ginasio_id = p_ginasio_id;
  end if;

  return jsonb_build_object(
    'resultado', v_resultado,
    'dias_atraso', greatest(v_dias_atraso, 0),
    'data_vencimento', to_char(v_aluno.data_vencimento, 'YYYY-MM-DD')
  );
end;
$$;

-- 3. Renovação de assinatura SaaS em 1 clique
create or replace function public.renovar_assinatura_saas(
  p_ginasio_id uuid,
  p_dias integer default 30
)
returns date
language plpgsql
set search_path = public
as $$
declare
  v_hoje date := (now() at time zone 'Africa/Luanda')::date;
  v_venc_atual date;
  v_novo_venc date;
begin
  select vencimento_saas into v_venc_atual
  from public.ginasios
  where id = p_ginasio_id
  for update;

  if v_venc_atual is null then
    raise exception 'Ginásio não encontrado.';
  end if;

  v_novo_venc := greatest(v_venc_atual, v_hoje) + p_dias;

  update public.ginasios
  set vencimento_saas = v_novo_venc,
      status_saas = 'ativo'
  where id = p_ginasio_id;

  return v_novo_venc;
end;
$$;
