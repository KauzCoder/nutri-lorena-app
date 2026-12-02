export type AuthUser = { id: string; email: string };
export type AuthSession = { user: AuthUser };

/** Tudo o que o app precisa do login. Implementado pela API NestJS e, temporariamente, pelo Supabase. */
export interface AuthClient {
  getSession(): Promise<AuthSession | null>;
  /** Avisa quando a pessoa entra, sai ou a sessão expira. Devolve a função que cancela o aviso. */
  onChange(listener: (session: AuthSession | null) => void): () => void;
  isAdmin(userId: string): Promise<boolean>;
  /** Lança ApiError com status 403 quando falta confirmar o e-mail. */
  signIn(email: string, password: string): Promise<void>;
  /** Mensagem para mostrar, ou `null` se a pessoa já entrou. */
  signUp(input: { email: string; password: string; name: string }): Promise<string | null>;
  resendConfirmation(email: string): Promise<string>;
  forgotPassword(email: string): Promise<string>;
  signOut(): Promise<void>;
  /** Exclui a conta logada (exige a senha atual) e encerra a sessão. Ausente no modo antigo (Supabase). */
  deleteAccount?(currentPassword: string): Promise<void>;
  /** Ausente quando o backend não tem login com Google. */
  signInWithGoogle?(): Promise<void>;
  /** Login pelo backend com um ID token emitido pelo Google. */
  signInWithGoogleToken?(idToken: string): Promise<void>;
}
