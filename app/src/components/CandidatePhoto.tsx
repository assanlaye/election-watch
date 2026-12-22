import { useMemo, useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { Image, type ImageContentPosition } from "expo-image";

import {
  images,
  resolveCandidatePhoto,
  type CandidatePhotoFallback,
} from "@/constants/images";

type Props = {
  name: string;
  photo?: string | number | { uri?: unknown; default?: unknown } | null;
  style: StyleProp<ViewStyle>;
  fallback?: CandidatePhotoFallback;
  recyclingKey?: string;
  contentPosition?: ImageContentPosition;
};

/**
 * Uses the supplied portrait and falls back to a bundled avatar on load errors.
 */
export function CandidatePhoto({
  name,
  photo,
  style,
  fallback = "circle",
  recyclingKey,
  contentPosition = "center",
}: Props) {
  const [failedSource, setFailedSource] = useState<string | number | null>(null);
  const source = useMemo(
    () => resolveCandidatePhoto(photo, fallback, name),
    [fallback, name, photo],
  );
  const sourceKey = typeof source === "number" ? source : source.uri;
  const failed = failedSource === sourceKey;
  const avatar = fallback === "box" ? images.unknownAvatarBox : images.unknownAvatar;

  return (
    <View
      style={[
        {
          overflow: "hidden",
          backgroundColor: "#E8ECF2",
        },
        style,
      ]}
    >
      <Image
        source={failed ? avatar : source}
        style={{ width: "100%", height: "100%" }}
        contentFit="cover"
        contentPosition={contentPosition}
        cachePolicy="memory-disk"
        recyclingKey={recyclingKey ?? name}
        transition={0}
        onError={failed ? undefined : () => setFailedSource(sourceKey)}
      />
    </View>
  );
}
