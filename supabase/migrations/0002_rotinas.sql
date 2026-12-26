-- 0002 — rotina de avisos (lembretes de estudo e revisões por e-mail/Telegram), a cada 15 minutos.
-- Antes de rodar, guarde no cofre (nunca no código):
--   select vault.create_secret('https://SEU-PROJETO.supabase.co', 'dpe_supabase_url');
--   select vault.create_secret('SUA_CHAVE_SERVICE_ROLE', 'cron_service_role_key');
create or replace function public.dpe_chamar_avisos()
returns bigint language plpgsql security definer set search_path = public, extensions as $$
declare v_url text; v_chave text; pedido bigint;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'dpe_supabase_url';
  select decrypted_secret into v_chave from vault.decrypted_secrets where name = 'cron_service_role_key';
  if v_url is null or v_chave is null then return null; end if;
  select net.http_post(url := v_url || '/functions/v1/dpe-avisos',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_chave, 'Content-Type', 'application/json'),
    body := '{}'::jsonb, timeout_milliseconds := 60000) into pedido;
  return pedido;
end $$;
revoke all on function public.dpe_chamar_avisos() from public, anon, authenticated;
select cron.schedule('dpe-avisos', '*/15 * * * *', $c$select public.dpe_chamar_avisos();$c$);
