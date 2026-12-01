import { env } from "@/lib/env";
import type { NutriApi } from "./contract";
import { httpApi } from "./http";
import { supabaseApi } from "./supabase";

/** Ponto único de acesso ao backend. As telas nunca importam supabase/http diretamente. */
export const api: NutriApi = env.apiMode === "nest" ? httpApi : supabaseApi;

export * from "./dto";
export * from "./errors";
export type { NutriApi } from "./contract";
