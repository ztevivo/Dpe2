"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import Icon from "@/components/Icon";

type Avisos = { email: boolean; telegram: boolean; hora: number; telegram_chat_id: number | null; telegram_nome: string | null };
const PADRAO: Avisos = { email: true, telegram: true, hora: 7, telegram_chat_id: null, telegram_nome: null };

export default function AvisosCard() {
  const [a, setA] = useState<Avisos>(PADRAO);
  const [bot, setBot] = useState<string | null | undefined>(undefined);
  const [codigo, setCodigo] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const { data } = await supabase.from("dpe_avisos").select("email, telegram, hora, telegram_chat_id, telegram_nome").maybeSingle();
    if (data) setA(data as Avisos);
  }, []);
  useEffect(() => {
    carregar();
    supabase.functions.invoke("dpe-avisos", { body: { acao: "bot" } }).then(({ data }) => setBot(data?.bot ?? null));
  }, [carregar]);

  async function salvar(n: Partial<Avisos>) {
    const novo = { ...a, ...n }; setA(novo);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("dpe_avisos").upsert({ user_id: u.user!.id, email: novo.email, telegram: novo.telegram, hora: novo.hora });
    setMsg(error ? "Erro: " + error.message : "Preferências salvas.");
  }

  async function vincular() {
    const { data, error } = await supabase.rpc("dpe_telegram_codigo");
    if (error) return setMsg("Erro: " + error.message);
    setCodigo(data as string);
    window.open(`https://t.me/${bot}?start=${data}`, "_blank");
  }

  async function conferir() {
    setOcupado(true);
    await supabase.functions.invoke("dpe-avisos", { body: { acao: "sincronizar" } });
    await carregar(); setOcupado(false);
    setMsg("Se a conta não aparecer como vinculada, toque em Iniciar no bot e confira de novo.");
  }

  async function teste() {
    setOcupado(true); setMsg("");
    const { data, error } = await supabase.functions.invoke("dpe-avisos", { body: { acao: "teste" } });
    setOcupado(false);
    if (error) return setMsg("Erro ao enviar: " + error.message);
    setMsg([data?.email ? "E-mail enviado." : `E-mail não enviado${data?.erro ? ` (${data.erro})` : ""}.`, a.telegram_chat_id ? (data?.telegram ? "Telegram enviado." : "Telegram não enviado.") : ""].join(" "));
  }

  return (
    <div className="card mt-4 space-y-4">
      <div>
        <h2 className="h2 flex items-center gap-2"><Icon name="notifications" className="text-accent-deep text-[22px]" />Avisos diários</h2>
        <p className="text-sm text-on-surface-variant mt-1">Resumo da manhã com as revisões do dia, a meta da semana e os dias até a prova.</p>
      </div>

      <label className="flex items-center justify-between gap-3 text-sm">
        <span>Horário do resumo</span>
        <select className="input !w-28" value={a.hora} onChange={(e) => salvar({ hora: Number(e.target.value) })}>
          {Array.from({ length: 18 }, (_, i) => i + 5).map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
        </select>
      </label>

      <label className="flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2"><Icon name="mail" className="text-[18px] text-on-surface-variant" />Receber por e-mail</span>
        <input type="checkbox" className="w-5 h-5 accent-[#006b5f]" checked={a.email} onChange={(e) => salvar({ email: e.target.checked })} />
      </label>

      <div className="border-t border-line pt-4 text-sm space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2"><Icon name="send" className="text-[18px] text-on-surface-variant" />Receber no Telegram</span>
          <input type="checkbox" className="w-5 h-5 accent-[#006b5f]" checked={a.telegram} disabled={!a.telegram_chat_id} onChange={(e) => salvar({ telegram: e.target.checked })} />
        </div>
        {a.telegram_chat_id ? (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-primary-soft px-3 py-2">
            <span>Vinculado{a.telegram_nome ? ` a ${a.telegram_nome}` : ""}</span>
            <button className="text-sm text-error underline" onClick={async () => { await supabase.rpc("dpe_telegram_desvincular"); carregar(); }}>Desvincular</button>
          </div>
        ) : bot === undefined ? (
          <p className="text-on-surface-variant">Verificando o bot…</p>
        ) : bot === null ? (
          <p className="text-on-surface-variant">O bot do Telegram ainda não foi configurado. O e-mail já funciona.</p>
        ) : codigo ? (
          <div className="space-y-2">
            <p>No Telegram, toque em <b>Iniciar</b> na conversa com <b>@{bot}</b>. Se não abrir, envie o código <b className="num">{codigo}</b> para o bot.</p>
            <div className="flex gap-2">
              <a className="btn-sec" href={`https://t.me/${bot}?start=${codigo}`} target="_blank" rel="noreferrer">Abrir o bot</a>
              <button className="btn" disabled={ocupado} onClick={conferir}>Já toquei em Iniciar</button>
            </div>
          </div>
        ) : (
          <button className="btn-sec" onClick={vincular}><Icon name="link" className="text-[18px]" />Vincular Telegram</button>
        )}
      </div>

      <div className="border-t border-line pt-4 flex flex-wrap items-center gap-3">
        <button className="btn-sec" disabled={ocupado} onClick={teste}><Icon name="outgoing_mail" className="text-[18px]" />Enviar um resumo de teste agora</button>
        {msg && <span className="text-sm text-on-surface-variant">{msg}</span>}
      </div>
    </div>
  );
}
