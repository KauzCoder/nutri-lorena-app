import { Tabs } from "expo-router";
import { BookOpen, Newspaper, UserRound } from "lucide-react-native";
import { useWindowDimensions, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { T } from "@/components/ui/Typography";
import { SCHEDULE_URL } from "@/lib/env";
import { openWeb } from "@/lib/web";
import { colors, fonts } from "@/theme/tokens";

function Brand() {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }} accessibilityRole="header" accessibilityLabel="Nutri Lorena Mendes">
      <T size={10.5} weight="semibold" color={colors.highlight} style={{ letterSpacing: 2 }}>
        NUTRI
      </T>
      <T size={18} weight="bold" style={{ letterSpacing: -0.5 }}>
        Lorena Mendes
      </T>
    </View>
  );
}

function ScheduleButton() {
  const { width } = useWindowDimensions();
  return (
    <Button
      size="sm"
      rounded
      style={{ marginRight: 16 }}
      accessibilityLabel="Agendar consulta com a nutricionista"
      accessibilityHint="Abre o site de agendamento"
      onPress={() => openWeb(SCHEDULE_URL)}
    >
      {width < 400 ? "Agendar" : "Agendar consulta"}
    </Button>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTitleAlign: "left",
        headerTitle: () => <Brand />,
        headerRight: () => <ScheduleButton />,
        tabBarActiveTintColor: colors.highlight,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Blog", tabBarIcon: ({ color, size }) => <Newspaper color={color} size={size} /> }} />
      <Tabs.Screen name="ebooks" options={{ title: "E-books", tabBarIcon: ({ color, size }) => <BookOpen color={color} size={size} /> }} />
      <Tabs.Screen name="conta" options={{ title: "Minha conta", tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} /> }} />
    </Tabs>
  );
}
