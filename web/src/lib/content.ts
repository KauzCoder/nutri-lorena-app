export const AUTHOR = "Lorena Mendes";

export const POST_CATEGORIES = ["Alimentação", "Receitas", "Fitness", "Bem-estar"] as const;
export const EBOOK_CATEGORIES = ["Receitas", "Fitness", "Bem-estar"] as const;

export function formatPrice(value: number) {
  try {
    return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  } catch {
    return `R$ ${value.toFixed(2).replace(".", ",")}`;
  }
}

const MONTHS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

/** "2026-03-05..." -> "05 de mar. de 2026" (mesmo resultado do site, sem depender de Intl). */
export function formatDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d} de ${MONTHS[Number(m) - 1]} de ${y}`;
}

export function dateTime(iso: string | null) {
  if (!iso) return "";
  const dt = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(dt.getDate())}/${p(dt.getMonth() + 1)}/${String(dt.getFullYear()).slice(2)} ${p(dt.getHours())}:${p(dt.getMinutes())}`;
}
