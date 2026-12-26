// dpe-telegram — bot do DPE Estudos (webhook). Responde na hora aos comandos e vincula contas pelo código de Ajustes.
// Segredos: TELEGRAM_BOT_TOKEN_DPE (bot), GEMINI_API_KEY (explicação por IA, opcional).
// Chamada sem update do Telegram (ex.: chamar_funcao_agendada('dpe-telegram')) só (re)configura webhook e menu de comandos.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const db = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const TG = (Deno.env.get("TELEGRAM_BOT_TOKEN_DPE") ?? "").trim();
const GEMINI = (Deno.env.get("GEMINI_API_KEY") ?? "").trim();
const APP = (Deno.env.get("APP_URL_DPE") ?? "http://localhost:3000").replace(/\/$/, "");
const LETRAS = ["A", "B", "C", "D", "E"];

const COMANDOS = [
  ["hoje", "Resumo do dia"],
  ["revisoes", "Revisões de hoje (com botão Feita)"],
  ["aulas", "Próximas aulas do CEI"],
  ["questao", "Questão para treinar (ex.: /questao penal)"],
  ["horas", "Horas estudadas: hoje, semana e meta"],
  ["estudei", "Registrar estudo (ex.: /estudei 50 penal)"],
  ["desempenho", "Taxa de acerto e pontos fracos"],
  ["erros", "Caderno de erros para revisar"],
  ["prova", "Contagem para a prova"],
  ["ajuda", "Lista de comandos"],
];

// ---------- utilidades ----------
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const corta = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const local = () => new Date(Date.now() - 3 * 3600_000); // Belém / São Paulo
const hojeISO = () => local().toISOString().slice(0, 10);
const diaLocal = (ts: string) => new Date(Date.parse(ts) - 3 * 3600_000).toISOString().slice(0, 10);
const somaDias = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);
const fmtMin = (m: number) => { const h = Math.floor(m / 60), r = Math.round(m % 60); return h ? `${h}h${r ? String(r).padStart(2, "0") : ""}` : `${r}min`; };
const fmtData = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
const barra = (p: number) => "▰".repeat(Math.round(Math.min(100, p) / 10)) + "▱".repeat(10 - Math.round(Math.min(100, p) / 10));
const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

async function tg(metodo: string, corpo: Record<string, unknown>) {
  const r = await fetch(`https://api.telegram.org/bot${TG}/${metodo}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  return await r.json().catch(() => ({ ok: false }));
}
type Teclado = { text: string; callback_data?: string; url?: string }[][];
const enviar = (chat: number, texto: string, teclado?: Teclado) =>
  tg("sendMessage", { chat_id: chat, text: texto, parse_mode: "HTML", disable_web_page_preview: true, ...(teclado ? { reply_markup: { inline_keyboard: teclado } } : {}) });

async function segredoWebhook(): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("dpe-webhook:" + TG)));
  return Array.from(h).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 48);
}

// ---------- dados ----------
async function minutosPorDia(uid: string, desde: string) {
  const { data } = await db.from("dpe_sessoes").select("inicio, minutos_liquidos").eq("user_id", uid).gte("inicio", desde + "T03:00:00Z");
  const m = new Map<string, number>();
  (data ?? []).forEach((s: { inicio: string; minutos_liquidos: number }) => { const d = diaLocal(s.inicio); m.set(d, (m.get(d) ?? 0) + s.minutos_liquidos); });
  return m;
}
async function horas(uid: string) {
  const hoje = hojeISO(); const dow = local().getUTCDay();
  const segunda = somaDias(hoje, -((dow + 6) % 7));
  const [porDia, { data: cfg }] = await Promise.all([minutosPorDia(uid, somaDias(hoje, -90)), db.from("dpe_config").select("meta_min_semana, data_prova, concurso_alvo").eq("user_id", uid).maybeSingle()]);
  let semana = 0; porDia.forEach((v, d) => { if (d >= segunda) semana += v; });
  let seq = 0; let d = porDia.has(hoje) ? hoje : somaDias(hoje, -1);
  while (porDia.has(d)) { seq++; d = somaDias(d, -1); }
  const meta = cfg?.meta_min_semana ?? 1020;
  const diasProva = cfg?.data_prova ? Math.round((Date.parse(cfg.data_prova) - Date.parse(hoje)) / 86400000) : null;
  return { hoje: porDia.get(hoje) ?? 0, ontem: porDia.get(somaDias(hoje, -1)) ?? 0, semana, meta, metaDia: Math.round(meta / 6), seq, diasProva, dataProva: cfg?.data_prova as string | null, alvo: cfg?.concurso_alvo as string | null };
}
async function revisoesHoje(uid: string) {
  const { data } = await db.from("dpe_revisoes").select("id, etapa, data_prevista, dpe_topicos!inner(titulo, materia_id)").eq("user_id", uid).is("feita_em", null).lte("data_prevista", hojeISO()).order("data_prevista").limit(30);
  const { data: mats } = await db.from("dpe_materias").select("id, nome").eq("user_id", uid);
  const nome = new Map((mats ?? []).map((m: { id: string; nome: string }) => [m.id, m.nome]));
  // deno-lint-ignore no-explicit-any
  return (data ?? []).map((r: any) => ({ id: r.id as string, etapa: r.etapa as number, data: r.data_prevista as string, titulo: r.dpe_topicos?.titulo as string, materia: nome.get(r.dpe_topicos?.materia_id) ?? "" }));
}
async function proximasAulas(uid: string, n: number) {
  const { data: cursos } = await db.from("dpe_cei_cursos").select("id, nome, onda, ordem_plano").not("onda", "is", null).order("onda").order("ordem_plano");
  const ids = (cursos ?? []).map((c: { id: string }) => c.id);
  if (!ids.length) return [];
  const [{ data: aulas }, { data: feitas }] = await Promise.all([
    db.from("dpe_cei_aulas").select("id, curso_id, ordem, titulo, duracao_min, url").in("curso_id", ids).order("ordem").limit(5000),
    db.from("dpe_cei_feitas").select("aula_id").eq("user_id", uid).limit(5000),
  ]);
  const ok = new Set((feitas ?? []).map((f: { aula_id: string }) => f.aula_id));
  const porCurso = new Map<string, { id: string; ordem: number; titulo: string; duracao_min: number | null; url: string | null }[]>();
  (aulas ?? []).forEach((a: { id: string; curso_id: string; ordem: number; titulo: string; duracao_min: number | null; url: string | null }) => { if (!ok.has(a.id)) { const l = porCurso.get(a.curso_id) ?? []; l.push(a); porCurso.set(a.curso_id, l); } });
  const res: { curso: string; ordem: number; titulo: string; min: number; url: string | null }[] = [];
  for (const c of (cursos ?? []) as { id: string; nome: string }[]) {
    for (const a of porCurso.get(c.id) ?? []) { if (res.length >= n) break; res.push({ curso: c.nome, ordem: a.ordem, titulo: a.titulo, min: Number(a.duracao_min ?? 0), url: a.url }); }
    if (res.length >= n) break;
  }
  return res;
}

// ---------- comandos ----------
async function cmdHoje(chat: number, uid: string, nome: string) {
  const [h, revs, aulas, { count: erros }] = await Promise.all([horas(uid), revisoesHoje(uid), proximasAulas(uid, 1), db.from("dpe_erros").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("resolvido", false).lte("revisar_em", hojeISO())]);
  const pctDia = h.metaDia ? Math.round((h.hoje / h.metaDia) * 100) : 0;
  const l = [`<b>⚖ Seu dia${nome ? `, ${esc(nome)}` : ""}</b>`, ""];
  if (h.diasProva !== null) l.push(`📅 <b>${h.diasProva} dias</b> para a prova${h.alvo ? ` (${esc(h.alvo)})` : ""}`);
  l.push(`⏱ Hoje: <b>${fmtMin(h.hoje)}</b> de ${fmtMin(h.metaDia)}  ${barra(pctDia)}`);
  l.push(`🗓 Semana: ${fmtMin(h.semana)} de ${fmtMin(h.meta)} · 🔥 ${h.seq} ${h.seq === 1 ? "dia" : "dias"} seguidos`);
  l.push(`🔁 Revisões: <b>${revs.length}</b>${revs.some((r) => r.data < hojeISO()) ? ` (${revs.filter((r) => r.data < hojeISO()).length} atrasadas)` : ""}`);
  if (erros) l.push(`📕 Caderno de erros: ${erros} para revisar`);
  if (aulas[0]) l.push("", `▶ Próxima aula: <b>${esc(aulas[0].curso)}</b> — aula ${aulas[0].ordem}: ${esc(corta(aulas[0].titulo, 80))}`);
  const t: Teclado = [[{ text: "🔁 Revisões", callback_data: "m:revisoes" }, { text: "▶ Aulas", callback_data: "m:aulas" }, { text: "❓ Questão", callback_data: "m:questao" }]];
  if (aulas[0]?.url) t.push([{ text: "Assistir no CEI", url: aulas[0].url }]);
  await enviar(chat, l.join("\n"), t);
}

async function cmdRevisoes(chat: number, uid: string) {
  const revs = await revisoesHoje(uid);
  if (!revs.length) return enviar(chat, "✅ Nenhuma revisão pendente hoje. Aproveite para avançar no ciclo!");
  const l = [`<b>🔁 Revisões de hoje (${revs.length})</b>`, "Toque no número para marcar como feita.", ""];
  const lista = revs.slice(0, 10);
  lista.forEach((r, i) => l.push(`${i + 1}. ${r.data < hojeISO() ? "🔴" : "▫️"} ${esc(corta(r.titulo, 90))} <i>(${esc(r.materia)}, ${r.etapa}d${r.data < hojeISO() ? `, desde ${fmtData(r.data)}` : ""})</i>`));
  if (revs.length > 10) l.push(`… e mais ${revs.length - 10} no app`);
  const botoes = lista.map((r, i) => ({ text: `✅ ${i + 1}`, callback_data: `r:${r.id}` }));
  const t: Teclado = []; for (let i = 0; i < botoes.length; i += 5) t.push(botoes.slice(i, i + 5));
  t.push([{ text: "Abrir no app", url: `${APP}/topicos` }]);
  await enviar(chat, l.join("\n"), t);
}

async function cmdAulas(chat: number, uid: string) {
  const [aulas, h, { data: cfg }] = await Promise.all([proximasAulas(uid, 6), horas(uid), db.from("dpe_config").select("velocidade_video").eq("user_id", uid).maybeSingle()]);
  if (!aulas.length) return enviar(chat, "🎉 Você concluiu todas as aulas do plano!");
  const vel = Number(cfg?.velocidade_video ?? 1) || 1;
  const l = [`<b>▶ Próximas aulas do CEI</b> <i>(a ${vel}x)</i>`, ""];
  let acum = 0; let cabe = 0;
  aulas.forEach((a, i) => { const m = a.min / vel; acum += m; if (acum <= h.metaDia || i === 0) cabe++; l.push(`${i + 1}. <b>${esc(corta(a.curso, 50))}</b> · aula ${a.ordem}\n    ${esc(corta(a.titulo, 90))} · ${fmtMin(m)}`); });
  l.push("", `Meta de hoje: ${fmtMin(h.metaDia)} → cabem ${cabe} ${cabe === 1 ? "aula" : "aulas"}. Marque como feita na tela Aulas do CEI para gerar as revisões.`);
  const t: Teclado = aulas.slice(0, 3).filter((a) => a.url).map((a, i) => [{ text: `Assistir ${i + 1}: aula ${a.ordem}`, url: a.url! }]);
  t.push([{ text: "Marcar como feita no app", url: `${APP}/cei` }]);
  await enviar(chat, l.join("\n"), t);
}

async function sortearQuestao(uid: string, filtro: string) {
  let q = db.from("dpe_questoes").select("id", { count: "exact", head: true }).or(`user_id.is.null,user_id.eq.${uid}`).eq("anulada", false);
  if (filtro) q = q.ilike("materia", `%${filtro}%`);
  const { count } = await q;
  if (!count) return null;
  const off = Math.floor(Math.random() * count);
  let s = db.from("dpe_questoes").select("*").or(`user_id.is.null,user_id.eq.${uid}`).eq("anulada", false);
  if (filtro) s = s.ilike("materia", `%${filtro}%`);
  const { data } = await s.order("id").range(off, off);
  return data?.[0] ?? null;
}

async function cmdQuestao(chat: number, uid: string, arg: string) {
  const q = await sortearQuestao(uid, arg.trim());
  if (!q) return enviar(chat, arg ? `Não achei questões de “${esc(arg)}”. Tente /questao penal, /questao civil, /questao constitucional…` : "Ainda não há questões no banco.");
  const cab = `<b>❓ ${esc(q.materia ?? "Questão")}</b>${q.prova ? `\n<i>${esc(corta(q.prova, 90))}</i>` : ""}`;
  let corpo = `${cab}\n\n${esc(corta(q.enunciado, 2400))}`;
  let t: Teclado;
  if (q.tipo === "multipla") {
    const alts = (q.alternativas as string[]) ?? [];
    corpo += "\n\n" + alts.map((a, i) => `<b>${LETRAS[i]})</b> ${esc(corta(a, 300))}`).join("\n");
    t = [alts.map((_, i) => ({ text: LETRAS[i], callback_data: `q:${q.id}:${LETRAS[i]}` }))];
  } else t = [[{ text: "✔ Certo", callback_data: `q:${q.id}:C` }, { text: "✖ Errado", callback_data: `q:${q.id}:E` }]];
  await enviar(chat, corta(corpo, 4000), t);
}

async function responder(chat: number, uid: string, qid: string, letra: string, msgId: number) {
  const { data: q } = await db.from("dpe_questoes").select("id, gabarito, tipo, materia, url, alternativas").eq("id", qid).maybeSingle();
  if (!q) return;
  const certa = String(q.gabarito).toUpperCase() === letra;
  await db.from("dpe_respostas").insert({ user_id: uid, questao_id: qid, resposta: letra, correta: certa });
  await tg("editMessageReplyMarkup", { chat_id: chat, message_id: msgId, reply_markup: { inline_keyboard: [] } });
  const nomeL = (x: string) => (q.tipo === "multipla" ? x : x === "C" ? "Certo" : "Errado");
  const l = [certa ? `✅ <b>Acertou!</b> Gabarito: ${nomeL(q.gabarito)}` : `❌ <b>Errou.</b> Você marcou ${nomeL(letra)}; gabarito: <b>${nomeL(q.gabarito)}</b>`];
  if (q.tipo === "multipla" && !certa) { const i = LETRAS.indexOf(String(q.gabarito).toUpperCase()); const alt = (q.alternativas as string[])?.[i]; if (alt) l.push(`<i>${q.gabarito}) ${esc(corta(alt, 300))}</i>`); }
  const t: Teclado = [[{ text: "💡 Explicar com IA", callback_data: `x:${qid}` }, { text: "➡ Outra", callback_data: `n:${semAcento(q.materia ?? "").split(" ")[0].slice(0, 20)}` }]];
  if (q.url) t.push([{ text: "Ver no CEI", url: q.url }]);
  await enviar(chat, l.join("\n"), t);
}

async function cmdHoras(chat: number, uid: string) {
  const h = await horas(uid);
  const pctS = Math.round((h.semana / h.meta) * 100), pctD = h.metaDia ? Math.round((h.hoje / h.metaDia) * 100) : 0;
  await enviar(chat, [
    "<b>⏱ Horas líquidas</b>", "",
    `Hoje: <b>${fmtMin(h.hoje)}</b> de ${fmtMin(h.metaDia)}\n${barra(pctD)} ${pctD}%`,
    `Semana: <b>${fmtMin(h.semana)}</b> de ${fmtMin(h.meta)}\n${barra(pctS)} ${pctS}%`,
    `Ontem: ${fmtMin(h.ontem)} · 🔥 ${h.seq} ${h.seq === 1 ? "dia" : "dias"} seguidos`,
    "", "Para registrar: /estudei 50 penal",
  ].join("\n"));
}

async function cmdEstudei(chat: number, uid: string, arg: string) {
  const m = arg.trim().match(/^(\d+(?:[.,]\d+)?)\s*(h|min|m)?\s*(.*)$/i);
  if (!m) return enviar(chat, "Use assim: <code>/estudei 50 penal</code> (minutos) ou <code>/estudei 1.5h civil</code>.");
  let min = parseFloat(m[1].replace(",", "."));
  if (m[2]?.toLowerCase() === "h" || (!m[2] && min <= 8 && m[1].match(/[.,]/))) min *= 60;
  min = Math.round(min);
  if (min <= 0 || min > 720) return enviar(chat, "Informe entre 1 e 720 minutos.");
  const texto = semAcento(m[3] ?? "");
  const { data: mats } = await db.from("dpe_materias").select("id, nome").eq("user_id", uid).eq("ativo", true);
  const mat = texto ? (mats ?? []).find((x: { nome: string }) => semAcento(x.nome).includes(texto.split(" ")[0])) : undefined;
  const tipo = /quest/.test(texto) ? "questoes" : /revis/.test(texto) ? "revisao" : /aula|video/.test(texto) ? "aula" : /lei|leitura|ler/.test(texto) ? "leitura" : "outro";
  const { error } = await db.from("dpe_sessoes").insert({ user_id: uid, materia_id: mat?.id ?? null, tipo, inicio: new Date(Date.now() - min * 60000).toISOString(), minutos_liquidos: min, nota: "Registrado pelo Telegram" });
  if (error) return enviar(chat, "Não consegui registrar agora. Tente de novo.");
  const h = await horas(uid);
  await enviar(chat, `✅ Registrado: <b>${fmtMin(min)}</b>${mat ? ` de ${esc(mat.nome)}` : ""}.\nHoje: ${fmtMin(h.hoje)} de ${fmtMin(h.metaDia)} · Semana: ${fmtMin(h.semana)} de ${fmtMin(h.meta)}`);
}

async function cmdDesempenho(chat: number, uid: string) {
  const desde = new Date(Date.now() - 30 * 86400000).toISOString();
  const { data } = await db.from("dpe_respostas").select("correta, created_at, dpe_questoes(materia)").eq("user_id", uid).gte("created_at", desde).limit(5000);
  // deno-lint-ignore no-explicit-any
  const rs = (data ?? []) as any[];
  if (!rs.length) return enviar(chat, "Você ainda não respondeu questões nos últimos 30 dias. Comece com /questao 🙂");
  const sete = Date.now() - 7 * 86400000;
  const pct = (l: { correta: boolean }[]) => (l.length ? Math.round((l.filter((r) => r.correta).length / l.length) * 100) : 0);
  const ult7 = rs.filter((r) => Date.parse(r.created_at) >= sete);
  const porMat = new Map<string, { correta: boolean }[]>();
  rs.forEach((r) => { const k = r.dpe_questoes?.materia ?? "Outras"; const l = porMat.get(k) ?? []; l.push(r); porMat.set(k, l); });
  const mats = [...porMat.entries()].filter(([, l]) => l.length >= 3).map(([k, l]) => ({ k, n: l.length, p: pct(l) })).sort((a, b) => a.p - b.p);
  const { data: sim } = await db.from("dpe_tentativas").select("titulo, certas, total, finalizada_em").eq("user_id", uid).eq("tipo", "simulado").not("finalizada_em", "is", null).order("finalizada_em", { ascending: false }).limit(1);
  const l = ["<b>🎯 Desempenho</b>", "", `30 dias: <b>${pct(rs)}%</b> de acerto em ${rs.length} questões`, `7 dias: <b>${pct(ult7)}%</b> em ${ult7.length} questões`];
  if (mats.length) { l.push("", "<b>Pontos fracos</b>"); mats.slice(0, 3).forEach((m) => l.push(`🔻 ${esc(m.k)}: ${m.p}% (${m.n})`)); if (mats.length > 3) { l.push("<b>Pontos fortes</b>"); mats.slice(-2).reverse().forEach((m) => l.push(`🔺 ${esc(m.k)}: ${m.p}% (${m.n})`)); } }
  if (sim?.[0]) l.push("", `Último simulado: ${esc(corta(sim[0].titulo ?? "", 60))} — ${sim[0].certas}/${sim[0].total} (${sim[0].total ? Math.round((sim[0].certas / sim[0].total) * 100) : 0}%) em ${fmtData(diaLocal(sim[0].finalizada_em))}`);
  await enviar(chat, l.join("\n"), [[{ text: "Ver no app", url: `${APP}/desempenho` }]]);
}

async function cmdErros(chat: number, uid: string) {
  const { data, count } = await db.from("dpe_erros").select("enunciado, resposta_certa, revisar_em", { count: "exact" }).eq("user_id", uid).eq("resolvido", false).lte("revisar_em", hojeISO()).order("revisar_em").limit(5);
  if (!count) return enviar(chat, "📕 Nenhum erro para revisar hoje.");
  const l = [`<b>📕 Caderno de erros: ${count} para revisar</b>`, ""];
  (data ?? []).forEach((e: { enunciado: string; resposta_certa: string | null }, i: number) => l.push(`${i + 1}. ${esc(corta(e.enunciado ?? "", 160))}${e.resposta_certa ? `\n    ✔ <tg-spoiler>${esc(corta(e.resposta_certa, 160))}</tg-spoiler>` : ""}`));
  await enviar(chat, l.join("\n"), [[{ text: "Revisar no app", url: `${APP}/erros` }]]);
}

async function cmdProva(chat: number, uid: string) {
  const h = await horas(uid);
  if (!h.dataProva) return enviar(chat, "Defina a data da prova em Ajustes no app.", [[{ text: "Abrir Ajustes", url: `${APP}/config` }]]);
  const semanas = Math.max(0, Math.floor((h.diasProva ?? 0) / 7));
  await enviar(chat, [`<b>📅 ${esc(h.alvo ?? "Prova")}</b>`, "", `Faltam <b>${h.diasProva} dias</b> (${semanas} semanas) — ${fmtData(h.dataProva)}`, `Mantendo a meta de ${fmtMin(h.meta)}/semana: ≈ <b>${Math.round((semanas * h.meta) / 60)} horas</b> até lá.`].join("\n"));
}

function ajuda(chat: number) {
  return enviar(chat, ["<b>⚖ DPE Estudos — comandos</b>", "", ...COMANDOS.map(([c, d]) => `/${c} — ${d}`)].join("\n"));
}

// ---------- IA ----------
const MODELOS = [(Deno.env.get("GEMINI_MODEL") ?? "").trim(), "gemini-3-flash-preview", "gemini-flash-latest", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"].filter(Boolean);
async function explicar(chat: number, qid: string) {
  let { data: c } = await db.from("dpe_explicacoes").select("texto").eq("questao_id", qid).maybeSingle();
  if (!c) {
    if (!GEMINI) return enviar(chat, "A IA ainda não está configurada.");
    await tg("sendChatAction", { chat_id: chat, action: "typing" });
    const { data: q } = await db.from("dpe_questoes").select("*").eq("id", qid).maybeSingle();
    if (!q) return;
    const alts = q.tipo === "multipla" ? (q.alternativas as string[]).map((t, i) => `${LETRAS[i]}) ${t}`).join("\n") : "Julgue o item como CERTO (C) ou ERRADO (E).";
    const prompt = `Você é professor de cursinho para o concurso de Defensor Público estadual, no Brasil. Explique a questão em português, de forma didática e objetiva.\n\nMatéria: ${q.materia ?? ""}\n\nEnunciado:\n${q.enunciado}\n\n${alts}\n\nGabarito oficial: ${q.gabarito}\n\nResponda em Markdown simples, sem saudação, começando direto por "## Resposta", com as seções: ## Resposta, ## Fundamento (lei, súmulas, teses; se não tiver certeza de um número, diga para conferir), ${q.tipo === "multipla" ? "## Alternativas (uma linha por alternativa)" : "## Por que não o contrário"}, ## Visão da Defensoria, ## Para memorizar. Não contradiga o gabarito.`;
    let texto = "", modelo = "";
    for (const m of MODELOS) {
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: "POST", headers: { "x-goog-api-key": GEMINI, "Content-Type": "application/json" }, signal: AbortSignal.timeout(45000), body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 4096 } }) });
        if (!r.ok) continue;
        const j = await r.json();
        // deno-lint-ignore no-explicit-any
        texto = (j.candidates?.[0]?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? "").join("").trim();
        if (texto) { modelo = m; break; }
      } catch { /* tenta o próximo */ }
    }
    if (!texto) return enviar(chat, "A IA não respondeu agora. Tente de novo em instantes.");
    await db.from("dpe_explicacoes").upsert({ questao_id: qid, texto, modelo, created_at: new Date().toISOString() });
    c = { texto };
  }
  const html = esc(c.texto).replace(/^#{1,4}\s*(.+)$/gm, "<b>$1</b>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^\s*[-*]\s+/gm, "• ");
  await enviar(chat, corta("💡 " + html, 3900) + "\n\n<i>Gerada por IA: confira artigos e súmulas.</i>");
}

// ---------- vínculo ----------
async function vincular(chat: number, cod: string, from?: { first_name?: string; username?: string }) {
  const { data: a } = await db.from("dpe_avisos").select("user_id").eq("telegram_codigo", cod).gt("telegram_codigo_expira", new Date().toISOString()).maybeSingle();
  if (!a) return enviar(chat, "Código inválido ou vencido. Gere outro no app em Ajustes → Avisos.");
  await db.from("dpe_avisos").update({ telegram_chat_id: chat, telegram_nome: from?.username ? `@${from.username}` : from?.first_name ?? null, telegram_codigo: null, telegram_codigo_expira: null, telegram: true, updated_at: new Date().toISOString() }).eq("user_id", a.user_id);
  await enviar(chat, "✅ Pronto! Você vai receber aqui o resumo diário do DPE Estudos.");
  await ajuda(chat);
}

async function usuarioDoChat(chat: number) {
  const { data } = await db.from("dpe_avisos").select("user_id").eq("telegram_chat_id", chat).maybeSingle();
  if (!data) return null;
  const { data: u } = await db.auth.admin.getUserById(data.user_id);
  const meta = (u?.user?.user_metadata ?? {}) as Record<string, string>;
  const bruto = meta.nome || meta.full_name || meta.name || (u?.user?.email ?? "").split("@")[0].replace(/[._\d]+/g, " ").trim();
  return { uid: data.user_id as string, nome: (bruto.split(" ")[0] || "").replace(/^./, (c) => c.toUpperCase()) };
}

async function comando(chat: number, uid: string, nome: string, cmd: string, arg: string) {
  switch (cmd) {
    case "hoje": case "start": case "resumo": return cmdHoje(chat, uid, nome);
    case "revisoes": case "revisao": return cmdRevisoes(chat, uid);
    case "aulas": case "aula": case "proxima": return cmdAulas(chat, uid);
    case "questao": case "questoes": case "q": return cmdQuestao(chat, uid, arg);
    case "horas": return cmdHoras(chat, uid);
    case "estudei": return cmdEstudei(chat, uid, arg);
    case "desempenho": return cmdDesempenho(chat, uid);
    case "erros": return cmdErros(chat, uid);
    case "prova": return cmdProva(chat, uid);
    default: return ajuda(chat);
  }
}

// ---------- servidor ----------
type Update = {
  update_id: number;
  message?: { text?: string; chat: { id: number; type: string }; from?: { first_name?: string; username?: string } };
  callback_query?: { id: string; data?: string; message?: { message_id: number; chat: { id: number } } };
};

Deno.serve(async (req) => {
  if (!TG) return new Response("sem token", { status: 503 });
  const segredo = await segredoWebhook();
  const corpo = await req.json().catch(() => ({})) as Update;

  if (!corpo.update_id) {
    // Configuração: aponta o webhook para cá e publica o menu de comandos.
    const w = await tg("setWebhook", { url: `${SUPABASE_URL}/functions/v1/dpe-telegram`, secret_token: segredo, allowed_updates: ["message", "callback_query"], drop_pending_updates: false });
    const c = await tg("setMyCommands", { commands: COMANDOS.map(([command, description]) => ({ command, description })) });
    return new Response(JSON.stringify({ webhook: w.ok, comandos: c.ok, erro: w.description ?? c.description ?? null }), { headers: { "Content-Type": "application/json" } });
  }
  if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== segredo) return new Response("proibido", { status: 401 });

  try {
    if (corpo.callback_query) {
      const cq = corpo.callback_query; const chat = cq.message?.chat.id; const data = cq.data ?? "";
      await tg("answerCallbackQuery", { callback_query_id: cq.id });
      if (!chat) return new Response("ok");
      const u = await usuarioDoChat(chat);
      if (!u) { await enviar(chat, "Vincule sua conta em Ajustes → Avisos no app."); return new Response("ok"); }
      const [tipo, a, b] = data.split(":");
      if (tipo === "q") await responder(chat, u.uid, a, b, cq.message!.message_id);
      else if (tipo === "x") await explicar(chat, a);
      else if (tipo === "n") await cmdQuestao(chat, u.uid, a ?? "");
      else if (tipo === "m") await comando(chat, u.uid, u.nome, a, "");
      else if (tipo === "r") {
        const { data: r } = await db.from("dpe_revisoes").update({ feita_em: hojeISO() }).eq("id", a).eq("user_id", u.uid).is("feita_em", null).select("id, dpe_topicos(titulo)").maybeSingle();
        // deno-lint-ignore no-explicit-any
        await enviar(chat, r ? `✅ Revisão feita: ${esc(corta((r as any).dpe_topicos?.titulo ?? "", 100))}` : "Essa revisão já estava marcada.");
      }
      return new Response("ok");
    }

    const m = corpo.message; if (!m?.text) return new Response("ok");
    const chat = m.chat.id; const texto = m.text.trim();
    const cod = texto.match(/^(?:\/start\s+)?([A-Z0-9]{8})$/i)?.[1];
    if (cod) { await vincular(chat, cod.toUpperCase(), m.from); return new Response("ok"); }
    const u = await usuarioDoChat(chat);
    if (!u) { await enviar(chat, "Olá! Para usar o bot, abra o DPE Estudos em Ajustes → Avisos e toque em “Vincular Telegram”.", [[{ text: "Abrir Ajustes", url: `${APP}/config` }]]); return new Response("ok"); }
    const cm = texto.match(/^\/([a-zA-Zçãéí_]+)(?:@\w+)?\s*([\s\S]*)$/);
    if (cm) await comando(chat, u.uid, u.nome, semAcento(cm[1]), cm[2] ?? "");
    else await ajuda(chat);
  } catch (e) {
    console.error("dpe-telegram", e);
  }
  return new Response("ok");
});
