"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase, type Questao, type Simulado } from "@/lib/supabase";
import { useMaterias } from "@/lib/useDados";
import { opcoesDe, nomeMateria, fmtSeg } from "@/lib/questoes";
import { agoraMs } from "@/lib/datas";
import Icon from "@/components/Icon";

type Estado = { inicio: number; resp: Record<string, string>; marcadas: string[]; seg: Record<string, number>; atual: number };

export default function Prova() {
  const router = useRouter();
  const { materias } = useMaterias();
  const [id, setId] = useState<string | null>(null);
  const [sim, setSim] = useState<Simulado | null>(null);
  const [qs, setQs] = useState<Questao[]>([]);
  const [st, setSt] = useState<Estado | null>(null);
  const [agora, setAgora] = useState(0);
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const entrou = useRef(0);

  useEffect(() => { setId(new URLSearchParams(window.location.search).get("id")); }, []);
  const chave = id ? `dpe-prova-${id}` : "";

  useEffect(() => {
    if (!id) return;
    (async () => {
      const [s, q] = await Promise.all([
        supabase.from("dpe_simulados").select("*").eq("id", id).single(),
        supabase.from("dpe_simulado_questoes").select("ordem, dpe_questoes(*)").eq("simulado_id", id).order("ordem"),
      ]);
      setSim(s.data as Simulado);
      setQs(((q.data ?? []) as unknown as { dpe_questoes: Questao }[]).map((x) => x.dpe_questoes).filter(Boolean));
      const salvo = localStorage.getItem(`dpe-prova-${id}`);
      setSt(salvo ? JSON.parse(salvo) : { inicio: agoraMs(), resp: {}, marcadas: [], seg: {}, atual: 0 });
      entrou.current = agoraMs();
    })();
  }, [id]);

  useEffect(() => { if (st && chave) localStorage.setItem(chave, JSON.stringify(st)); }, [st, chave]);
  useEffect(() => { const t = setInterval(() => setAgora(agoraMs()), 1000); return () => clearInterval(t); }, []);

  const limite = (sim?.duracao_min ?? 0) * 60;
  const decorrido = st && agora ? Math.max(0, Math.round((agora - st.inicio) / 1000)) : 0;
  const restante = limite ? limite - decorrido : null;

  const ir = useCallback((n: number) => {
    setSt((s) => {
      if (!s) return s;
      const q = qs[s.atual]; const gasto = Math.round((agoraMs() - entrou.current) / 1000); entrou.current = agoraMs();
      return { ...s, atual: Math.max(0, Math.min(qs.length - 1, n)), seg: q ? { ...s.seg, [q.id]: (s.seg[q.id] ?? 0) + gasto } : s.seg };
    });
  }, [qs]);

  const entregar = useCallback(async () => {
    if (!st || !id || enviando) return;
    setEnviando(true);
    const q = qs[st.atual]; const seg = { ...st.seg }; if (q) seg[q.id] = (seg[q.id] ?? 0) + Math.round((agoraMs() - entrou.current) / 1000);
    const resp = qs.filter((x) => st.resp[x.id]);
    const certas = resp.filter((x) => st.resp[x.id] === x.gabarito && !x.anulada).length + qs.filter((x) => x.anulada).length;
    const total = qs.length;
    const { data: t, error } = await supabase.from("dpe_tentativas").insert({
      tipo: "simulado", simulado_id: id, titulo: sim?.nome, iniciada_em: new Date(st.inicio).toISOString(), finalizada_em: new Date().toISOString(),
      segundos: Math.round((agoraMs() - st.inicio) / 1000), total, certas, erradas: resp.length - resp.filter((x) => st.resp[x.id] === x.gabarito).length, em_branco: total - resp.length,
    }).select("id").single();
    if (error || !t) { setEnviando(false); return alert("Não consegui salvar: " + error?.message); }
    if (resp.length) await supabase.from("dpe_respostas").insert(resp.map((x) => ({ questao_id: x.id, resposta: st.resp[x.id], correta: st.resp[x.id] === x.gabarito, segundos: seg[x.id] ?? null, tentativa_id: t.id })));
    localStorage.removeItem(chave);
    router.push(`/desempenho?t=${t.id}`);
  }, [st, id, enviando, qs, sim, chave, router]);

  useEffect(() => { if (restante !== null && restante <= 0 && st && qs.length && !enviando) entregar(); }, [restante, st, qs.length, enviando, entregar]);

  if (!st || !sim) return <p className="text-on-surface-variant">Carregando simulado…</p>;
  if (!qs.length) return <div className="card">Este simulado ainda não tem questões. <Link href="/simulados" className="text-accent underline">Voltar</Link></div>;

  const q = qs[st.atual]; const marcada = st.marcadas.includes(q.id);
  const respondidas = Object.keys(st.resp).length;
  const pouco = restante !== null && restante < 600;

  return (
    <div className="space-y-4">
      <header className="card !py-4 flex flex-wrap items-center gap-3 sticky top-16 z-20">
        <div className="min-w-0 flex-1"><p className="font-semibold text-sm truncate">{sim.nome}</p><p className="text-xs text-on-surface-variant num">{respondidas} de {qs.length} respondidas</p></div>
        <div className={`flex items-center gap-2 font-bold text-xl num ${pouco ? "text-error" : ""}`}><Icon name="timer" className="text-[22px]" />{restante !== null ? fmtRelogio(Math.max(0, restante)) : fmtRelogio(decorrido)}</div>
        <button className="btn" onClick={() => setConfirmar(true)}><Icon name="check" className="text-[18px]" />Entregar</button>
      </header>

      {confirmar && (
        <div className="card border-accent/40 bg-primary-soft/40 flex flex-wrap items-center gap-3">
          <p className="text-sm flex-1">Entregar agora? {qs.length - respondidas > 0 ? <b>{qs.length - respondidas} questões em branco.</b> : "Todas respondidas."}</p>
          <button className="btn-sec" onClick={() => setConfirmar(false)}>Continuar a prova</button>
          <button className="btn" disabled={enviando} onClick={entregar}>{enviando ? "Corrigindo…" : "Sim, entregar"}</button>
        </div>
      )}

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-[1fr_17rem]">
        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="pill bg-accent text-white num">Questão {st.atual + 1}</span>
            <span className="text-xs text-on-surface-variant">{[q.banca, q.concurso, q.ano, nomeMateria(q, materias)].filter(Boolean).join(" • ")}</span>
          </div>
          <p className="whitespace-pre-wrap leading-relaxed text-[15px]">{q.enunciado}</p>
          <div className="mt-5 space-y-2">
            {opcoesDe(q).map(([l, t]) => {
              const sel = st.resp[q.id] === l;
              return (
                <button key={l} onClick={() => setSt({ ...st, resp: sel ? Object.fromEntries(Object.entries(st.resp).filter(([k]) => k !== q.id)) : { ...st.resp, [q.id]: l } })}
                  className={`w-full text-left flex gap-3 rounded-lg border px-4 py-3 text-sm transition-colors ${sel ? "border-accent bg-primary-soft/60" : "border-line hover:bg-surface-low"}`}>
                  <span className={`w-6 h-6 shrink-0 rounded-full grid place-items-center text-xs font-semibold ${sel ? "bg-accent text-white" : "bg-surface-low"}`}>{l}</span><span>{t}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2 mt-5">
            <button className="btn-sec" disabled={st.atual === 0} onClick={() => ir(st.atual - 1)}>Anterior</button>
            <button className={`btn-sec ${marcada ? "!border-amber-400 !bg-amber-50 text-amber-700" : ""}`} onClick={() => setSt({ ...st, marcadas: marcada ? st.marcadas.filter((x) => x !== q.id) : [...st.marcadas, q.id] })}><Icon name="flag" className="text-[16px]" />{marcada ? "Marcada para revisar" : "Marcar para revisar"}</button>
            {st.atual + 1 < qs.length ? <button className="btn ml-auto" onClick={() => ir(st.atual + 1)}>Próxima<Icon name="arrow_forward" className="text-[18px]" /></button>
              : <button className="btn ml-auto" onClick={() => setConfirmar(true)}>Terminar</button>}
          </div>
        </section>
        <aside className="card h-fit">
          <p className="text-sm font-semibold mb-3">Questões</p>
          <div className="grid grid-cols-6 gap-1.5">
            {qs.map((x, i) => (
              <button key={x.id} onClick={() => ir(i)}
                className={`h-8 rounded-md text-xs font-semibold num border ${i === st.atual ? "ring-2 ring-accent/40" : ""} ${st.marcadas.includes(x.id) ? "bg-amber-100 border-amber-300 text-amber-800" : st.resp[x.id] ? "bg-accent text-white border-accent" : "bg-white border-line text-on-surface-variant"}`}>{i + 1}</button>
            ))}
          </div>
          <div className="mt-4 space-y-1 text-xs text-on-surface-variant">
            <p className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-accent" />respondida</p>
            <p className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-amber-200" />marcada para revisar</p>
            <p className="flex items-center gap-2"><span className="w-3 h-3 rounded border border-line" />em branco</p>
          </div>
          <p className="text-xs text-on-surface-variant mt-4">Suas respostas ficam salvas neste aparelho até você entregar.</p>
          {sim.duracao_min && <p className="text-xs text-on-surface-variant mt-1">Tempo da prova: {fmtSeg(sim.duracao_min * 60)}. Ao zerar, entrega sozinha.</p>}
        </aside>
      </div>
    </div>
  );
}

function fmtRelogio(s: number) { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return `${h ? h + ":" : ""}${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`; }
