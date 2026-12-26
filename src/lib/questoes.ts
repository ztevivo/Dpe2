import { supabase, type Questao } from "./supabase";
import { hojeISO } from "./datas";

export const LETRAS = ["A", "B", "C", "D", "E"];
export const opcoesDe = (q: Questao): [string, string][] =>
  q.tipo === "multipla" ? q.alternativas.map((t, i) => [LETRAS[i], t]) : [["C", "Certo"], ["E", "Errado"]];
export const nomeMateria = (q: Questao, materias: { id: string; nome: string }[]) => q.materia ?? materias.find((m) => m.id === q.materia_id)?.nome ?? null;
export const fmtSeg = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}h${String(m).padStart(2, "0")}` : m ? `${m}min${x ? ` ${String(x).padStart(2, "0")}s` : ""}` : `${x}s`; };
export const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export async function todasPaginas<T>(montar: (de: number, ate: number) => PromiseLike<{ data: unknown[] | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += 1000) { const { data } = await montar(de, de + 999); out.push(...((data ?? []) as T[])); if (!data || data.length < 1000) return out; }
}

export async function mandarParaCaderno(q: Questao, materias: { id: string; nome: string }[]) {
  const d = new Date(); d.setDate(d.getDate() + 7);
  const nome = nomeMateria(q, materias);
  const materia_id = q.materia_id ?? materias.find((m) => m.nome.toLowerCase() === (nome ?? "").toLowerCase())?.id ?? null;
  const alt = q.tipo === "multipla" ? ") " + (q.alternativas[LETRAS.indexOf(q.gabarito)] ?? "") : q.gabarito === "C" ? " (Certo)" : " (Errado)";
  return supabase.from("dpe_erros").insert({
    materia_id, enunciado: q.enunciado.slice(0, 2000), banca: [q.banca, q.concurso, q.ano].filter(Boolean).join(" ") || null,
    resposta_certa: `Gabarito: ${q.gabarito}${alt}${q.url ? `\nResolução no CEI: ${q.url}` : ""}${q.comentario ? "\n" + q.comentario : ""}`,
    motivo: "falta_conteudo", revisar_em: hojeISO(d),
  });
}
