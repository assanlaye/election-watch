import { Text, type TextProps } from "react-native";

type Props = TextProps & {
  className?: string;
};

export function AppText({ className, style, ...props }: Props) {
  return (
    <Text
      className={className}
      style={[{ fontFamily: "Manrope_400Regular" }, style]}
      {...props}
    />
  );
}
