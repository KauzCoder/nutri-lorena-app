import { router, Stack } from "expo-router";
import { Message } from "@/components/ui/States";

export default function NotFound() {
  return (
    <>
      <Stack.Screen options={{ title: "" }} />
      <Message image="vegetables" title="Página não encontrada" text="O link pode estar errado ou o conteúdo saiu do ar." action="Ir para o blog" onAction={() => router.replace("/")} />
    </>
  );
}
