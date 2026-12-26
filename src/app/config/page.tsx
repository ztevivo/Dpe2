"use client";
import Icon from "@/components/Icon";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useConfig } from "@/lib/useDados";
import { importarDadosIniciais } from "@/lib/importar";
import AvisosCard from "@/components/Avisos";

export default function Config() {
  const { config, recarregar } = useConfig();
  const [horas, setHoras] = useState("");
  const [intervalos, setIntervalos] = useState("");
  const [prova, setProva] = useState("");
  const [vel, setVel] = useState("1.5");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!config) return;
    setHoras(String(config.meta_min_semana / 60));
    setIntervalos(config.intervalos_revisao.join(", "));
    setProva(config.data_prova ?? "");
    setVel(String(config.velocidade_video ?? 1.5));
  }, [config]);

  return (
    <div className="max-w-lg">
      <h1 className="h1 flex items-center gap-2"><Icon name="settings" className="text-[26px] text-on-surface-variant" />Ajustes</h1>
      <p className="sub">Metas e regras do sistema.</p>
      <form className="card space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        const ints = intervalos.split(/[,; ]+/).map(Number).filter((n) => n > 0);
        const { error } = await supabase.from("dpe_config").update({ meta_min_semana: Math.round(Number(horas.replace(",", ".")) * 60), intervalos_revisao: ints, data_prova: prova || null, velocidade_video: Number(vel.replace(",", ".")) || 1.5 }).eq("user_id", config!.user_id);
        setMsg(error ? "Erro: " + error.message : "Salvo."); recarregar();
      }}>
        <label className="block text-sm">Meta semanal de horas líquidas
          <input className="input mt-1" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} />
          <span className="text-xs text-on-surface-variant">Padrão 17h: 3h de segunda a sexta e 2h no sábado.</span>
        </label>
        <label className="block text-sm">Intervalos de revisão (dias)
          <input className="input mt-1" value={intervalos} onChange={(e) => setIntervalos(e.target.value)} />
          <span className="text-xs text-on-surface-variant">Contados a partir do 1º estudo. Vale para tópicos novos.</span>
        </label>
        <label className="block text-sm">Data da prova
          <input className="input mt-1" type="date" value={prova} onChange={(e) => setProva(e.target.value)} />
        </label>
        <label className="block text-sm">Velocidade dos vídeos do CEI
          <select className="input mt-1" value={vel} onChange={(e) => setVel(e.target.value)}>
            {["1", "1.25", "1.5", "1.75", "2"].map((v) => <option key={v} value={v}>{v.replace(".", ",")}x</option>)}
          </select>
          <span className="text-xs text-on-surface-variant">Usada para calcular as horas líquidas quando você marca uma aula do CEI como feita.</span>
        </label>
        <button className="btn">Salvar</button>
        {msg && <span className="text-sm text-accent-deep ml-3">{msg}</span>}
      </form>
      <AvisosCard />
      <div className="card mt-4">
        <h2 className="font-semibold text-sm mb-2">Dados iniciais</h2>
        <p className="text-sm text-on-surface-variant mb-3">Recoloca matérias ou cadernos do CEI que estejam faltando. Não duplica nem apaga nada.</p>
        <button className="btn-sec" onClick={async () => { await importarDadosIniciais(); setMsg("Dados iniciais conferidos."); }}>Conferir dados iniciais</button>
      </div>
    </div>
  );
}
