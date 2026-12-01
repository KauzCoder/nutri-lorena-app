import { env } from "@/lib/env";
import { apiAuth } from "./api-auth";
import type { AuthClient } from "./contract";
import { supabaseAuth } from "./supabase-auth";

/** Login do app. Acompanha o mesmo modo dos dados (src/api/index.ts). */
export const auth: AuthClient = env.apiMode === "nest" ? apiAuth : supabaseAuth;

export type { AuthClient, AuthSession } from "./contract";
