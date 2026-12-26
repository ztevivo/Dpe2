"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabase, type Questao, type Tentativa } from "@/lib/supabase";
import { useMaterias } from "@/lib/useDados";
import { todasPaginas, fmtSeg, DIAS, opcoesDe, nomeMateria, mandarParaCaderno } from "@/lib/questoes";
import { hojeISO, fmtData } from "@/lib/datas";
import Icon from "@/components/Icon";
import Explicacao from "@/components/Explicacao";

type R = { id: string; questao_id: string; resposta: string; correta: boolean; segundos: number | null; created_at: string; tentativa_id: string | null; dpe_questoes: { materia: string | null; materia_id: string | null; banca: string | null } | null };
const pct = (c: number, n: number) => (n ? Math.round((c / n) * 100) : 0);
const dataHora = (iso: string) => { const d = new Date(iso); return `${fmtData(hojeISO(d))} · ${DIAS[d.getDay()]} · ${String(d.getHours()).padStart(2, "0")}h${String(d.getMinutes()).padStart(2, "0")}`; };

export default function Desempenho() {
  const [t, setT] = useState<string | null | undefined>(undefined);
  useEffect(() => { setT(new URLSearchParams(window.location.search).get("t")); }, []);
  if (t === undefined) return null;
  return t ? <Detalhe id={t} /> : <Geral />;
}

function Geral() {
  const { materias } = useMaterias();
  const [rs, setRs] = useState<R[]>([]); const [ts, setTs] = useState<Tentativa[]>([]); const [ok, setOk] = useState(false);
  useEffect(() => {
    (async () => {
      const [r, t] = await Promise.all([
        todasPaginas<R>((de, ate) => supabase.from("dpe_respostas").select("id, questao_id, resposta, correta, segundos, created_at, tentativa_id, dpe_questoes(materia, materia_id, banca)").order("created_at").range(de, ate)),
        supabase.from("dpe_tentativas").select("*").gt("total", 0).order("iniciada_em", { ascending: false }).limit(200),
      ]);
      setRs(r); setTs((t.data as Tentativa[]) ?? []); setOk(true);
    })();
  }, []);

  const nomeMat = (r: R) => r.dpe_questoes?.materia ?? materias.find((m) => m.id === r.dpe_questoes?.materia_id)?.nome ?? "Sem matéria";
  const agrupa = (f: (r: R) => string) => {
    const m = new Map<string, { n: number; c: number; s: number }>();
    rs.forEach((r) => { const k = f(r); const x = m.get(k) ?? { n: 0, c: 0, s: 0 }; x.n++; if (r.correta) x.c++; x.s += r.segundos ?? 0; m.set(k, x); });
    return [...m.entries()].map(([k, x]) => ({ k, ...x, p: pct(x.c, x.n) }));
  };
  const porMat = useMemo(() => agrupa(nomeMat).sort((a, b) => a.p - b.p), [rs, materias]); // eslint-disable-line react-hooks/exhaustive-deps
  const porBanca = useMemo(() => agrupa((r) => r.dpe_questoes?.banca ?? "Sem banca").sort((a, b) => b.n - a.n), [rs]); // eslint-disable-line react-hooks/exhaustive-deps
  const porDiaSemana = useMemo(() => { const g = agrupa((r) => String(new Date(r.created_at).getDay())); return [1, 2, 3, 4, 5, 6, 0].map((d) => g.find((x) => x.k === String(d)) ?? { k: String(d), n: 0, c: 0, s: 0, p: 0 }); }, [rs]); // eslint-disable-line react-hooks/exhaustive-deps
  const dias = useMemo(() => {
    const m = new Map<string, { n: number; c: number }>(); rs.forEach((r) => { const d = hojeISO(new Date(r.created_at)); const x = m.get(d) ?? { n: 0, c: 0 }; x.n++; if (r.correta) x.c++; m.set(d, x); });
    const out: { d: string; n: number; c: number }[] = []; const hoje = new Date();
    for (let i = 29; i >= 0; i--) { const d = new Date(hoje); d.setDate(d.getDate() - i); const k = hojeISO(d); out.push({ d: k, ...(m.get(k) ?? { n: 0, c: 0 }) }); }
    return out;
  }, [rs]);
  const total = rs.length, certas = rs.filter((r) => r.correta).length;
  const comTempo = rs.filter((r) => r.segundos != null);
  const tempoMedio = comTempo.length ? Math.round(comTempo.reduce((a, r) => a + (r.segundos ?? 0), 0) / comTempo.length) : 0;
  const maxDia = Math.max(1, ...dias.map((d) => d.n));

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="h1 flex items-center gap-2"><Icon name="trending_up" className="text-[26px] text-on-surface-variant" />Desempenho</h1>
          <p className="text-sm text-on-surface-variant mt-0.5">Tudo o que você respondeu em treinos e simulados, com data, dia e acertos.</p>
        </div>
        <div className="flex gap-2"><Link href="/questoes" className="btn-sec"><Icon name="quiz" className="text-[18px]" />Treinar</Link><Link href="/simulados" className="btn"><Icon name="timer" className="text-[18px]" />Fazer simulado</Link></div>
      </header>

      <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">
        {[
          ["Questões respondidas", String(total), "quiz", "bg-azul"],
          ["Taxa de acerto", total ? `${pct(certas, total)}%` : "—", "task_alt", "bg-verde"],
          ["Tempo médio por questão", tempoMedio ? fmtSeg(tempoMedio) : "—", "schedule", "bg-roxo"],
          ["Simulados feitos", String(ts.filter((x) => x.tipo === "simulado").length), "timer", "bg-ambar"],
        ].map(([r, v, i, c]) => (
          <div key={r} className="card !p-5"><div className="flex justify-between items-start"><p className="text-sm font-semibold">{r}</p><span className={`icone-q !w-9 !h-9 ${c}`}><Icon name={i} className="text-[18px]" /></span></div><p className="metric mt-2">{v}</p></div>
        ))}
      </div>

      {ok && !total && <div className="card text-sm text-on-surface-variant">Ainda não há respostas. Faça um treino ou um simulado e o desempenho aparece aqui.</div>}

      {total > 0 && <>
        <section className="card">
          <div className="flex justify-between items-center mb-4"><h2 className="h2">Últimos 30 dias</h2><span className="text-xs text-on-surface-variant flex gap-3"><span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-500" />certas</span><span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-400" />erradas</span></span></div>
          <div className="flex items-end gap-1 h-40">
            {dias.map((d) => (
              <div key={d.d} className="flex-1 flex flex-col justify-end h-full group relative" title={`${fmtData(d.d)} (${DIAS[new Date(d.d + "T12:00").getDay()]}): ${d.c} certas de ${d.n} (${pct(d.c, d.n)}%)`}>
                <div className="bg-red-400 rounded-t-sm" style={{ height: `${((d.n - d.c) / maxDia) * 100}%` }} />
                <div className={`bg-green-500 ${d.n - d.c ? "" : "rounded-t-sm"}`} style={{ height: `${(d.c / maxDia) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className="flex justify-between text-[10px] text-on-surface-variant mt-1 num"><span>{fmtData(dias[0].d).slice(0, 5)}</span><span>{fmtData(dias[14].d).slice(0, 5)}</span><span>hoje</span></div>
        </section>

        <div className="grid gap-4 grid-cols-1 lg:grid-cols-3">
          <section className="card lg:col-span-2">
            <h2 className="h2 mb-3">Por matéria <span className="text-xs font-normal text-on-surface-variant">(piores primeiro)</span></h2>
            <ul className="space-y-3">{porMat.map((x) => (
              <li key={x.k}><div className="flex justify-between text-sm mb-1"><span>{x.k}</span><span className="num text-on-surface-variant">{x.p}% · {x.c}/{x.n}</span></div>
                <div className="barra"><div className={x.p >= 70 ? "!bg-green-500" : x.p >= 50 ? "!bg-amber-500" : "!bg-red-500"} style={{ width: `${Math.max(x.p, 1)}%` }} /></div></li>))}</ul>
          </section>
          <div className="space-y-4">
            <section className="card">
              <h2 className="h2 mb-3">Por banca</h2>
              <ul className="space-y-2 text-sm">{porBanca.map((x) => <li key={x.k} className="flex justify-between"><span>{x.k}</span><span className="num text-on-surface-variant">{x.p}% · {x.n}</span></li>)}</ul>
            </section>
            <section className="card">
              <h2 className="h2 mb-3">Por dia da semana</h2>
              <ul className="space-y-2 text-sm">{porDiaSemana.map((x) => <li key={x.k} className="flex justify-between"><span className="capitalize">{DIAS[Number(x.k)]}</span><span className="num text-on-surface-variant">{x.n ? `${x.p}% · ${x.n}` : "—"}</span></li>)}</ul>
            </section>
          </div>
        </div>

        <section className="card !p-0">
          <h2 className="h2 p-5 pb-3">Histórico</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-on-surface-variant border-y border-line bg-surface-low/50"><th className="px-5 py-2 font-medium">Data e dia</th><th className="px-3 py-2 font-medium">Atividade</th><th className="px-3 py-2 font-medium text-right">Certas</th><th className="px-3 py-2 font-medium text-right">Erradas</th><th className="px-3 py-2 font-medium text-right">Branco</th><th className="px-3 py-2 font-medium text-right">Acerto</th><th className="px-3 py-2 font-medium text-right">Tempo</th><th /></tr></thead>
              <tbody className="divide-y divide-line">{ts.map((x) => (
                <tr key={x.id} className="hover:bg-surface-low/50">
                  <td className="px-5 py-2.5 whitespace-nowrap num">{dataHora(x.iniciada_em)}</td>
                  <td className="px-3 py-2.5"><span className={`pill mr-2 ${x.tipo === "simulado" ? "bg-primary-soft text-accent" : "bg-surface-low text-on-surface-variant"}`}>{x.tipo === "simulado" ? "Simulado" : "Treino"}</span>{x.titulo}</td>
                  <td className="px-3 py-2.5 text-right num text-green-700">{x.certas}</td><td className="px-3 py-2.5 text-right num text-red-600">{x.erradas}</td><td className="px-3 py-2.5 text-right num">{x.em_branco}</td>
                  <td className="px-3 py-2.5 text-right num font-semibold">{pct(x.certas, x.total)}%</td><td className="px-3 py-2.5 text-right num">{x.segundos ? fmtSeg(x.segundos) : "—"}</td>
                  <td className="px-3 py-2.5"><Link href={`/desempenho?t=${x.id}`} className="text-accent text-xs font-medium whitespace-nowrap">Ver respostas</Link></td>
                </tr>))}</tbody>
            </table>
          </div>
        </section>
      </>}
    </div>
  );
}

function Detalhe({ id }: { id: string }) {
  const { materias } = useMaterias();
  const [t, setT] = useState<Tentativa | null>(null);
  const [qs, setQs] = useState<Questao[]>([]);
  const [rs, setRs] = useState<Map<string, { resposta: string; correta: boolean; segundos: number | null }>>(new Map());
  const [filtro, setFiltro] = useState<"todas" | "erradas" | "certas" | "branco">("todas");
  const [aberta, setAberta] = useState<string | null>(null); const [enviadas, setEnviadas] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      const { data: tt } = await supabase.from("dpe_tentativas").select("*").eq("id", id).single();
      setT(tt as Tentativa);
      const { data: r } = await supabase.from("dpe_respostas").select("questao_id, resposta, correta, segundos").eq("tentativa_id", id);
      setRs(new Map((r ?? []).map((x) => [x.questao_id, x])));
      if (tt?.simulado_id) {
        const { data: q } = await supabase.from("dpe_simulado_questoes").select("ordem, dpe_questoes(*)").eq("simulado_id", tt.simulado_id).order("ordem");
        setQs(((q ?? []) as unknown as { dpe_questoes: Questao }[]).map((x) => x.dpe_questoes).filter(Boolean));
      } else {
        const { data: q } = await supabase.from("dpe_questoes").select("*").in("id", (r ?? []).map((x) => x.questao_id));
        setQs((q as Questao[]) ?? []);
      }
    })();
  }, [id]);

  const porMat = useMemo(() => {
    const m = new Map<string, { n: number; c: number }>();
    qs.forEach((q) => { const k = nomeMateria(q, materias) ?? "Sem matéria"; const x = m.get(k) ?? { n: 0, c: 0 }; x.n++; if (rs.get(q.id)?.correta) x.c++; m.set(k, x); });
    return [...m.entries()].sort((a, b) => pct(a[1].c, a[1].n) - pct(b[1].c, b[1].n));
  }, [qs, rs, materias]);

  if (!t) return <p className="text-on-surface-variant">Carregando…</p>;
  const p = pct(t.certas, t.total);
  const visiveis = qs.filter((q) => { const r = rs.get(q.id); return filtro === "todas" || (filtro === "branco" ? !r : filtro === "certas" ? r?.correta : r && !r.correta); });

  return (
    <div className="space-y-6">
      <Link href="/desempenho" className="text-sm text-on-surface-variant flex items-center gap-1 hover:text-accent">← Desempenho</Link>
      <section className="card">
        <div className="flex flex-col md:flex-row md:items-center gap-5">
          <div className="flex-1">
            <span className={`pill ${t.tipo === "simulado" ? "bg-primary-soft text-accent" : "bg-surface-low text-on-surface-variant"}`}>{t.tipo === "simulado" ? "Simulado" : "Treino"}</span>
            <h1 className="h1 mt-2">{t.titulo}</h1>
            <p className="text-sm text-on-surface-variant mt-1 num">{dataHora(t.iniciada_em)}{t.segundos ? ` · duração ${fmtSeg(t.segundos)}` : ""}</p>
          </div>
          <div className="flex gap-6 text-center">
            <div><p className={`text-4xl font-bold num ${p >= 70 ? "text-green-600" : p >= 50 ? "text-amber-600" : "text-red-600"}`}>{p}%</p><p className="text-xs text-on-surface-variant">acerto</p></div>
            <div><p className="text-2xl font-bold num text-green-700">{t.certas}</p><p className="text-xs text-on-surface-variant">certas</p></div>
            <div><p className="text-2xl font-bold num text-red-600">{t.erradas}</p><p className="text-xs text-on-surface-variant">erradas</p></div>
            <div><p className="text-2xl font-bold num">{t.em_branco}</p><p className="text-xs text-on-surface-variant">em branco</p></div>
          </div>
        </div>
        {porMat.length > 1 && <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 mt-5 pt-5 border-t border-line">{porMat.map(([k, x]) => (
          <div key={k}><div className="flex justify-between text-xs mb-1"><span className="truncate">{k}</span><span className="num text-on-surface-variant">{x.c}/{x.n}</span></div><div className="barra"><div className={pct(x.c, x.n) >= 70 ? "!bg-green-500" : pct(x.c, x.n) >= 50 ? "!bg-amber-500" : "!bg-red-500"} style={{ width: `${Math.max(pct(x.c, x.n), 1)}%` }} /></div></div>))}</div>}
      </section>

      <div className="flex gap-2">{(["todas", "erradas", "certas", "branco"] as const).map((f) => <button key={f} className={`chip ${filtro === f ? "chip-on" : "chip-off"}`} onClick={() => setFiltro(f)}>{f === "branco" ? "Em branco" : f[0].toUpperCase() + f.slice(1)}</button>)}</div>

      <section className="card !p-0 divide-y divide-line">
        {visiveis.map((q) => {
          const r = rs.get(q.id); const n = qs.indexOf(q) + 1; const abre = aberta === q.id;
          return (
            <div key={q.id} className="p-4">
              <button className="w-full text-left flex gap-3 items-start" onClick={() => setAberta(abre ? null : q.id)}>
                <span className={`w-8 h-8 rounded-full grid place-items-center text-xs font-bold shrink-0 num ${!r ? "bg-surface-low text-on-surface-variant" : r.correta ? "bg-green-500 text-white" : "bg-red-500 text-white"}`}>{n}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-on-surface-variant">{[nomeMateria(q, materias), q.banca, q.ano].filter(Boolean).join(" • ")}{r?.segundos ? ` · ${fmtSeg(r.segundos)}` : ""}</p>
                  <p className={`text-sm mt-0.5 ${abre ? "whitespace-pre-wrap" : "line-clamp-2"}`}>{q.enunciado}</p>
                </div>
                <span className="text-xs whitespace-nowrap num">{r ? <>Você: <b className={r.correta ? "text-green-700" : "text-red-600"}>{r.resposta}</b> · </> : <span className="text-on-surface-variant">Em branco · </span>}Gabarito: <b>{q.gabarito}</b></span>
              </button>
              {abre && (
                <div className="ml-11 mt-3 space-y-1.5">
                  {opcoesDe(q).map(([l, tx]) => <div key={l} className={`text-sm rounded-md px-3 py-2 border ${l === q.gabarito ? "border-green-400 bg-green-50" : r?.resposta === l ? "border-red-300 bg-red-50" : "border-line"}`}><b className="mr-2">{l}</b>{tx}</div>)}
                  <div className="flex flex-wrap gap-2 pt-2">
                    {q.url && <a href={q.url} target="_blank" rel="noreferrer" className="btn-sec !py-1.5"><Icon name="open" className="text-[16px]" />Resolução no CEI</a>}
                    {!r?.correta && <button className="btn-sec !py-1.5" disabled={enviadas.has(q.id)} onClick={async () => { await mandarParaCaderno(q, materias); setEnviadas(new Set([...enviadas, q.id])); }}><Icon name="bookmark_add" className="text-[16px]" />{enviadas.has(q.id) ? "No caderno de erros" : "Mandar para o caderno de erros"}</button>}
                  </div>
                  <div className="pt-2"><Explicacao questaoId={q.id} /></div>
                </div>
              )}
            </div>
          );
        })}
        {!visiveis.length && <p className="p-4 text-sm text-on-surface-variant">Nada aqui.</p>}
      </section>
    </div>
  );
}
