"use client";
import Icon from "@/components/Icon";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase, type Topico, type Revisao } from "@/lib/supabase";
import { useMaterias } from "@/lib/useDados";
import { STATUS, fmtData, hojeISO } from "@/lib/datas";

const COR: Record<string, string> = { nao_iniciado: "bg-surface-low text-on-surface-variant", em_andamento: "bg-amber-100 text-amber-800", estudado: "bg-sky-100 text-sky-800", dominado: "bg-emerald-100 text-emerald-800" };

export default function Topicos() {
  const { materias } = useMaterias();
  const [topicos, setTopicos] = useState<Topico[]>([]);
  const [revs, setRevs] = useState<Revisao[]>([]);
  const [filtroMat, setFiltroMat] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("");
  const [novoTitulo, setNovoTitulo] = useState("");
  const [novoMat, setNovoMat] = useState("");
  const [novoFonte, setNovoFonte] = useState("");
  const hoje = hojeISO();

  const carregar = useCallback(async () => {
    const [t, r] = await Promise.all([
      supabase.from("dpe_topicos").select("*").order("fonte").order("titulo"),
      supabase.from("dpe_revisoes").select("*").order("data_prevista"),
    ]);
    setTopicos(t.data ?? []); setRevs(r.data ?? []);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const revPorTopico = useMemo(() => {
    const m = new Map<string, Revisao[]>();
    revs.forEach((r) => m.set(r.topico_id, [...(m.get(r.topico_id) ?? []), r]));
    return m;
  }, [revs]);

  const lista = topicos.filter((t) => (!filtroMat || t.materia_id === filtroMat) && (!filtroStatus || t.status === filtroStatus));
  const grupos = materias.map((m) => ({ m, ts: lista.filter((t) => t.materia_id === m.id) })).filter((g) => g.ts.length);
  const total = topicos.length, feitos = topicos.filter((t) => t.status === "estudado" || t.status === "dominado").length;

  async function atualizar(id: string, campos: Partial<Topico>) {
    await supabase.from("dpe_topicos").update(campos).eq("id", id); carregar();
  }

  return (
    <div>
      <h1 className="h1 flex items-center gap-2"><Icon name="folder" className="text-[26px] text-on-surface-variant" />Tópicos e revisões</h1>
      <p className="sub">{feitos} de {total} tópicos estudados. Ao marcar a data do 1º estudo, as revisões de 1, 7 e 30 dias são criadas.</p>

      <div className="flex flex-wrap gap-2 mb-4">
        <select className="input max-w-xs" value={filtroMat} onChange={(e) => setFiltroMat(e.target.value)}>
          <option value="">Todas as matérias</option>
          {materias.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
        <select className="input max-w-[12rem]" value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)}>
          <option value="">Todos os status</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <form className="card mb-6 grid gap-2 sm:grid-cols-[1fr_14rem_10rem_auto]" onSubmit={async (e) => {
        e.preventDefault(); if (!novoTitulo || !novoMat) return;
        await supabase.from("dpe_topicos").insert({ titulo: novoTitulo, materia_id: novoMat, fonte: novoFonte || null });
        setNovoTitulo(""); setNovoFonte(""); carregar();
      }}>
        <input className="input" placeholder="Novo tópico (ex.: Prerrogativas do defensor)" value={novoTitulo} onChange={(e) => setNovoTitulo(e.target.value)} />
        <select className="input" value={novoMat} onChange={(e) => setNovoMat(e.target.value)}>
          <option value="">Matéria…</option>
          {materias.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
        <input className="input" placeholder="Fonte (opcional)" value={novoFonte} onChange={(e) => setNovoFonte(e.target.value)} />
        <button className="btn">Adicionar</button>
      </form>

      <div className="space-y-6">
        {grupos.map(({ m, ts }) => (
          <section key={m.id}>
            <h2 className="font-semibold mb-2 flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: m.cor ?? "#006b5f" }} />{m.nome}</h2>
            <div className="card p-0 divide-y divide-line">
              {ts.map((t) => {
                const rs = revPorTopico.get(t.id) ?? [];
                return (
                  <div key={t.id} className="p-3 flex flex-wrap gap-3 items-center">
                    <div className="flex-1 min-w-[12rem]">
                      <div className="text-sm font-medium">{t.titulo}</div>
                      {t.fonte && <div className="text-xs text-on-surface-variant">{t.fonte}</div>}
                    </div>
                    <div className="flex gap-1">
                      {rs.map((r) => (
                        <button key={r.id} title={`Revisão ${r.etapa}d: ${fmtData(r.data_prevista)}${r.feita_em ? " (feita)" : ""}`}
                          onClick={() => supabase.from("dpe_revisoes").update({ feita_em: r.feita_em ? null : hoje }).eq("id", r.id).then(carregar)}
                          className={`text-xs px-2 py-0.5 rounded-full border num ${r.feita_em ? "bg-emerald-600 text-white border-emerald-600" : r.data_prevista < hoje ? "border-red-400 text-red-600" : r.data_prevista === hoje ? "border-amber-500 text-amber-700" : "border-outline-variant text-on-surface-variant"}`}>
                          {r.etapa}d
                        </button>
                      ))}
                    </div>
                    <input type="date" className="input w-36 py-1" title="Data do 1º estudo" value={t.primeiro_estudo ?? ""} onChange={(e) => atualizar(t.id, { primeiro_estudo: e.target.value || null, ...(e.target.value && t.status === "nao_iniciado" ? { status: "estudado" } : {}) })} />
                    <select className={`text-xs rounded-full px-2 py-1 border-0 ${COR[t.status]}`} value={t.status} onChange={(e) => atualizar(t.id, { status: e.target.value })}>
                      {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        {grupos.length === 0 && <p className="text-sm text-on-surface-variant">Nenhum tópico com esses filtros.</p>}
      </div>
    </div>
  );
}
