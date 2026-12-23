import { type ReactNode, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";

/**
 * An uploaded party logo, with `placeholder` shown until it loads.
 * The API answers with a 1×1 transparent image when a party has no logo, so
 * anything that small, or that fails to load, keeps the placeholder.
 */
export function PartyLogo({
  uri,
  placeholder,
}: {
  uri: string;
  placeholder: ReactNode;
}) {
  const [readyUri, setReadyUri] = useState<string | null>(null);
  const ready = readyUri === uri;

  return (
    <View style={styles.fill}>
      {ready ? null : placeholder}
      <Image
        source={{ uri }}
        style={[StyleSheet.absoluteFill, { opacity: ready ? 1 : 0 }]}
        contentFit="contain"
        cachePolicy="memory-disk"
        onLoad={({ source }) => {
          if (source.width > 1 && source.height > 1) setReadyUri(uri);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: "100%", height: "100%" },
});
