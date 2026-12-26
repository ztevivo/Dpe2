"use client";
import { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useConfig } from "@/lib/useDados";
import { CONCURSOS, BANCAS, FUNIL, DOC_PESQUISA, bancaDoAlvo } from "@/lib/concursos";
import Icon from "@/components/Icon";

const fmt = (n?: number) => (n == null ? "—" : n.toLocaleString("pt-BR"));
const COR_BANCA: Record<string, string> = { FCC: "bg-indigo-50 text-indigo-700", FGV: "bg-amber-50 text-amber-800", Cebraspe: "bg-emerald-50 text-emerald-700", Fundatec: "bg-sky-50 text-sky-700", Fundep: "bg-rose-50 text-rose-700" };

export default function Concursos() {
  const { config, recarregar } = useConfig();
  const [filtro, setFiltro] = useState("todos");
  const lista = useMemo(() => CONCURSOS.filter((c) => filtro === "todos" || (filtro === "em_curso" ? c.status === "em_curso" : c.banca === filtro)), [filtro]);
  const alvo = config?.concurso_alvo ?? "";
  const bancaAlvo = bancaDoAlvo(alvo);

  async function definirAlvo(v: string) {
    if (!config) return;
    await supabase.from("dpe_config").update({ concurso_alvo: v || null }).eq("user_id", config.user_id);
    recarregar();
  }

  return (
    <div>
      <h1 className="h1 flex items-center gap-2"><Icon name="account_balance" className="text-[26px] text-on-surface-variant" />Concursos</h1>
      <p className="sub">27 concursos de defensor de 2021 a 2026: bancas, notas de corte e funil. <a className="text-accent-deep underline" href={DOC_PESQUISA} target="_blank" rel="noreferrer">Ver pesquisa completa com fontes</a></p>

      <section className="card mb-6 grid gap-4 md:grid-cols-[1fr_auto] items-center">
        <div>
          <div className="label">Meu concurso-alvo</div>
          <select className="input max-w-md" value={alvo} onChange={(e) => definirAlvo(e.target.value)}>
            <option value="">Escolher…</option>
            {CONCURSOS.filter((c) => c.status === "em_curso").map((c) => <option key={c.orgao + c.ano} value={`${c.orgao} ${c.ano}`}>{c.orgao} {c.ano} · {c.banca} (em curso)</option>)}
            <optgroup label="Encerrados (para referência)">
              {CONCURSOS.filter((c) => c.status !== "em_curso").map((c) => <option key={c.orgao + c.ano} value={`${c.orgao} ${c.ano}`}>{c.orgao} {c.ano} · {c.banca}</option>)}
            </optgroup>
          </select>
        </div>
        {bancaAlvo && (
          <div className="rounded-xl bg-primary-soft px-5 py-3 text-sm">
            <div className="text-on-surface-variant">Sua meta de acertos nas questões</div>
            <div className="font-display text-3xl font-semibold text-accent-deep num">{bancaAlvo.meta}%</div>
            <div className="text-xs text-on-surface-variant">corte médio {bancaAlvo.nome}: {bancaAlvo.corteRecente} + margem</div>
          </div>
        )}
      </section>

      <h2 className="h2 mb-3">Bancas</h2>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 mb-8">
        {BANCAS.map((b) => (
          <div key={b.nome} className="card">
            <div className="flex justify-between items-start">
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${COR_BANCA[b.nome]}`}>{b.nome}</span>
              <span className="text-xs text-on-surface-variant">{b.concursos} {b.concursos === 1 ? "concurso" : "concursos"}</span>
            </div>
            <div className="mt-4 flex gap-6">
              <div><div className="text-xs text-on-surface-variant">Corte recente</div><div className="font-display text-2xl font-bold num">{b.corteRecente}</div></div>
              <div><div className="text-xs text-on-surface-variant">Histórico 2012–19</div><div className="font-display text-2xl font-bold num text-on-surface-variant">{b.corteHistorico}</div></div>
            </div>
            <div className="text-sm text-on-surface-variant mt-3">{b.formato}</div>
          </div>
        ))}
      </div>

      <h2 className="h2 mb-3">Funil: quem passa em cada fase</h2>
      <section className="card mb-8 space-y-4">
        {FUNIL.map((f) => {
          const pObj = (f.objetiva / f.inscritos) * 100, pVaga = (f.vagas / f.inscritos) * 100;
          return (
            <div key={f.nome}>
              <div className="flex justify-between text-sm mb-1.5"><span className="font-medium">{f.nome}</span><span className="text-on-surface-variant num">{fmt(f.inscritos)} inscritos</span></div>
              <div className="h-3 rounded-full bg-surface-low overflow-hidden flex">
                <div className="h-full bg-primary-container" style={{ width: `${Math.max(pObj, 1)}%` }} />
              </div>
              <div className="flex gap-4 text-xs text-on-surface-variant mt-1 num">
                <span><b className="text-accent-deep">{pObj.toFixed(1)}%</b> passam da objetiva ({fmt(f.objetiva)})</span>
                <span><b className="text-on-surface">{pVaga.toFixed(2)}%</b> por vaga imediata ({f.vagas})</span>
              </div>
            </div>
          );
        })}
        <p className="text-xs text-on-surface-variant">As defensorias costumam nomear além das vagas imediatas, então a chance real é maior que a última taxa.</p>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="h2">Catálogo</h2>
        <div className="flex flex-wrap gap-2">
          {[["todos", "Todos"], ["em_curso", "Em andamento"], ["FCC", "FCC"], ["FGV", "FGV"], ["Cebraspe", "Cebraspe"]].map(([k, v]) => (
            <button key={k} className={`chip ${filtro === k ? "chip-on" : "chip-off"}`} onClick={() => setFiltro(k)}>{v}</button>
          ))}
        </div>
      </div>
      <section className="card p-0 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-low text-xs text-on-surface-variant text-left">
            <tr>{["Concurso", "Banca", "Vagas", "Inscritos", "Corte objetiva", "Passaram da objetiva", "Fases seguintes"].map((h) => <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {lista.map((c) => (
              <tr key={c.orgao + c.ano} className={`hover:bg-surface ${alvo === `${c.orgao} ${c.ano}` ? "bg-primary-soft" : ""}`}>
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="font-medium">{c.orgao} <span className="text-on-surface-variant font-normal">{c.ano}</span></div>
                  {c.status === "em_curso" && <span className="text-[11px] font-semibold text-accent-deep inline-flex items-center gap-1"><Icon name="radio_button_checked" className="text-[12px]" />em andamento</span>}
                </td>
                <td className="px-4 py-3"><span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${COR_BANCA[c.banca] ?? "bg-surface-low text-on-surface-variant"}`}>{c.banca}</span></td>
                <td className="px-4 py-3 num">{fmt(c.vagas)}</td>
                <td className="px-4 py-3 num">{fmt(c.inscritos)}</td>
                <td className="px-4 py-3 num whitespace-nowrap">{c.corte ? <>{String(c.corte).replace(".", ",")}% {c.corteTipo !== "real" && <span className="text-xs text-on-surface-variant">({c.corteTipo})</span>}</> : "—"}</td>
                <td className="px-4 py-3 text-on-surface-variant">{c.passaramObjetiva ?? "—"}</td>
                <td className="px-4 py-3 text-on-surface-variant">{c.seguintes ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="text-xs text-on-surface-variant mt-3">“regra” é o mínimo do edital, não o corte real. “estimado” foi lido em parte do resultado oficial. Levantamento de 16/12/2026.</p>
    </div>
  );
}
