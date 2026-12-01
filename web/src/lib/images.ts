import type { ImageSource } from "expo-image";
import { env } from "./env";

/** Fotos embutidas que o admin escolhe sem upload (copie as originais de src/assets do projeto web). */
export const BUILTIN_IMAGES: Record<string, ImageSource> = {
  bowl: require("../../assets/images/bowl.jpg"),
  smoothie: require("../../assets/images/smoothie.jpg"),
  fitness: require("../../assets/images/fitness.jpg"),
  mealprep: require("../../assets/images/mealprep.jpg"),
  breakfast: require("../../assets/images/breakfast.jpg"),
  vegetables: require("../../assets/images/vegetables.jpg"),
  tea: require("../../assets/images/tea.jpg"),
  sweets: require("../../assets/images/sweets.jpg"),
};

/**
 * Valor salvo no banco -> imagem. Pode ser chave embutida, upload "media/<caminho>" ou URL completa.
 * Uploads: hoje vêm da rota /api/public/media do site; no modo "nest", da rota equivalente da API.
 */
export function resolveImage(value: string | null | undefined): ImageSource {
  if (!value) return BUILTIN_IMAGES.bowl;
  if (BUILTIN_IMAGES[value]) return BUILTIN_IMAGES[value];
  if (value.startsWith("media/")) {
    const base = env.apiMode === "nest" ? env.apiUrl : `${env.webUrl}/api/public`;
    return { uri: `${base}/${value}` };
  }
  if (/^https?:\/\//.test(value)) return { uri: value };
  return BUILTIN_IMAGES.bowl;
}
