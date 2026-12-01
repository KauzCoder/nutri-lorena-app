import { Redirect, Stack, router } from "expo-router";
import { useEffect, useState } from "react";
import { auth } from "@/auth";
import { Loading, Message } from "@/components/ui/States";
import { useAuth } from "@/lib/auth-context";

export default function AdminLayout() {
  const { session, ready } = useAuth();
  const [admin, setAdmin] = useState<boolean | null>(null);

  // Verifica o papel de administradora direto aqui, para não expulsar
  // a administradora enquanto a resposta ainda não chegou.
  useEffect(() => {
    if (!session) return;
    let alive = true;
    setAdmin(null);
    auth.isAdmin(session.user.id).then(
      (value) => alive && setAdmin(value),
      () => alive && setAdmin(false),
    );
    return () => {
      alive = false;
    };
  }, [session?.user.id]);

  if (!ready) return <Loading />;
  if (!session) return <Redirect href="/auth" />;
  if (admin === null) return <Loading />;
  if (!admin)
    return (
      <Message
        title="Área restrita"
        text="Esta área é só para a administradora da loja."
        action="Voltar à loja"
        onAction={() => router.replace("/")}
      />
    );

  return <Stack screenOptions={{ headerShown: false }} />;
}