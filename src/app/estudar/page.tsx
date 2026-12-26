"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase, type Sessao, type Topico } from "@/lib/supabase";
import { useMaterias } from "@/lib/useDados";
import Icon from "@/components/Icon";
import { TIPOS, fmtMin, hojeISO, fmtData } from "@/lib/datas";

type Timer = { rodando: boolean; inicio: string | null; acumuladoMs: number; desde: number | null };
const CHAVE = "dpe-timer";
const vazio: Timer = { rodando: false, inicio: null, acumuladoMs: 0, desde: null };

export default function Estudar() {
  const { materias } = useMaterias();
  const [topicos, setTopicos] = useState<Topico[]>([]);
  const [materiaId, setMateriaId] = useState("");
  const [topicoId, setTopicoId] = useState("");
  const [tipo, setTipo] = useState("aula");
  const [qFeitas, setQFeitas] = useState("");
  const [qCertas, setQCertas] = useState("");
  const [nota, setNota] = useState("");
  const [timer, setTimer] = useState<Timer>(vazio);
  const [agora, setAgora] = useState(0);
  const [manualMin, setManualMin] = useState("");
  const [manualData, setManualData] = useState(hojeISO());
  const [recentes, setRecentes] = useState<Sessao[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => { const t = localStorage.getItem(CHAVE); if (t) setTimer(JSON.parse(t)); }, []);
  useEffect(() => { localStorage.setItem(CHAVE, JSON.stringify(timer)); }, [timer]);
  useEffect(() => { setAgora(Date.now()); const i = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(i); }, []);
  useEffect(() => {
    if (!materiaId) return setTopicos([]);
    supabase.from("dpe_topicos").select("*").eq("materia_id", materiaId).order("titulo").then(({ data }) => setTopicos(data ?? []));
  }, [materiaId]);

  const carregarRecentes = useCallback(async () => {
    const { data } = await supabase.from("dpe_sessoes").select("*").order("inicio", { ascending: false }).limit(15);
    setRecentes(data ?? []);
  }, []);
  useEffect(() => { carregarRecentes(); }, [carregarRecentes]);

  const ms = timer.acumuladoMs + (timer.rodando && timer.desde && agora ? Math.max(0, agora - timer.desde) : 0);
  const seg = Math.floor(ms / 1000);
  const relogio = `${String(Math.floor(seg / 3600)).padStart(2, "0")}:${String(Math.floor((seg % 3600) / 60)).padStart(2, "0")}:${String(seg % 60).padStart(2, "0")}`;

  async function salvar(minutos: number, inicio: string) {
    if (!materiaId) return setMsg("Escolha a matéria.");
    if (minutos <= 0) return setMsg("Nada para salvar.");
    const { error } = await supabase.from("dpe_sessoes").insert({
      materia_id: materiaId, topico_id: topicoId || null, tipo, inicio, minutos_liquidos: minutos,
      questoes_feitas: qFeitas ? Number(qFeitas) : null, questoes_certas: qCertas ? Number(qCertas) : null, nota: nota || null,
    });
    if (error) return setMsg("Erro ao salvar: " + error.message);
    const top = topicos.find((t) => t.id === topicoId);
    if (top && !top.primeiro_estudo && tipo !== "revisao")
      await supabase.from("dpe_topicos").update({ primeiro_estudo: inicio.slice(0, 10), status: "estudado" }).eq("id", top.id);
    setMsg(`Salvo: ${fmtMin(minutos)}.${top && !top.primeiro_estudo ? " Revisões de 1, 7 e 30 dias agendadas." : ""}`);
    setQFeitas(""); setQCertas(""); setNota("");
    carregarRecentes();
  }

  const nomeMat = (id: string | null) => materias.find((m) => m.id === id)?.nome ?? "—";

  return (
    <div>
      <h1 className="h1 flex items-center gap-2"><Icon name="timer" className="text-[26px] text-on-surface-variant" />Estudar</h1>
      <p className="sub">Cronometre o tempo líquido. Pause sempre que parar de estudar.</p>
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
        <section className="card space-y-3">
          <select className="input" value={materiaId} onChange={(e) => { setMateriaId(e.target.value); setTopicoId(""); }}>
            <option value="">Matéria…</option>
            {materias.filter((m) => m.ativo).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
          <select className="input" value={topicoId} onChange={(e) => setTopicoId(e.target.value)} disabled={!materiaId}>
            <option value="">Tópico (opcional)</option>
            {topicos.map((t) => <option key={t.id} value={t.id}>{t.titulo}{t.fonte ? ` (${t.fonte})` : ""}</option>)}
          </select>
          <div className="flex flex-wrap gap-2">
            {Object.entries(TIPOS).map(([k, v]) => (
              <button key={k} type="button" onClick={() => setTipo(k)} className={`chip ${tipo === k ? "chip-on" : "chip-off"}`}>{v}</button>
            ))}
          </div>
          {(tipo === "questoes" || tipo === "simulado") && (
            <div className="grid grid-cols-2 gap-2">
              <input className="input" inputMode="numeric" placeholder="Questões feitas" value={qFeitas} onChange={(e) => setQFeitas(e.target.value)} />
              <input className="input" inputMode="numeric" placeholder="Acertos" value={qCertas} onChange={(e) => setQCertas(e.target.value)} />
            </div>
          )}
          <input className="input" placeholder="Anotação (opcional)" value={nota} onChange={(e) => setNota(e.target.value)} />

          <div className="text-center py-10 my-2 border-y border-line">
            <div className={`font-display font-medium num text-[56px] leading-[64px] tracking-tight ${timer.rodando ? "text-accent-deep" : "text-on-surface"}`}>{relogio}</div>
            <div className="flex flex-wrap justify-center gap-3 mt-8">
              {!timer.rodando ? (
                <button className="btn" onClick={() => setTimer({ ...timer, rodando: true, desde: Date.now(), inicio: timer.inicio ?? new Date().toISOString() })}><Icon name="play_arrow" className="text-[18px]" />{ms > 0 ? "Continuar" : "Iniciar"}</button>
              ) : (
                <button className="btn-sec" onClick={() => setTimer({ ...timer, rodando: false, acumuladoMs: ms, desde: null })}><Icon name="pause" className="text-[18px]" />Pausar</button>
              )}
              <button className="btn" disabled={ms < 60000} onClick={async () => { await salvar(Math.round(ms / 60000), timer.inicio ?? new Date().toISOString()); setTimer(vazio); }}><Icon name="check" className="text-[18px]" />Encerrar e salvar</button>
              </div>
            {ms > 0 && <button className="mt-4 text-xs font-medium text-error hover:underline" onClick={() => setTimer(vazio)}>Zerar</button>}
          </div>

          <details className="text-sm">
            <summary className="cursor-pointer text-on-surface-variant">Lançar tempo manualmente</summary>
            <div className="grid grid-cols-3 gap-2 mt-2">
              <input className="input" type="date" value={manualData} onChange={(e) => setManualData(e.target.value)} />
              <input className="input" inputMode="numeric" placeholder="Minutos" value={manualMin} onChange={(e) => setManualMin(e.target.value)} />
              <button className="btn" onClick={async () => { await salvar(Number(manualMin), new Date(manualData + "T12:00:00").toISOString()); setManualMin(""); }}>Salvar</button>
            </div>
          </details>
          {msg && <p className="text-sm text-primary">{msg}</p>}
        </section>

        <section className="card">
          <h2 className="h2 mb-4">Últimos registros</h2>
          <ul className="divide-y divide-line text-sm">
            {recentes.map((s) => (
              <li key={s.id} className="py-2 flex gap-3 items-center">
                <div className="flex-1 min-w-0">
                  <div className="truncate">{nomeMat(s.materia_id)} · {TIPOS[s.tipo]}</div>
                  <div className="text-xs text-on-surface-variant">{fmtData(hojeISO(new Date(s.inicio)))}{s.questoes_feitas ? ` · ${s.questoes_certas ?? 0}/${s.questoes_feitas} questões` : ""}{s.nota ? ` · ${s.nota}` : ""}</div>
                </div>
                <span className="num font-medium">{fmtMin(s.minutos_liquidos)}</span>
                <button className="text-on-surface-variant hover:text-red-600" title="Apagar" aria-label="Apagar registro" onClick={async () => { if (confirm("Apagar este registro?")) { await supabase.from("dpe_sessoes").delete().eq("id", s.id); carregarRecentes(); } }}><Icon name="close" className="text-[18px]" /></button>
              </li>
            ))}
            {recentes.length === 0 && <li className="py-2 text-on-surface-variant">Nenhum registro ainda.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
