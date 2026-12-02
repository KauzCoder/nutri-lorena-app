function read(name: string, value: string | undefined, fallback?: string) {
  if (value) return value;
  if (fallback !== undefined) return fallback;
  throw new Error(`Variável de ambiente ausente: ${name}. Confira o arquivo .env (veja .env.example).`);
}

// O Expo só injeta EXPO_PUBLIC_* quando o acesso é literal (process.env.EXPO_PUBLIC_X).
const apiMode: "nest" | "supabase" = process.env.EXPO_PUBLIC_API_MODE === "supabase" ? "supabase" : "nest";
/** As variáveis do Supabase só são exigidas no modo antigo. */
const supabaseFallback = apiMode === "nest" ? "" : undefined;

export const env = {
  supabaseUrl: read("EXPO_PUBLIC_SUPABASE_URL", process.env.EXPO_PUBLIC_SUPABASE_URL, supabaseFallback),
  supabaseAnonKey: read("EXPO_PUBLIC_SUPABASE_ANON_KEY", process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY, supabaseFallback),
  webUrl: read("EXPO_PUBLIC_WEB_URL", process.env.EXPO_PUBLIC_WEB_URL, "https://nutrilorenamendes.com.br").replace(/\/$/, ""),
  apiMode,
  apiUrl: read("EXPO_PUBLIC_API_URL", process.env.EXPO_PUBLIC_API_URL, "http://localhost:3333").replace(/\/$/, ""),
  googleAuth: process.env.EXPO_PUBLIC_GOOGLE_AUTH === "1",
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? "",
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? "",
  googleAndroidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() ?? "",
};

export const SCHEDULE_URL = "https://nutrilorenamendes.com.br/";
