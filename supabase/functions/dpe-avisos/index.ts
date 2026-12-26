// dpe-avisos — resumo diário do DPE Estudos por e-mail (Brevo) e Telegram (bot próprio).
// Agendada a cada 15 min (pg_cron → chamar_funcao_agendada). Também atende o app:
//   { acao: "teste" }       manda o resumo agora só para quem chamou
//   { acao: "bot" }         devolve o @ do bot do Telegram (ou null se não houver token)
//   { acao: "sincronizar" } lê as mensagens do bot e vincula os códigos enviados
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const VERSAO = "2026-12-17-v1";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BREVO_API_KEY = (Deno.env.get("BREVO_API_KEY") ?? "").trim();
const BREVO_SENDER_EMAIL = (Deno.env.get("BREVO_SENDER_EMAIL") ?? "").trim();
const TG = (Deno.env.get("TELEGRAM_BOT_TOKEN_DPE") ?? "").trim();
const APP = (Deno.env.get("APP_URL_DPE") ?? "http://localhost:3000").replace(/\/$/, "");
const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const C = { navy: "#0b2a2e", deep: "#006b5f", accent: "#3cddc7", gold: "#af8739", text: "#0b1c30", muted: "#414849", line: "#e2e8f0", bg: "#eff4ff", red: "#ba1a1a" };
const SERIF = "Newsreader,Georgia,'Times New Roman',serif";
const SANS = "Inter,Arial,Helvetica,sans-serif";
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Horário de Belém/São Paulo (UTC-3, sem horário de verão)
const agora = () => { const d = new Date(Date.now() - 3 * 3600_000); return { hora: d.getUTCHours(), hoje: d.toISOString().slice(0, 10), dow: d.getUTCDay() }; };
const fmtMin = (m: number) => { const h = Math.floor(m / 60), r = Math.round(m % 60); return h ? `${h}h${r ? String(r).padStart(2, "0") : ""}` : `${r}min`; };
const fmtData = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const diaLocal = (ts: string) => new Date(Date.parse(ts) - 3 * 3600_000).toISOString().slice(0, 10);

type Resumo = {
  nome: string; hoje: string; revs: { titulo: string; materia: string; cor: string; etapa: number; atrasada: boolean; data: string }[];
  minSemana: number; meta: number; minOntem: number; sequencia: number; diasProva: number | null; alvo: string | null; acerto: number | null; nQuestoes: number;
};

async function montar(userId: string, nome: string): Promise<Resumo> {
  const { hoje, dow } = agora();
  const segunda = new Date(Date.parse(hoje) - ((dow + 6) % 7) * 86400000).toISOString().slice(0, 10);
  const desde = new Date(Date.parse(hoje) - 60 * 86400000).toISOString();
  const [rv, mt, ss, cf, rp] = await Promise.all([
    db.from("dpe_revisoes").select("etapa, data_prevista, dpe_topicos!inner(titulo, materia_id, user_id)").eq("user_id", userId).is("feita_em", null).lte("data_prevista", hoje).order("data_prevista"),
    db.from("dpe_materias").select("id, nome, cor").eq("user_id", userId),
    db.from("dpe_sessoes").select("inicio, minutos_liquidos").eq("user_id", userId).gte("inicio", desde),
    db.from("dpe_config").select("meta_min_semana, data_prova, concurso_alvo").eq("user_id", userId).maybeSingle(),
    db.from("dpe_respostas").select("correta").eq("user_id", userId).gte("created_at", new Date(Date.parse(hoje) - 30 * 86400000).toISOString()),
  ]);
  const mats = new Map((mt.data ?? []).map((m: { id: string; nome: string; cor: string | null }) => [m.id, m]));
  // deno-lint-ignore no-explicit-any
  const revs = (rv.data ?? []).map((r: any) => {
    const m = mats.get(r.dpe_topicos?.materia_id);
    return { titulo: r.dpe_topicos?.titulo ?? "", materia: m?.nome ?? "", cor: m?.cor ?? C.deep, etapa: r.etapa, atrasada: r.data_prevista < hoje, data: r.data_prevista };
  });
  const porDia = new Map<string, number>();
  (ss.data ?? []).forEach((s: { inicio: string; minutos_liquidos: number }) => { const d = diaLocal(s.inicio); porDia.set(d, (porDia.get(d) ?? 0) + s.minutos_liquidos); });
  let minSemana = 0; porDia.forEach((v, d) => { if (d >= segunda) minSemana += v; });
  const ontem = new Date(Date.parse(hoje) - 86400000).toISOString().slice(0, 10);
  let seq = 0; let d = porDia.has(hoje) ? hoje : ontem;
  while (porDia.has(d)) { seq++; d = new Date(Date.parse(d) - 86400000).toISOString().slice(0, 10); }
  const resps = (rp.data ?? []) as { correta: boolean }[];
  const cfg = cf.data as { meta_min_semana: number; data_prova: string | null; concurso_alvo: string | null } | null;
  return {
    nome, hoje, revs, minSemana, meta: cfg?.meta_min_semana ?? 1020, minOntem: porDia.get(ontem) ?? 0, sequencia: seq,
    diasProva: cfg?.data_prova ? Math.round((Date.parse(cfg.data_prova) - Date.parse(hoje)) / 86400000) : null,
    alvo: cfg?.concurso_alvo ?? null, acerto: resps.length ? Math.round((resps.filter((r) => r.correta).length / resps.length) * 100) : null, nQuestoes: resps.length,
  };
}

function htmlEmail(r: Resumo): { assunto: string; html: string } {
  const pct = Math.min(100, Math.round((r.minSemana / r.meta) * 100));
  const atrasadas = r.revs.filter((x) => x.atrasada).length;
  const assunto = r.revs.length
    ? `${r.revs.length} ${r.revs.length === 1 ? "revisão" : "revisões"} para hoje${atrasadas ? ` (${atrasadas} atrasada${atrasadas > 1 ? "s" : ""})` : ""} · DPE Estudos`
    : `Seu dia de estudos · ${pct}% da meta da semana · DPE Estudos`;
  const kpi = (rot: string, val: string, nota: string) => `<td width="33%" valign="top" style="padding:0 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid ${C.line};border-radius:12px"><tr><td style="padding:14px 14px 12px">
    <div style="font-family:${SANS};font-size:11px;color:${C.muted};text-transform:uppercase;letter-spacing:.06em">${rot}</div>
    <div style="font-family:${SERIF};font-size:24px;color:${C.text};margin-top:4px">${val}</div>
    <div style="font-family:${SANS};font-size:11px;color:${C.muted};margin-top:2px">${nota}</div></td></tr></table></td>`;
  const lista = r.revs.slice(0, 12).map((x) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${C.line}">
      <div style="font-family:${SANS};font-size:14px;font-weight:600;color:${C.text}">${esc(x.titulo)}</div>
      <div style="margin-top:5px;font-family:${SANS};font-size:11px">
        <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:${esc(x.cor)}1f;color:${esc(x.cor)};font-weight:700">${esc(x.materia)}</span>
        <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:${C.bg};color:${C.muted};font-weight:600">revisão de ${x.etapa} ${x.etapa === 1 ? "dia" : "dias"}</span>
        ${x.atrasada ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;background:#fdecec;color:${C.red};font-weight:700">atrasada desde ${fmtData(x.data)}</span>` : ""}
      </div></td></tr>`).join("");
  const mais = r.revs.length > 12 ? `<p style="font-family:${SANS};font-size:12px;color:${C.muted};margin:10px 0 0">+ ${r.revs.length - 12} revisões no app</p>` : "";
  const blocoRevs = r.revs.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lista}</table>${mais}`
    : `<p style="font-family:${SANS};font-size:14px;color:${C.muted};margin:0">Nenhuma revisão pendente hoje. Aproveite para avançar no ciclo.</p>`;
  const faixa = r.diasProva !== null ? `<span style="font-size:40px">${r.diasProva}</span> dias <span style="color:rgba(255,255,255,.7);font-size:22px">para a prova</span>` : `<span style="font-size:30px">Rumo à aprovação</span>`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Newsreader:wght@400;500&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:${C.bg}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};padding:24px 10px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
  <tr><td style="background:${C.navy};background-image:linear-gradient(110deg,${C.navy} 0%,${C.deep} 65%,${C.accent} 100%);border-radius:18px;padding:26px 28px;color:#ffffff">
    <div style="font-family:${SANS};font-size:11px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#62fae3">⚖ DPE Estudos${r.alvo ? ` · ${esc(r.alvo)}` : ""}</div>
    <div style="font-family:${SERIF};font-size:26px;margin-top:10px">Bom dia${r.nome ? `, ${esc(r.nome)}` : ""}</div>
    <div style="font-family:${SERIF};margin-top:6px;line-height:1.1">${faixa}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px"><tr><td style="font-family:${SANS};font-size:12px;color:rgba(255,255,255,.8);padding-bottom:6px">Meta da semana: <b style="color:#fff">${fmtMin(r.minSemana)}</b> de ${fmtMin(r.meta)} (${pct}%)</td></tr>
      <tr><td style="background:rgba(255,255,255,.2);border-radius:999px;height:8px;line-height:8px;font-size:0"><div style="width:${Math.max(pct, 2)}%;background:#62fae3;height:8px;border-radius:999px"></div></td></tr></table>
  </td></tr>
  <tr><td style="padding:16px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 -6px"><tr>
    ${kpi("Ontem", fmtMin(r.minOntem), "horas líquidas")}
    ${kpi("Sequência", `${r.sequencia} ${r.sequencia === 1 ? "dia" : "dias"}`, "seguidos estudando")}
    ${kpi("Acerto", r.acerto === null ? "—" : `${r.acerto}%`, r.acerto === null ? "sem questões em 30 dias" : `${r.nQuestoes} questões em 30 dias`)}
  </tr></table></td></tr>
  <tr><td style="padding-top:16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid ${C.line};border-radius:16px"><tr><td style="padding:22px 24px">
    <div style="font-family:${SERIF};font-size:22px;color:${C.text};margin-bottom:8px">Revisões de hoje${r.revs.length ? ` <span style="font-family:${SANS};font-size:12px;color:${C.muted}">(${r.revs.length})</span>` : ""}</div>
    ${blocoRevs}
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:20px"><tr><td style="background:${C.navy};border-radius:10px">
      <a href="${APP}" style="display:inline-block;padding:12px 22px;font-family:${SANS};font-size:14px;font-weight:600;color:#ffffff;text-decoration:none"><span style="color:${C.accent}">▶</span>&nbsp; Abrir o DPE Estudos</a>
    </td></tr></table>
  </td></tr></table></td></tr>
  <tr><td style="padding:16px 8px;font-family:${SANS};font-size:11px;color:${C.muted};text-align:center;line-height:1.5">
    Resumo diário automático. Mude o horário ou desligue em <a href="${APP}/config" style="color:${C.deep}">Ajustes → Avisos</a>.
  </td></tr>
</table></td></tr></table></body></html>`;
  return { assunto, html };
}

function textoTelegram(r: Resumo): string {
  const pct = Math.min(100, Math.round((r.minSemana / r.meta) * 100));
  const linhas = [`<b>⚖ DPE Estudos</b> · bom dia${r.nome ? `, ${esc(r.nome)}` : ""}!`, ""];
  if (r.diasProva !== null) linhas.push(`📅 <b>${r.diasProva} dias</b> para a prova`);
  linhas.push(`⏱ Semana: <b>${fmtMin(r.minSemana)}</b> de ${fmtMin(r.meta)} (${pct}%) · ontem ${fmtMin(r.minOntem)}`);
  linhas.push(`🔥 Sequência: ${r.sequencia} ${r.sequencia === 1 ? "dia" : "dias"}${r.acerto !== null ? ` · 🎯 acerto ${r.acerto}%` : ""}`);
  linhas.push("");
  if (r.revs.length) {
    linhas.push(`<b>Revisões de hoje (${r.revs.length})</b>`);
    r.revs.slice(0, 15).forEach((x) => linhas.push(`${x.atrasada ? "🔴" : "▫️"} ${esc(x.titulo)} <i>(${esc(x.materia)}, ${x.etapa}d)</i>`));
    if (r.revs.length > 15) linhas.push(`… e mais ${r.revs.length - 15}`);
  } else linhas.push("✅ Nenhuma revisão pendente hoje.");
  return linhas.join("\n");
}

async function brevo(to: string, assunto: string, html: string) {
  if (!BREVO_API_KEY || !BREVO_SENDER_EMAIL) return { ok: false, erro: "Brevo sem chave/remetente" };
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: { "api-key": BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ sender: { email: BREVO_SENDER_EMAIL, name: "DPE Estudos" }, to: [{ email: to }], subject: assunto, htmlContent: html }),
  });
  return r.ok ? { ok: true } : { ok: false, erro: `Brevo ${r.status}: ${(await r.text()).slice(0, 200)}` };
}

async function tg(metodo: string, corpo: Record<string, unknown>) {
  if (!TG) return { ok: false, description: "sem token" };
  const r = await fetch(`https://api.telegram.org/bot${TG}/${metodo}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  return await r.json();
}

async function sincronizarTelegram(): Promise<number> {
  if (!TG) return 0;
  const { data: est } = await db.from("dpe_sistema").select("valor").eq("chave", "tg_offset").maybeSingle();
  const offset = Number(est?.valor ?? 0);
  const up = await tg("getUpdates", { offset: offset || undefined, timeout: 0, allowed_updates: ["message"] });
  if (!up.ok) return 0;
  let vinculados = 0, ultimo = offset - 1;
  for (const u of up.result as { update_id: number; message?: { text?: string; chat: { id: number }; from?: { first_name?: string; username?: string } } }[]) {
    ultimo = Math.max(ultimo, u.update_id);
    const m = u.message; if (!m?.text) continue;
    const cod = m.text.trim().match(/^(?:\/start\s+)?([A-Z0-9]{8})$/i)?.[1]?.toUpperCase();
    if (!cod) {
      if (m.text.startsWith("/start")) await tg("sendMessage", { chat_id: m.chat.id, text: "Olá! Para receber os avisos, abra o DPE Estudos em Ajustes → Avisos e toque em “Vincular Telegram”." });
      continue;
    }
    const { data: a } = await db.from("dpe_avisos").select("user_id").eq("telegram_codigo", cod).gt("telegram_codigo_expira", new Date().toISOString()).maybeSingle();
    if (!a) { await tg("sendMessage", { chat_id: m.chat.id, text: "Código inválido ou vencido. Gere outro no app." }); continue; }
    await db.from("dpe_avisos").update({ telegram_chat_id: m.chat.id, telegram_nome: m.from?.username ? `@${m.from.username}` : m.from?.first_name ?? null, telegram_codigo: null, telegram_codigo_expira: null, telegram: true, updated_at: new Date().toISOString() }).eq("user_id", a.user_id);
    await tg("sendMessage", { chat_id: m.chat.id, text: "✅ Pronto! Você vai receber aqui o resumo diário do DPE Estudos." });
    vinculados++;
  }
  if (ultimo >= offset) await db.from("dpe_sistema").upsert({ chave: "tg_offset", valor: String(ultimo + 1), updated_at: new Date().toISOString() });
  return vinculados;
}

type Pref = { user_id: string; email: boolean; telegram: boolean; hora: number; telegram_chat_id: number | null; ultimo_envio: string | null };

async function enviarPara(p: Pref) {
  const { data: u } = await db.auth.admin.getUserById(p.user_id);
  const user = u?.user; if (!user?.email) return { email: false, telegram: false, erro: "usuário sem e-mail" };
  const meta = (user.user_metadata ?? {}) as Record<string, string>;
  const bruto = meta.nome || meta.full_name || meta.name || user.email.split("@")[0].replace(/[._\d]+/g, " ").trim();
  const nome = (bruto.split(" ")[0] || "").replace(/^./, (c) => c.toUpperCase());
  const r = await montar(p.user_id, nome);
  const res = { email: false, telegram: false, erro: "" };
  if (p.email) { const { assunto, html } = htmlEmail(r); const e = await brevo(user.email, assunto, html); res.email = e.ok; if (!e.ok) res.erro = e.erro ?? ""; }
  if (p.telegram && p.telegram_chat_id && TG) {
    const t = await tg("sendMessage", { chat_id: p.telegram_chat_id, text: textoTelegram(r), parse_mode: "HTML", disable_web_page_preview: true, reply_markup: { inline_keyboard: [[{ text: "Abrir o DPE Estudos", url: APP }]] } });
    res.telegram = !!t.ok;
    if (!t.ok && t.error_code === 403) await db.from("dpe_avisos").update({ telegram_chat_id: null, telegram_nome: null }).eq("user_id", p.user_id);
  }
  return res;
}

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  const corpo = await req.json().catch(() => ({})) as { acao?: string };
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");

  if (corpo.acao) {
    const { data, error } = await db.auth.getUser(jwt);
    if (error || !data.user) return json({ erro: "Entre na sua conta." }, 401);
    const uid = data.user.id;
    if (corpo.acao === "bot") {
      if (!TG) return json({ bot: null });
      const me = await tg("getMe", {});
      return json({ bot: me.ok ? me.result.username : null });
    }
    if (corpo.acao === "sincronizar") return json({ vinculados: await sincronizarTelegram() });
    if (corpo.acao === "teste") {
      const { data: p } = await db.from("dpe_avisos").select("*").eq("user_id", uid).maybeSingle();
      const pref: Pref = p ?? { user_id: uid, email: true, telegram: true, hora: 7, telegram_chat_id: null, ultimo_envio: null };
      return json({ versao: VERSAO, ...(await enviarPara({ ...pref, email: true, telegram: true })) });
    }
    return json({ erro: "ação desconhecida" }, 400);
  }

  // Execução agendada
  await sincronizarTelegram();
  const { hora, hoje } = agora();
  const [{ data: cfgs }, { data: prefs }] = await Promise.all([
    db.from("dpe_config").select("user_id"),
    db.from("dpe_avisos").select("user_id, email, telegram, hora, telegram_chat_id, ultimo_envio"),
  ]);
  const mapa = new Map((prefs ?? []).map((p: Pref) => [p.user_id, p]));
  let enviados = 0;
  for (const { user_id } of (cfgs ?? []) as { user_id: string }[]) {
    const p: Pref = mapa.get(user_id) ?? { user_id, email: true, telegram: true, hora: 7, telegram_chat_id: null, ultimo_envio: null };
    if (hora < p.hora || p.ultimo_envio === hoje) continue;
    if (!p.email && !(p.telegram && p.telegram_chat_id)) continue;
    await db.from("dpe_avisos").upsert({ user_id, ultimo_envio: hoje, updated_at: new Date().toISOString() });
    const r = await enviarPara(p);
    if (r.email || r.telegram) enviados++;
  }
  return json({ versao: VERSAO, hora, enviados });
});
