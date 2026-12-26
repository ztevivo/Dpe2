"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase, type Materia, type Config } from "./supabase";

export function useMaterias() {
  const [materias, setMaterias] = useState<Materia[]>([]);
  const [carregado, setCarregado] = useState(false);
  const recarregar = useCallback(async () => {
    const { data } = await supabase.from("dpe_materias").select("*").order("nome");
    setMaterias(data ?? []);
    setCarregado(true);
  }, []);
  useEffect(() => { recarregar(); }, [recarregar]);
  return { materias, carregado, recarregar };
}

export function useConfig() {
  const [config, setConfig] = useState<Config | null>(null);
  const recarregar = useCallback(async () => {
    const { data } = await supabase.from("dpe_config").select("*").maybeSingle();
    if (data) return setConfig(data);
    const { data: novo } = await supabase.from("dpe_config").insert({}).select().single();
    setConfig(novo);
  }, []);
  useEffect(() => { recarregar(); }, [recarregar]);
  return { config, recarregar };
}
