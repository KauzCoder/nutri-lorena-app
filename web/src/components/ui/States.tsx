import { Image } from "expo-image";
import { ActivityIndicator, View } from "react-native";
import { resolveImage } from "@/lib/images";
import { colors, radius } from "@/theme/tokens";
import { Button } from "./Button";
import { Heading, T } from "./Typography";

export function Loading({ dark }: { dark?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 40, backgroundColor: dark ? colors.ink : colors.background }}>
      <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Carregando" accessibilityRole="progressbar" />
    </View>
  );
}

type MessageProps = {
  title: string;
  text?: string;
  action?: string;
  onAction?: () => void;
  /** Chave de imagem embutida (ex.: "tea"), mostrada em círculo acima do título. */
  image?: string;
};

export function Message({ title, text, action, onAction, image }: MessageProps) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, backgroundColor: colors.background }}>
      {image && (
        <Image
          source={resolveImage(image)}
          style={{ width: 168, height: 168, borderRadius: radius.full, marginBottom: 24 }}
          contentFit="cover"
          accessible={false}
        />
      )}
      <Heading size={26} align="center">
        {title}
      </Heading>
      {text && (
        <T color={colors.mutedForeground} align="center" leading={1.5} style={{ marginTop: 10, maxWidth: 360 }}>
          {text}
        </T>
      )}
      {action && onAction && (
        <Button style={{ marginTop: 22 }} onPress={onAction}>
          {action}
        </Button>
      )}
    </View>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <Message
      title="Não foi possível carregar"
      text="Confira sua conexão com a internet e tente de novo."
      action="Tentar de novo"
      onAction={onRetry}
    />
  );
}
