import { useWindowDimensions } from "react-native";

/**
 * Substitui as grades responsivas do Tailwind (grid-cols-2 md:grid-cols-3 ...).
 * Devolve quantas colunas cabem e a largura de cada item, já descontando margens e espaçamento.
 */
export function useGrid({ phone = 1, tablet = 2, wide = 3, gap = 16, padding = 20 } = {}) {
  const { width } = useWindowDimensions();
  const columns = width >= 1024 ? wide : width >= 640 ? tablet : phone;
  const content = Math.min(width, 1152) - padding * 2;
  const itemWidth = Math.floor((content - gap * (columns - 1)) / columns);
  return { columns, itemWidth, gap, width };
}
