import * as WebBrowser from "expo-web-browser";
import { env } from "./env";

/** Abre uma página do site (ou URL completa) no navegador dentro do app. */
export function openWeb(pathOrUrl: string) {
  const url = /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${env.webUrl}${pathOrUrl}`;
  return WebBrowser.openBrowserAsync(url);
}

/** Aceita só caminhos internos ("/conta"), como o safeRedirect do site. */
export function safeRedirect(value: unknown): string | undefined {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : undefined;
}
