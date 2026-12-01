/** Erro HTTP da API (mensagem já pronta para mostrar ao usuário). */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** A ação ainda depende do servidor do site (modo "supabase"). A tela oferece abrir o site. */
export class NeedsWebError extends Error {
  constructor(
    public webPath: string,
    message = "Por enquanto essa ação é feita pelo site. Vamos abrir a página para você.",
  ) {
    super(message);
  }
}

export function errorMessage(e: unknown, fallback = "Algo deu errado. Tente novamente.") {
  return e instanceof Error && e.message ? e.message : fallback;
}
