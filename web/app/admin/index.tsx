import { View } from "react-native";
import { Eyebrow, Heading, T } from "@/components/ui/Typography";
import { Screen } from "@/components/ui/Screen";

const SECTIONS = [
  { title: "E-books", text: "Listar, criar e editar e-books e enviar PDFs." },
  { title: "Pedidos e entregas", text: "Ver compras e reenviar PDFs que falharam." },
  { title: "Configuração da loja", text: "Kit, título, preço e e-mail de suporte." },
  { title: "Artigos", text: "Escrever, salvar rascunho e publicar posts." },
];

export default function AdminHome() {
  return (
    <Screen>
      <View style={{ paddingTop: 24 }}>
        <Eyebrow>Administração</Eyebrow>
        <Heading size={32} style={{ marginTop: 6 }}>
          Painel da loja
        </Heading>
      </View>

      <View style={{ marginTop: 28, gap: 12 }}>
        {SECTIONS.map((s) => (
          <View key={s.title} style={{ padding: 18, borderRadius: 16, backgroundColor: "#f4f4f5" }}>
            <T weight="bold">{s.title}</T>
            <T size={14} style={{ marginTop: 4 }}>
              {s.text}
            </T>
            <T size={12} style={{ marginTop: 8 }}>
              Em breve
            </T>
          </View>
        ))}
      </View>
    </Screen>
  );
}