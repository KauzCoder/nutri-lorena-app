import { useState } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { colors, fonts, radius } from "@/theme/tokens";
import { T } from "./Typography";

type Props = Omit<TextInputProps, "onChange"> & { label: string; onChangeText: (v: string) => void };

export function Field({ label, style, ...input }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T size={14} weight="medium">
        {label}
      </T>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor={colors.mutedForeground}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[
          {
            minHeight: 48,
            paddingVertical: 10,
            borderRadius: radius.sm,
            borderWidth: focused ? 2 : 1,
            borderColor: focused ? colors.primary : colors.input,
            backgroundColor: colors.card,
            paddingHorizontal: focused ? 13 : 14,
            fontFamily: fonts.regular,
            fontSize: 15,
            color: colors.foreground,
          },
          style,
        ]}
      />
    </View>
  );
}
