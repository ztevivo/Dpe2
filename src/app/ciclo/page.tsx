"use client";
import Icon from "@/components/Icon";
import { useEffect, useMemo, useState } from "react";
import { supabase, type Sessao } from "@/lib/supabase";
import { useMaterias } from "@/lib/useDados";
import { fmtMin, inicioSemana, fmtData, hojeISO } from "@/lib/datas";

export default function Ciclo() {
  const { materias, recarregar } = useMaterias();
  const [sessoes, setSessoes] = useState<Sessao[]>([]);
  const [nova, setNova] = useState("");

  useEffect(() => {
    const d = inicioSemana(); d.setDate(d.getDate() - 7 * 7);
    supabase.from("dpe_sessoes").select("*").gte("inicio", d.toISOString()).then(({ data }) => setSessoes(data ?? []));
  }, []);

  const ini = inicioSemana();
  const feito = useMemo(() => {
    const m = new Map<string, number>();
    sessoes.filter((s) => new Date(s.inicio) >= ini).forEach((s) => s.materia_id && m.set(s.materia_id, (m.get(s.materia_id) ?? 0) + s.minutos_liquidos));
    return m;
  }, [sessoes, ini]);

  const semanas = useMemo(() => Array.from({ length: 8 }, (_, i) => {
    const a = inicioSemana(); a.setDate(a.getDate() - 7 * (7 - i));
    const b = new Date(a); b.setDate(b.getDate() + 7);
    return { ini: a, min: sessoes.filter((s) => { const d = new Date(s.inicio); return d >= a && d < b; }).reduce((x, s) => x + s.minutos_liquidos, 0) };
  }), [sessoes]);
  const maxSem = Math.max(60, ...semanas.map((s) => s.min));
  const totalPlano = materias.filter((m) => m.ativo).reduce((a, m) => a + m.minutos_semana, 0);

  async function atualizar(id: string, campos: object) { await supabase.from("dpe_materias").update(campos).eq("id", id); recarregar(); }

  return (
    <div>
      <h1 className="h1 flex items-center gap-2"><Icon name="autorenew" className="text-[26px] text-on-surface-variant" />Ciclo semanal</h1>
      <p className="sub">Minutos planejados por matéria. Plano atual: {fmtMin(totalPlano)} por semana. Ajuste à sua rotina real.</p>

      <section className="card mb-6">
        <h2 className="h2 mb-4">Últimas 8 semanas</h2>
        <div className="flex items-end gap-2 h-36">
          {semanas.map((s, i) => (
            <div key={i} className="flex-1 flex flex-col items-center justify-end h-full">
              <div className="text-[10px] text-on-surface-variant num mb-1">{s.min ? fmtMin(s.min) : ""}</div>
              <div className={`w-full rounded-t ${i === 7 ? "bg-primary-container" : "bg-primary-container/25"}`} style={{ height: `${(s.min / maxSem) * 100}%`, minHeight: 2 }} />
              <div className="text-[10px] text-on-surface-variant mt-1">{fmtData(hojeISO(s.ini)).slice(0, 5)}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-0 divide-y divide-line">
        {materias.map((m) => {
          const f = feito.get(m.id) ?? 0;
          const falta = Math.max(0, m.minutos_semana - f);
          return (
            <div key={m.id} className={`p-3 flex flex-wrap items-center gap-3 ${m.ativo ? "" : "opacity-50"}`}>
              <input type="color" className="w-6 h-6 rounded" value={m.cor ?? "#006b5f"} onChange={(e) => atualizar(m.id, { cor: e.target.value })} />
              <div className="flex-1 min-w-[10rem]">
                <div className="text-sm font-medium">{m.nome}</div>
                <div className="text-xs text-on-surface-variant num">Feito {fmtMin(f)} · {falta ? `falta ${fmtMin(falta)}` : "meta da semana cumprida ✓"}</div>
              </div>
              <label className="text-xs text-on-surface-variant flex items-center gap-1">
                min/sem
                <input className="input w-20 py-1 num" inputMode="numeric" defaultValue={m.minutos_semana} onBlur={(e) => Number(e.target.value) !== m.minutos_semana && atualizar(m.id, { minutos_semana: Number(e.target.value) || 0 })} />
              </label>
              <button className="btn-sec text-xs" onClick={() => atualizar(m.id, { ativo: !m.ativo })}>{m.ativo ? "Pausar" : "Reativar"}</button>
            </div>
          );
        })}
        <form className="p-3 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (!nova) return; await supabase.from("dpe_materias").insert({ nome: nova }); setNova(""); recarregar(); }}>
          <input className="input" placeholder="Nova matéria" value={nova} onChange={(e) => setNova(e.target.value)} />
          <button className="btn">Adicionar</button>
        </form>
      </section>
    </div>
  );
}
