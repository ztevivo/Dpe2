// dpe-explicar — explicação da questão por IA (Google Gemini). Gera uma vez por questão e guarda em dpe_explicacoes.
// Body: { questao_id, refazer? }. A chave fica no segredo GEMINI_API_KEY; GEMINI_MODEL (opcional) fixa o modelo.
// Sem GEMINI_MODEL, tenta uma lista de modelos e pula os que estão sem cota grátis (429), ocupados (503) ou extintos (404).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const KEY = (Deno.env.get("GEMINI_API_KEY") ?? "").trim();
const BASE = "https://generativelanguage.googleapis.com/v1beta";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", ...cors } });
const LETRAS = ["A", "B", "C", "D", "E"];
const MODELOS = [
  (Deno.env.get("GEMINI_MODEL") ?? "").trim(),
  "gemini-3-flash-preview", "gemini-flash-latest", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest", "gemma-4-31b-it",
].filter(Boolean);
let ultimoBom = "";

async function gerar(prompt: string): Promise<{ texto?: string; modelo?: string; erro?: string }> {
  const ordem = ultimoBom ? [ultimoBom, ...MODELOS.filter((m) => m !== ultimoBom)] : MODELOS;
  let erro = "";
  for (const modelo of ordem) {
    try {
      const r = await fetch(`${BASE}/models/${modelo}:generateContent`, {
        method: "POST", headers: { "x-goog-api-key": KEY, "Content-Type": "application/json" }, signal: AbortSignal.timeout(45000),
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 4096 } }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { erro = `Gemini ${r.status} (${modelo}): ${String(j?.error?.message ?? "").slice(0, 160)}`; if ([400, 401, 403].includes(r.status)) break; continue; }
      // deno-lint-ignore no-explicit-any
      const texto = (j.candidates?.[0]?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? "").join("").trim();
      if (!texto) { erro = `${modelo} não devolveu texto`; continue; }
      ultimoBom = modelo;
      return { texto, modelo };
    } catch (e) { erro = `${modelo}: ${String(e).slice(0, 100)}`; }
  }
  return { erro: erro || "Nenhum modelo respondeu." };
}

function montarPrompt(q: Record<string, unknown>): string {
  const alts = q.tipo === "multipla" ? (q.alternativas as string[]).map((t, i) => `${LETRAS[i]}) ${t}`).join("\n") : "Julgue o item como CERTO (C) ou ERRADO (E).";
  return `Você é professor de cursinho para o concurso de Defensor Público (Defensoria Pública estadual), no Brasil.
Explique a questão abaixo para um aluno, em português do Brasil, de forma didática e objetiva.

Prova: ${q.prova ?? [q.banca, q.concurso, q.ano].filter(Boolean).join(" ")}
Matéria: ${q.materia ?? ""}${q.assunto ? ` — assunto: ${q.assunto}` : ""}

Enunciado:
${q.enunciado}

${alts}

Gabarito oficial: ${q.gabarito}${q.anulada ? " (questão anulada)" : ""}

Responda em Markdown simples, sem saudação nem introdução, começando direto pela seção "## Resposta", com estas seções:
## Resposta
Uma ou duas frases dizendo por que o gabarito ${q.gabarito} está correto.
## Fundamento
A base legal (artigos de lei, súmulas, teses do STF/STJ) e a doutrina relevante. Cite os dispositivos com precisão; se não tiver certeza de um número de artigo ou súmula, diga que é preciso conferir em vez de inventar.
${q.tipo === "multipla" ? "## Alternativas\nUma linha por alternativa (A, B, C…), dizendo se está certa ou errada e por quê." : "## Por que não o contrário\nExplique o erro de quem marcaria a opção oposta."}
## Visão da Defensoria
Se houver, a posição institucional ou garantista que a Defensoria costuma defender sobre o tema (1 a 3 frases).
## Para memorizar
Uma frase curta para revisão.

Não contradiga o gabarito oficial. Se achar que o gabarito é discutível, explique o gabarito e depois aponte a polêmica em uma frase.`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({});
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u, error: eu } = await db.auth.getUser(jwt);
  if (eu || !u.user) return json({ erro: "Entre na sua conta." }, 401);
  const { questao_id, refazer } = await req.json().catch(() => ({})) as { questao_id?: string; refazer?: boolean };
  if (!questao_id) return json({ erro: "questao_id faltando" }, 400);

  const { data: q } = await db.from("dpe_questoes").select("*").eq("id", questao_id).maybeSingle();
  if (!q || (q.user_id && q.user_id !== u.user.id)) return json({ erro: "Questão não encontrada." }, 404);
  if (!refazer) {
    const { data: c } = await db.from("dpe_explicacoes").select("texto, modelo").eq("questao_id", questao_id).maybeSingle();
    if (c) return json({ texto: c.texto, modelo: c.modelo, cache: true });
  }
  if (!KEY) return json({ erro: "A IA ainda não foi configurada (falta a chave GEMINI_API_KEY no Supabase)." }, 503);

  const g = await gerar(montarPrompt(q));
  if (!g.texto) return json({ erro: `A IA não conseguiu responder agora. Tente de novo em instantes. (${g.erro})` }, 502);
  await db.from("dpe_explicacoes").upsert({ questao_id, texto: g.texto, modelo: g.modelo, created_at: new Date().toISOString() });
  return json({ texto: g.texto, modelo: g.modelo, cache: false });
});
