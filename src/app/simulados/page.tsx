"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabase, type Simulado, type Tentativa } from "@/lib/supabase";
import { todasPaginas, fmtSeg } from "@/lib/questoes";
import { fmtData } from "@/lib/datas";
import Icon from "@/components/Icon";

export default function Simulados() {
  const router = useRouter();
  const [sims, setSims] = useState<Simulado[]>([]);
  const [nq, setNq] = useState<Map<string, number>>(new Map());
  const [tents, setTents] = useState<Tentativa[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [mats, setMats] = useState<string[]>([]);
  const [novo, setNovo] = useState({ materia: "", qtd: 20, minutos: 60, modo: "novas" });
  const [criando, setCriando] = useState(false); const [msg, setMsg] = useState("");

  useEffect(() => {
    (async () => {
      const [s, sq, t, m] = await Promise.all([
        supabase.from("dpe_simulados").select("*").order("numero", { nullsFirst: false }).order("created_at", { ascending: false }),
        todasPaginas<{ simulado_id: string }>((de, ate) => supabase.from("dpe_simulado_questoes").select("simulado_id").range(de, ate)),
        supabase.from("dpe_tentativas").select("*").eq("tipo", "simulado").order("iniciada_em", { ascending: false }),
        todasPaginas<{ materia: string | null }>((de, ate) => supabase.from("dpe_questoes").select("materia").not("materia", "is", null).range(de, ate)),
      ]);
      setSims((s.data as Simulado[]) ?? []);
      const c = new Map<string, number>(); sq.forEach((x) => c.set(x.simulado_id, (c.get(x.simulado_id) ?? 0) + 1)); setNq(c);
      setTents((t.data as Tentativa[]) ?? []);
      setMats([...new Set(m.map((x) => x.materia!))].sort());
      setCarregado(true);
    })();
  }, []);

  const porSim = useMemo(() => { const m = new Map<string, Tentativa[]>(); tents.forEach((t) => { if (t.simulado_id) { const l = m.get(t.simulado_id) ?? []; l.push(t); m.set(t.simulado_id, l); } }); return m; }, [tents]);

  async function montar() {
    setCriando(true); setMsg("");
    const { data: qs } = await supabase.rpc("dpe_questoes_sortear", { p_materia: novo.materia || null, p_banca: null, p_modo: novo.modo, p_limite: novo.qtd });
    const ids = ((qs as { id: string }[]) ?? []).map((q) => q.id);
    if (!ids.length) { setCriando(false); return setMsg("Nenhuma questão com esses filtros."); }
    const { data: u } = await supabase.auth.getUser();
    const nome = `Simulado personalizado · ${novo.materia || "todas as matérias"} · ${ids.length} questões`;
    const { data: s, error } = await supabase.from("dpe_simulados").insert({ user_id: u.user!.id, nome, duracao_min: novo.minutos }).select("id").single();
    if (error || !s) { setCriando(false); return setMsg("Erro: " + error?.message); }
    await supabase.from("dpe_simulado_questoes").insert(ids.map((questao_id, i) => ({ simulado_id: s.id, questao_id, ordem: i + 1 })));
    router.push(`/simulados/prova?id=${s.id}`);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="h1 flex items-center gap-2"><Icon name="timer" className="text-[26px] text-on-surface-variant" />Simulados</h1>
          <p className="text-sm text-on-surface-variant mt-0.5">Prova com tempo, gabarito no final e desempenho registrado.</p>
        </div>
        <Link href="/desempenho" className="btn-sec"><Icon name="trending_up" className="text-[18px]" />Ver desempenho</Link>
      </header>

      <section className="card">
        <h2 className="h2 mb-3 flex items-center gap-2"><Icon name="settings" className="text-[18px] text-accent" />Montar um simulado</h2>
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <label className="text-sm">Matéria<select className="input mt-1" value={novo.materia} onChange={(e) => setNovo({ ...novo, materia: e.target.value })}><option value="">Todas (prova mista)</option>{mats.map((m) => <option key={m}>{m}</option>)}</select></label>
          <label className="text-sm">Questões<select className="input mt-1" value={novo.qtd} onChange={(e) => setNovo({ ...novo, qtd: Number(e.target.value), minutos: Math.round(Number(e.target.value) * 3) })}>{[10, 20, 40, 60, 80, 100].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <label className="text-sm">Tempo (min)<input className="input mt-1" type="number" min={5} value={novo.minutos} onChange={(e) => setNovo({ ...novo, minutos: Number(e.target.value) })} /></label>
          <label className="text-sm">Quais<select className="input mt-1" value={novo.modo} onChange={(e) => setNovo({ ...novo, modo: e.target.value })}><option value="novas">Nunca respondidas</option><option value="erradas">Que errei</option><option value="todas">Todas</option></select></label>
          <button className="btn" disabled={criando} onClick={montar}><Icon name="play_arrow" className="text-[16px]" />{criando ? "Montando…" : "Começar"}</button>
        </div>
        {msg && <p className="text-sm text-error mt-2">{msg}</p>}
      </section>

      <section>
        <div className="flex items-center justify-between mb-3"><h2 className="h2">Simulados disponíveis</h2><span className="text-xs text-on-surface-variant">{sims.length} simulados</span></div>
        {carregado && !sims.length && <div className="card text-sm text-on-surface-variant">Os simulados do CEI estão sendo importados. Enquanto isso, monte um simulado acima.</div>}
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
          {sims.map((s) => {
            const ts = porSim.get(s.id) ?? []; const melhor = ts.reduce((m, t) => Math.max(m, t.total ? Math.round((t.certas / t.total) * 100) : 0), 0);
            return (
              <div key={s.id} className="card !p-5 flex flex-col">
                <div className="flex items-start gap-3">
                  <span className={`icone-q !w-11 !h-11 ${s.user_id ? "bg-roxo" : "bg-accent"}`}><Icon name="timer" className="text-[22px]" /></span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm leading-snug line-clamp-2">{s.nome}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{[s.banca, s.concurso, s.ano].filter(Boolean).join(" • ") || (s.user_id ? "Personalizado" : "CEI")}</p>
                  </div>
                  {ts.length > 0 && <span className={`pill num ${melhor >= 70 ? "bg-green-100 text-green-700" : "bg-surface-low text-on-surface-variant"}`}>{melhor}%</span>}
                </div>
                <div className="flex gap-4 text-xs text-on-surface-variant mt-3">
                  <span className="flex items-center gap-1"><Icon name="quiz" className="text-[14px]" />{nq.get(s.id) ?? 0} questões</span>
                  {s.duracao_min && <span className="flex items-center gap-1"><Icon name="schedule" className="text-[14px]" />{fmtSeg(s.duracao_min * 60)}</span>}
                  <span className="flex items-center gap-1"><Icon name="check" className="text-[14px]" />{ts.length} {ts.length === 1 ? "vez" : "vezes"}</span>
                </div>
                {ts[0] && <p className="text-xs text-on-surface-variant mt-2">Última: {fmtData(ts[0].iniciada_em)} · {ts[0].certas}/{ts[0].total} certas</p>}
                <div className="flex gap-2 mt-4">
                  <Link href={`/simulados/prova?id=${s.id}`} className="btn-sec flex-1"><Icon name="play_arrow" className="text-[14px]" />{ts.length ? "Refazer" : "Fazer"}</Link>
                  {ts[0] && <Link href={`/desempenho?t=${ts[0].id}`} className="btn-sec flex-1">Resultado</Link>}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
