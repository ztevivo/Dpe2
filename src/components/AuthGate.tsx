"use client";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import Shell from "./Nav";
import Icon from "./Icon";

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [modo, setModo] = useState<"entrar" | "criar">("entrar");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <div className="p-10 text-center text-on-surface-variant">Carregando…</div>;

  if (!session)
    return (
      <main className="min-h-screen grid place-items-center p-6 bg-surface">
        <form
          className="w-full max-w-sm card space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setEnviando(true); setErro("");
            if (modo === "entrar") {
              const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
              if (error) setErro("E-mail ou senha incorretos.");
            } else {
              const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: window.location.origin } });
              if (error) setErro(error.message.includes("registered") ? "Este e-mail já tem conta. Use Entrar." : "Não consegui criar a conta: " + error.message);
              else if (!data.session) setErro("Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.");
            }
            setEnviando(false);
          }}
        >
          <div>
            <div className="flex items-center gap-3 mb-3"><span className="w-10 h-10 rounded-lg bg-accent text-white grid place-items-center"><Icon name="balance" className="text-[22px]" /></span><h1 className="h1">DPE Estudos</h1></div>
            <p className="text-sm text-on-surface-variant">{modo === "entrar" ? "Entre com a sua conta." : "Crie sua conta. Cada pessoa tem o seu próprio espaço de estudos."}</p>
          </div>
          <input className="input" type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="input" type="password" minLength={6} placeholder={modo === "criar" ? "Senha (mín. 6 caracteres)" : "Senha"} value={senha} onChange={(e) => setSenha(e.target.value)} required />
          {erro && <p className="text-sm text-red-600">{erro}</p>}
          <button className="btn w-full" disabled={enviando}>{enviando ? "Aguarde…" : modo === "entrar" ? "Entrar" : "Criar conta"}</button>
          <button type="button" className="text-sm text-accent-deep font-medium w-full" onClick={() => { setModo(modo === "entrar" ? "criar" : "entrar"); setErro(""); }}>
            {modo === "entrar" ? "Não tem conta? Criar conta" : "Já tenho conta. Entrar"}
          </button>
          {modo === "entrar" && <button
            type="button"
            className="text-sm text-on-surface-variant underline w-full"
            onClick={async () => {
              if (!email) return setErro("Digite o e-mail primeiro.");
              const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
              setErro(error ? "Não consegui enviar o e-mail." : "Enviei um link para redefinir a senha.");
            }}
          >
            Esqueci a senha
          </button>}
        </form>
      </main>
    );

  return (
    <Shell>{children}</Shell>
  );
}
