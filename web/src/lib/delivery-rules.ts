/** Reenvios do e-mail com o PDF permitidos por e-book por dia. */
export const MAX_RESENDS_PER_DAY = 3;

/** Início do dia atual em São Paulo (UTC-3, sem horário de verão), como Date UTC. */
export function startOfSaoPauloDay(now: Date = new Date()): Date {
  const offsetMs = 3 * 60 * 60 * 1000;
  const local = new Date(now.getTime() - offsetMs);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() + offsetMs);
}

export function resendsLeft(resendsToday: number): number {
  return Math.max(0, MAX_RESENDS_PER_DAY - resendsToday);
}

export type DeliveryStatus = "pending" | "sent" | "failed" | "confirmed";

export const DELIVERY_LABEL: Record<DeliveryStatus, string> = {
  pending: "Aguardando envio",
  sent: "E-mail enviado",
  failed: "Falha no envio",
  confirmed: "Entrega confirmada",
};

export const ORDER_LABEL: Record<string, string> = {
  pending: "Aguardando pagamento",
  approved: "Pago",
  rejected: "Recusado",
  cancelled: "Cancelado",
};
