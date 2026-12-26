import { supabase } from "./supabase";
import { MATERIAS, CADERNOS } from "./seed";

export async function importarDadosIniciais() {
  const { data: existentes } = await supabase.from("dpe_materias").select("id,nome");
  const mapa = new Map((existentes ?? []).map((m) => [m.nome, m.id]));
  const novas = MATERIAS.filter(([n]) => !mapa.has(n)).map(([nome, minutos_semana, cor]) => ({ nome, minutos_semana, cor }));
  if (novas.length) {
    const { data, error } = await supabase.from("dpe_materias").insert(novas).select("id,nome");
    if (error) throw error;
    data?.forEach((m) => mapa.set(m.nome, m.id));
  }
  const { data: tops } = await supabase.from("dpe_topicos").select("fonte");
  const ja = new Set((tops ?? []).map((t) => t.fonte));
  const topicos = CADERNOS.filter(([n]) => !ja.has(`CEI caderno ${String(n).padStart(2, "0")}`)).map(([n, mat, titulo]) => ({
    materia_id: mapa.get(mat)!, titulo, fonte: `CEI caderno ${String(n).padStart(2, "0")}`,
  }));
  if (topicos.length) {
    const { error } = await supabase.from("dpe_topicos").insert(topicos);
    if (error) throw error;
  }
}
