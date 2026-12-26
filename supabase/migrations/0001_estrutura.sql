-- 0001 — estrutura do DPE Estudos: tabelas, funções, gatilhos e regras de acesso (sem dados).
create extension if not exists pg_net;
create extension if not exists pg_cron;

set check_function_bodies = off;

-- Sequências

-- Tabelas

create table public.dpe_avisos (
  user_id uuid default auth.uid() not null,
  email boolean default true not null,
  telegram boolean default true not null,
  hora smallint default 7 not null,
  telegram_chat_id bigint,
  telegram_nome text,
  telegram_codigo text,
  telegram_codigo_expira timestamp with time zone,
  ultimo_envio date,
  updated_at timestamp with time zone default now() not null
);
create table public.dpe_cei_aulas (
  id uuid default gen_random_uuid() not null,
  curso_id uuid not null,
  ordem integer not null,
  titulo text not null,
  duracao_min numeric,
  url text,
  materiais jsonb default '[]'::jsonb not null,
  cei_aula_id text,
  cei_bloco integer,
  concluida_no_cei boolean default false not null
);
create table public.dpe_cei_cursos (
  id uuid default gen_random_uuid() not null,
  trilha text not null,
  nome text not null,
  materia text,
  url text,
  onda integer,
  ordem_plano integer,
  cei_trilha_slug text,
  cei_modulo integer,
  prioridade integer,
  em_regravacao boolean default false not null,
  duracao_total_min integer
);
create table public.dpe_cei_feitas (
  user_id uuid default auth.uid() not null,
  aula_id uuid not null,
  concluida_em date default CURRENT_DATE not null,
  sessao_id uuid,
  topico_id uuid
);
create table public.dpe_config (
  user_id uuid default auth.uid() not null,
  meta_min_semana integer default 1020 not null,
  intervalos_revisao integer[] default '{1,7,30}'::integer[] not null,
  data_prova date,
  concurso_alvo text,
  velocidade_video numeric default 1.5 not null
);
create table public.dpe_erros (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  materia_id uuid,
  topico_id uuid,
  enunciado text not null,
  resposta_certa text,
  motivo text,
  banca text,
  revisar_em date,
  resolvido boolean default false not null,
  created_at timestamp with time zone default now() not null
);
create table public.dpe_explicacoes (
  questao_id uuid not null,
  texto text not null,
  modelo text,
  created_at timestamp with time zone default now() not null
);
create table public.dpe_materias (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  nome text not null,
  peso integer default 1 not null,
  minutos_semana integer default 0 not null,
  cor text,
  ativo boolean default true not null,
  created_at timestamp with time zone default now() not null
);
create table public.dpe_questoes (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid(),
  materia_id uuid,
  banca text,
  concurso text,
  ano integer,
  tipo text default 'multipla'::text not null,
  enunciado text not null,
  alternativas jsonb default '[]'::jsonb not null,
  gabarito text not null,
  comentario text,
  anulada boolean default false not null,
  created_at timestamp with time zone default now() not null,
  cei_id text,
  materia text,
  assunto text,
  url text,
  prova text,
  prioridade integer
);
create table public.dpe_respostas (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  questao_id uuid not null,
  resposta text not null,
  correta boolean not null,
  segundos integer,
  created_at timestamp with time zone default now() not null,
  tentativa_id uuid
);
create table public.dpe_revisoes (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  topico_id uuid not null,
  etapa integer not null,
  data_prevista date not null,
  feita_em date
);
create table public.dpe_sessoes (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  materia_id uuid,
  topico_id uuid,
  tipo text default 'leitura'::text not null,
  inicio timestamp with time zone not null,
  minutos_liquidos integer not null,
  questoes_feitas integer,
  questoes_certas integer,
  nota text,
  created_at timestamp with time zone default now() not null
);
create table public.dpe_simulado_questoes (
  simulado_id uuid not null,
  questao_id uuid not null,
  ordem integer not null
);
create table public.dpe_simulados (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  cei_id text,
  nome text not null,
  banca text,
  concurso text,
  ano integer,
  duracao_min integer,
  url text,
  created_at timestamp with time zone default now() not null,
  numero integer,
  materia text
);
create table public.dpe_sistema (
  chave text not null,
  valor text,
  updated_at timestamp with time zone default now()
);
create table public.dpe_tentativas (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  simulado_id uuid,
  tipo text default 'treino'::text not null,
  titulo text,
  iniciada_em timestamp with time zone default now() not null,
  finalizada_em timestamp with time zone,
  segundos integer,
  total integer default 0 not null,
  certas integer default 0 not null,
  erradas integer default 0 not null,
  em_branco integer default 0 not null
);
create table public.dpe_topicos (
  id uuid default gen_random_uuid() not null,
  user_id uuid default auth.uid() not null,
  materia_id uuid not null,
  titulo text not null,
  fonte text,
  status text default 'nao_iniciado'::text not null,
  primeiro_estudo date,
  created_at timestamp with time zone default now() not null
);

-- Chaves e restrições

alter table public.dpe_avisos add constraint dpe_avisos_pkey PRIMARY KEY (user_id);
alter table public.dpe_cei_aulas add constraint dpe_cei_aulas_pkey PRIMARY KEY (id);
alter table public.dpe_cei_cursos add constraint dpe_cei_cursos_pkey PRIMARY KEY (id);
alter table public.dpe_cei_feitas add constraint dpe_cei_feitas_pkey PRIMARY KEY (user_id, aula_id);
alter table public.dpe_config add constraint dpe_config_pkey PRIMARY KEY (user_id);
alter table public.dpe_erros add constraint dpe_erros_pkey PRIMARY KEY (id);
alter table public.dpe_explicacoes add constraint dpe_explicacoes_pkey PRIMARY KEY (questao_id);
alter table public.dpe_materias add constraint dpe_materias_pkey PRIMARY KEY (id);
alter table public.dpe_questoes add constraint dpe_questoes_pkey PRIMARY KEY (id);
alter table public.dpe_respostas add constraint dpe_respostas_pkey PRIMARY KEY (id);
alter table public.dpe_revisoes add constraint dpe_revisoes_pkey PRIMARY KEY (id);
alter table public.dpe_sessoes add constraint dpe_sessoes_pkey PRIMARY KEY (id);
alter table public.dpe_simulado_questoes add constraint dpe_simulado_questoes_pkey PRIMARY KEY (simulado_id, questao_id);
alter table public.dpe_simulados add constraint dpe_simulados_pkey PRIMARY KEY (id);
alter table public.dpe_sistema add constraint dpe_sistema_pkey PRIMARY KEY (chave);
alter table public.dpe_tentativas add constraint dpe_tentativas_pkey PRIMARY KEY (id);
alter table public.dpe_topicos add constraint dpe_topicos_pkey PRIMARY KEY (id);
alter table public.dpe_cei_aulas add constraint dpe_cei_aulas_curso_id_ordem_key UNIQUE (curso_id, ordem);
alter table public.dpe_cei_cursos add constraint dpe_cei_cursos_trilha_nome_key UNIQUE (trilha, nome);
alter table public.dpe_questoes add constraint dpe_questoes_cei_id_key UNIQUE (cei_id);
alter table public.dpe_revisoes add constraint dpe_revisoes_topico_id_etapa_key UNIQUE (topico_id, etapa);
alter table public.dpe_simulados add constraint dpe_simulados_cei_id_key UNIQUE (cei_id);
alter table public.dpe_avisos add constraint dpe_avisos_hora_check CHECK (((hora >= 0) AND (hora <= 23)));
alter table public.dpe_erros add constraint dpe_erros_motivo_check CHECK ((motivo = ANY (ARRAY['falta_conteudo'::text, 'desatencao'::text, 'interpretacao'::text, 'pegadinha'::text, 'chute'::text, 'outro'::text])));
alter table public.dpe_questoes add constraint dpe_questoes_tipo_check CHECK ((tipo = ANY (ARRAY['multipla'::text, 'certo_errado'::text])));
alter table public.dpe_sessoes add constraint dpe_sessoes_minutos_liquidos_check CHECK ((minutos_liquidos >= 0));
alter table public.dpe_sessoes add constraint dpe_sessoes_tipo_check CHECK ((tipo = ANY (ARRAY['aula'::text, 'leitura'::text, 'questoes'::text, 'revisao'::text, 'simulado'::text, 'outro'::text])));
alter table public.dpe_tentativas add constraint dpe_tentativas_tipo_check CHECK ((tipo = ANY (ARRAY['treino'::text, 'simulado'::text])));
alter table public.dpe_topicos add constraint dpe_topicos_status_check CHECK ((status = ANY (ARRAY['nao_iniciado'::text, 'em_andamento'::text, 'estudado'::text, 'dominado'::text])));
alter table public.dpe_avisos add constraint dpe_avisos_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.dpe_cei_aulas add constraint dpe_cei_aulas_curso_id_fkey FOREIGN KEY (curso_id) REFERENCES dpe_cei_cursos(id) ON DELETE CASCADE;
alter table public.dpe_cei_feitas add constraint dpe_cei_feitas_aula_id_fkey FOREIGN KEY (aula_id) REFERENCES dpe_cei_aulas(id) ON DELETE CASCADE;
alter table public.dpe_cei_feitas add constraint dpe_cei_feitas_sessao_id_fkey FOREIGN KEY (sessao_id) REFERENCES dpe_sessoes(id) ON DELETE SET NULL;
alter table public.dpe_cei_feitas add constraint dpe_cei_feitas_topico_id_fkey FOREIGN KEY (topico_id) REFERENCES dpe_topicos(id) ON DELETE SET NULL;
alter table public.dpe_cei_feitas add constraint dpe_cei_feitas_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.dpe_config add constraint dpe_config_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.dpe_erros add constraint dpe_erros_materia_id_fkey FOREIGN KEY (materia_id) REFERENCES dpe_materias(id) ON DELETE SET NULL;
alter table public.dpe_erros add constraint dpe_erros_topico_id_fkey FOREIGN KEY (topico_id) REFERENCES dpe_topicos(id) ON DELETE SET NULL;
alter table public.dpe_erros add constraint dpe_erros_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.dpe_explicacoes add constraint dpe_explicacoes_questao_id_fkey FOREIGN KEY (questao_id) REFERENCES dpe_questoes(id) ON DELETE CASCADE;
alter table public.dpe_materias add constraint dpe_materias_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.dpe_questoes add constraint dpe_questoes_materia_id_fkey FOREIGN KEY (materia_id) REFERENCES dpe_materias(id) ON DELETE SET NULL;
alter table public.dpe_questoes add constraint dpe_questoes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.dpe_respostas add constraint dpe_respostas_questao_id_fkey FOREIGN KEY (questao_id) REFERENCES dpe_questoes(id) ON DELETE CASCADE;
alter table public.dpe_respostas add constraint dpe_respostas_tentativa_id_fkey FOREIGN KEY (tentativa_id) REFERENCES dpe_tentativas(id) ON DELETE CASCADE;
alter table public.dpe_respostas add constraint dpe_respostas_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.dpe_revisoes add constraint dpe_revisoes_topico_id_fkey FOREIGN KEY (topico_id) REFERENCES dpe_topicos(id) ON DELETE CASCADE;
alter table public.dpe_revisoes add constraint dpe_revisoes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.dpe_sessoes add constraint dpe_sessoes_materia_id_fkey FOREIGN KEY (materia_id) REFERENCES dpe_materias(id) ON DELETE SET NULL;
alter table public.dpe_sessoes add constraint dpe_sessoes_topico_id_fkey FOREIGN KEY (topico_id) REFERENCES dpe_topicos(id) ON DELETE SET NULL;
alter table public.dpe_sessoes add constraint dpe_sessoes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.dpe_simulado_questoes add constraint dpe_simulado_questoes_questao_id_fkey FOREIGN KEY (questao_id) REFERENCES dpe_questoes(id) ON DELETE CASCADE;
alter table public.dpe_simulado_questoes add constraint dpe_simulado_questoes_simulado_id_fkey FOREIGN KEY (simulado_id) REFERENCES dpe_simulados(id) ON DELETE CASCADE;
alter table public.dpe_simulados add constraint dpe_simulados_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.dpe_tentativas add constraint dpe_tentativas_simulado_id_fkey FOREIGN KEY (simulado_id) REFERENCES dpe_simulados(id) ON DELETE SET NULL;
alter table public.dpe_tentativas add constraint dpe_tentativas_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.dpe_topicos add constraint dpe_topicos_materia_id_fkey FOREIGN KEY (materia_id) REFERENCES dpe_materias(id) ON DELETE CASCADE;
alter table public.dpe_topicos add constraint dpe_topicos_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Índices

CREATE INDEX dpe_tentativas_user ON public.dpe_tentativas USING btree (user_id, iniciada_em DESC);
CREATE INDEX dpe_sessoes_user_id_inicio_idx ON public.dpe_sessoes USING btree (user_id, inicio);
CREATE INDEX dpe_questoes_banca_ano ON public.dpe_questoes USING btree (banca, ano);
CREATE INDEX dpe_questoes_user_id_materia_id_idx ON public.dpe_questoes USING btree (user_id, materia_id);
CREATE INDEX dpe_erros_user_id_revisar_em_idx ON public.dpe_erros USING btree (user_id, revisar_em) WHERE (NOT resolvido);
CREATE INDEX dpe_questoes_prioridade ON public.dpe_questoes USING btree (prioridade);
CREATE INDEX dpe_respostas_user_id_created_at_idx ON public.dpe_respostas USING btree (user_id, created_at);
CREATE INDEX dpe_revisoes_user_id_data_prevista_idx ON public.dpe_revisoes USING btree (user_id, data_prevista) WHERE (feita_em IS NULL);
CREATE INDEX dpe_respostas_user_id_questao_id_idx ON public.dpe_respostas USING btree (user_id, questao_id);
CREATE INDEX dpe_questoes_user_id_banca_idx ON public.dpe_questoes USING btree (user_id, banca);
CREATE INDEX dpe_respostas_tentativa ON public.dpe_respostas USING btree (tentativa_id);
CREATE INDEX dpe_cei_aulas_curso ON public.dpe_cei_aulas USING btree (curso_id, ordem);
CREATE INDEX dpe_topicos_user_id_materia_id_idx ON public.dpe_topicos USING btree (user_id, materia_id);
CREATE INDEX dpe_questoes_materia ON public.dpe_questoes USING btree (materia);
CREATE INDEX dpe_cei_aulas_chave ON public.dpe_cei_aulas USING btree (cei_aula_id, cei_bloco);

-- Funções

CREATE OR REPLACE FUNCTION public.dpe_cei_concluir(p_aulas uuid[], p_minutos integer DEFAULT NULL::integer, p_dia date DEFAULT NULL::date)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  uid uuid := auth.uid(); dia date := coalesce(p_dia, (now() at time zone 'America/Belem')::date);
  vel numeric; c record; mat uuid; top uuid; ses uuid; mins int; n int := 0; tit text;
  qtd_cursos int;
begin
  if uid is null then raise exception 'Entre na sua conta.'; end if;
  select coalesce((select velocidade_video from public.dpe_config where user_id = uid), 1.5) into vel;
  select count(distinct a.curso_id) into qtd_cursos from public.dpe_cei_aulas a
    where a.id = any(p_aulas) and not exists (select 1 from public.dpe_cei_feitas f where f.user_id = uid and f.aula_id = a.id);
  for c in
    select cu.id, cu.nome, coalesce(cu.materia, cu.nome) materia, array_agg(a.id order by a.ordem) aulas,
           min(a.ordem) o1, max(a.ordem) o2, count(*) qtd, sum(coalesce(a.duracao_min, 0)) dur, min(a.titulo) t1
    from public.dpe_cei_aulas a join public.dpe_cei_cursos cu on cu.id = a.curso_id
    where a.id = any(p_aulas) and not exists (select 1 from public.dpe_cei_feitas f where f.user_id = uid and f.aula_id = a.id)
    group by cu.id, cu.nome, cu.materia
  loop
    select id into mat from public.dpe_materias where user_id = uid and lower(nome) = lower(c.materia) limit 1;
    if mat is null then
      insert into public.dpe_materias (user_id, nome, minutos_semana, cor) values (uid, c.materia, 0, '#e11d48') returning id into mat;
    end if;
    tit := c.nome || case when c.qtd = 1 then ' — aula ' || c.o1 || ': ' || c.t1 else ' — aulas ' || c.o1 || ' a ' || c.o2 end;
    insert into public.dpe_topicos (user_id, materia_id, titulo, fonte, status, primeiro_estudo)
      values (uid, mat, left(tit, 300), 'CEI', 'estudado', dia) returning id into top;
    mins := case when p_minutos is not null then round(p_minutos::numeric / greatest(qtd_cursos, 1))::int
                 else round(c.dur / vel)::int end;
    if mins > 0 then
      insert into public.dpe_sessoes (user_id, materia_id, topico_id, tipo, inicio, minutos_liquidos, nota)
        values (uid, mat, top, 'aula', (dia::timestamp + time '12:00') at time zone 'America/Belem', mins, 'CEI: ' || left(tit, 200))
        returning id into ses;
    else ses := null; end if;
    insert into public.dpe_cei_feitas (user_id, aula_id, concluida_em, sessao_id, topico_id)
      select uid, x, dia, ses, top from unnest(c.aulas) x;
    n := n + c.qtd;
  end loop;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.dpe_cei_desfazer(p_aula uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare f record;
begin
  delete from public.dpe_cei_feitas where user_id = auth.uid() and aula_id = p_aula returning * into f;
  if f is null then return; end if;
  if f.topico_id is not null and not exists (select 1 from public.dpe_cei_feitas where topico_id = f.topico_id) then
    delete from public.dpe_sessoes where id = f.sessao_id;
    delete from public.dpe_topicos where id = f.topico_id;
  end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.dpe_gerar_revisoes()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare d int; ints int[];
begin
  if new.primeiro_estudo is not null and (old is null or old.primeiro_estudo is distinct from new.primeiro_estudo) then
    select coalesce((select c.intervalos_revisao from public.dpe_config c where c.user_id = new.user_id), '{1,7,30}') into ints;
    delete from public.dpe_revisoes r where r.topico_id = new.id and r.feita_em is null;
    foreach d in array ints loop
      insert into public.dpe_revisoes (user_id, topico_id, etapa, data_prevista)
      values (new.user_id, new.id, d, new.primeiro_estudo + d)
      on conflict (topico_id, etapa) do nothing;
    end loop;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.dpe_questoes_sortear(p_materia text DEFAULT NULL::text, p_banca text DEFAULT NULL::text, p_modo text DEFAULT 'novas'::text, p_limite integer DEFAULT 20)
 RETURNS SETOF dpe_questoes
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with ult as (
    select distinct on (r.questao_id) r.questao_id, r.correta from public.dpe_respostas r
    where r.user_id = (select auth.uid()) order by r.questao_id, r.created_at desc
  )
  select q.* from public.dpe_questoes q left join ult on ult.questao_id = q.id
  left join public.dpe_materias m on m.id = q.materia_id
  where not q.anulada
    and (p_materia is null or coalesce(q.materia, m.nome) = p_materia)
    and (p_banca is null or q.banca = p_banca)
    and (p_modo = 'todas' or (p_modo = 'novas' and ult.questao_id is null) or (p_modo = 'erradas' and ult.correta = false))
  order by random() limit greatest(1, least(p_limite, 200));
$function$
;

CREATE OR REPLACE FUNCTION public.dpe_telegram_codigo()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v text;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  v := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.dpe_avisos (user_id, telegram_codigo, telegram_codigo_expira)
  values (auth.uid(), v, now() + interval '30 minutes')
  on conflict (user_id) do update set telegram_codigo = excluded.telegram_codigo, telegram_codigo_expira = excluded.telegram_codigo_expira, updated_at = now();
  return v;
end $function$
;

CREATE OR REPLACE FUNCTION public.dpe_telegram_desvincular()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.dpe_avisos set telegram_chat_id = null, telegram_nome = null, telegram_codigo = null, telegram_codigo_expira = null, updated_at = now()
  where user_id = auth.uid();
end $function$
;

revoke all on function dpe_telegram_codigo() from public, anon;
revoke all on function dpe_telegram_desvincular() from public, anon;
revoke all on function dpe_cei_concluir(uuid[],integer,date) from public, anon;
revoke all on function dpe_cei_desfazer(uuid) from public, anon;

-- Gatilhos

CREATE TRIGGER dpe_topicos_revisoes AFTER INSERT OR UPDATE OF primeiro_estudo ON public.dpe_topicos FOR EACH ROW EXECUTE FUNCTION dpe_gerar_revisoes();

-- Segurança por linha (RLS)

alter table public.dpe_avisos enable row level security;
alter table public.dpe_cei_aulas enable row level security;
alter table public.dpe_cei_cursos enable row level security;
alter table public.dpe_cei_feitas enable row level security;
alter table public.dpe_config enable row level security;
alter table public.dpe_erros enable row level security;
alter table public.dpe_explicacoes enable row level security;
alter table public.dpe_materias enable row level security;
alter table public.dpe_questoes enable row level security;
alter table public.dpe_respostas enable row level security;
alter table public.dpe_revisoes enable row level security;
alter table public.dpe_sessoes enable row level security;
alter table public.dpe_simulado_questoes enable row level security;
alter table public.dpe_simulados enable row level security;
alter table public.dpe_sistema enable row level security;
alter table public.dpe_tentativas enable row level security;
alter table public.dpe_topicos enable row level security;

create policy dpe_avisos_criar on public.dpe_avisos as PERMISSIVE for INSERT to public with check ((user_id = auth.uid()));
create policy dpe_avisos_ler on public.dpe_avisos as PERMISSIVE for SELECT to public using ((user_id = auth.uid()));
create policy dpe_avisos_mudar on public.dpe_avisos as PERMISSIVE for UPDATE to public using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy dpe_cei_aulas_ler on public.dpe_cei_aulas as PERMISSIVE for SELECT to authenticated using (true);
create policy dpe_cei_cursos_ler on public.dpe_cei_cursos as PERMISSIVE for SELECT to authenticated using (true);
create policy dpe_dono on public.dpe_cei_feitas as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy dpe_dono on public.dpe_config as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy dpe_dono on public.dpe_erros as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy dpe_explicacoes_ler on public.dpe_explicacoes as PERMISSIVE for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM dpe_questoes q
  WHERE ((q.id = dpe_explicacoes.questao_id) AND ((q.user_id IS NULL) OR (q.user_id = ( SELECT auth.uid() AS uid)))))));
create policy dpe_dono on public.dpe_materias as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy dpe_questoes_apagar on public.dpe_questoes as PERMISSIVE for DELETE to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy dpe_questoes_criar on public.dpe_questoes as PERMISSIVE for INSERT to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy dpe_questoes_ler on public.dpe_questoes as PERMISSIVE for SELECT to authenticated using (((user_id IS NULL) OR (user_id = ( SELECT auth.uid() AS uid))));
create policy dpe_questoes_mudar on public.dpe_questoes as PERMISSIVE for UPDATE to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy dpe_dono on public.dpe_respostas as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy dpe_dono on public.dpe_revisoes as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy dpe_dono on public.dpe_sessoes as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy dpe_simq_dono on public.dpe_simulado_questoes as PERMISSIVE for ALL to authenticated using ((EXISTS ( SELECT 1
   FROM dpe_simulados s
  WHERE ((s.id = dpe_simulado_questoes.simulado_id) AND (s.user_id = ( SELECT auth.uid() AS uid)))))) with check ((EXISTS ( SELECT 1
   FROM dpe_simulados s
  WHERE ((s.id = dpe_simulado_questoes.simulado_id) AND (s.user_id = ( SELECT auth.uid() AS uid))))));
create policy dpe_simq_ler on public.dpe_simulado_questoes as PERMISSIVE for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM dpe_simulados s
  WHERE ((s.id = dpe_simulado_questoes.simulado_id) AND ((s.user_id IS NULL) OR (s.user_id = ( SELECT auth.uid() AS uid)))))));
create policy dpe_simulados_dono on public.dpe_simulados as PERMISSIVE for ALL to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy dpe_simulados_ler on public.dpe_simulados as PERMISSIVE for SELECT to authenticated using (((user_id IS NULL) OR (user_id = ( SELECT auth.uid() AS uid))));
create policy dpe_dono on public.dpe_tentativas as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy dpe_dono on public.dpe_topicos as PERMISSIVE for ALL to authenticated using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
