"use client";
import Icon from "@/components/Icon";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase, type Erro } from "@/lib/supabase";
import { useMaterias } from "@/lib/useDados";
import { MOTIVOS, fmtData, hojeISO } from "@/lib/datas";

const vazio = { materia_id: "", enunciado: "", resposta_certa: "", motivo: "falta_conteudo", banca: "" };

export default function Erros() {
  const { materias } = useMaterias();
  const [erros, setErros] = useState<Erro[]>([]);
  const [f, setF] = useState(vazio);
  const [ver, setVer] = useState<"revisar" | "abertos" | "todos">("revisar");
  const [aberto, setAberto] = useState<string | null>(null);
  const hoje = hojeISO();

  const carregar = useCallback(async () => {
    const { data } = await supabase.from("dpe_erros").select("*").order("created_at", { ascending: false });
    setErros(data ?? []);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const lista = erros.filter((e) => ver === "todos" || (!e.resolvido && (ver === "abertos" || (e.revisar_em ?? "") <= hoje)));
  const porMotivo = useMemo(() => {
    const m = new Map<string, number>(); erros.forEach((e) => e.motivo && m.set(e.motivo, (m.get(e.motivo) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [erros]);
  const nomeMat = (id: string | null) => materias.find((m) => m.id === id)?.nome ?? "—";
  const daqui = (d: number) => { const x = new Date(); x.setDate(x.getDate() + d); return hojeISO(x); };

  return (
    <div>
      <h1 className="h1 flex items-center gap-2"><Icon name="error_outline" className="text-[26px] text-on-surface-variant" />Caderno de erros</h1>
      <p className="sub">Anote cada questão errada. Ela volta para revisão em 7 dias; acertou de novo, marque como resolvida.</p>

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-[1fr_18rem] mb-6">
        <form className="card space-y-2" onSubmit={async (e) => {
          e.preventDefault(); if (!f.enunciado) return;
          await supabase.from("dpe_erros").insert({ ...f, materia_id: f.materia_id || null, resposta_certa: f.resposta_certa || null, banca: f.banca || null, revisar_em: daqui(7) });
          setF({ ...vazio, materia_id: f.materia_id, banca: f.banca }); carregar();
        }}>
          <div className="grid gap-2 sm:grid-cols-3">
            <select className="input" value={f.materia_id} onChange={(e) => setF({ ...f, materia_id: e.target.value })}>
              <option value="">Matéria…</option>
              {materias.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
            <select className="input" value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })}>
              {Object.entries(MOTIVOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input className="input" placeholder="Banca / prova (ex.: FCC DPE-SP 2023)" value={f.banca} onChange={(e) => setF({ ...f, banca: e.target.value })} />
          </div>
          <textarea className="input min-h-20" placeholder="O que caiu / onde errei" value={f.enunciado} onChange={(e) => setF({ ...f, enunciado: e.target.value })} />
          <textarea className="input min-h-16" placeholder="O certo é… (regra, artigo, súmula)" value={f.resposta_certa} onChange={(e) => setF({ ...f, resposta_certa: e.target.value })} />
          <button className="btn">Salvar erro</button>
        </form>
        <div className="card">
          <h2 className="font-semibold mb-2 text-sm">Por que eu erro</h2>
          {porMotivo.length === 0 && <p className="text-sm text-on-surface-variant">Sem dados ainda.</p>}
          <ul className="space-y-1 text-sm">{porMotivo.map(([k, n]) => <li key={k} className="flex justify-between"><span>{MOTIVOS[k]}</span><span className="num text-on-surface-variant">{n}</span></li>)}</ul>
        </div>
      </div>

      <div className="flex gap-2 mb-3">
        {([["revisar", "Para revisar hoje"], ["abertos", "Não resolvidos"], ["todos", "Todos"]] as const).map(([k, v]) => (
          <button key={k} onClick={() => setVer(k)} className={`chip ${ver === k ? "chip-on" : "chip-off"}`}>{v}</button>
        ))}
      </div>
      <div className="space-y-2">
        {lista.map((e) => (
          <div key={e.id} className={`card p-4 ${e.resolvido ? "opacity-60" : ""}`}>
            <div className="text-xs text-on-surface-variant mb-1">{nomeMat(e.materia_id)} · {e.motivo ? MOTIVOS[e.motivo] : ""}{e.banca ? ` · ${e.banca}` : ""} · {fmtData(e.created_at)}</div>
            <div className="text-sm whitespace-pre-wrap">{e.enunciado}</div>
            {e.resposta_certa && (aberto === e.id
              ? <div className="mt-2 text-sm bg-emerald-50 rounded-lg p-2 whitespace-pre-wrap">{e.resposta_certa}</div>
              : <button className="mt-2 text-sm text-accent-deep underline" onClick={() => setAberto(e.id)}>Mostrar resposta</button>)}
            {!e.resolvido && (
              <div className="flex gap-2 mt-3">
                <button className="btn-sec" onClick={() => supabase.from("dpe_erros").update({ resolvido: true }).eq("id", e.id).then(carregar)}>Acertei, resolver</button>
                <button className="btn-sec" onClick={() => supabase.from("dpe_erros").update({ revisar_em: daqui(7) }).eq("id", e.id).then(carregar)}>Errei de novo (+7 dias)</button>
              </div>
            )}
          </div>
        ))}
        {lista.length === 0 && <p className="text-sm text-on-surface-variant">Nada aqui.</p>}
      </div>
    </div>
  );
}
