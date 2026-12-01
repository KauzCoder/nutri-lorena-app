import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState } from "react-native";
import { env } from "./env";

/**
 * Login e leituras antigas (protegidas por RLS). Só existe com EXPO_PUBLIC_API_MODE=supabase;
 * no modo "nest" nada usa este cliente e as variáveis do Supabase não são necessárias.
 */
export const supabase: SupabaseClient = env.apiMode === "supabase" ? connect() : (null as never);

function connect() {
  const client = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  });
  // Renova o token só com o app em primeiro plano (recomendação do Supabase para React Native).
  AppState.addEventListener("change", (state) => {
    if (state === "active") client.auth.startAutoRefresh();
    else client.auth.stopAutoRefresh();
  });
  return client;
}
