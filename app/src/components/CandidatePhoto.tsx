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
 * Resolves bundled portraits first (by API path or name), then remote URLs,
 * so list/detail frames paint from disk instead of waiting on the network.
 */
export function CandidatePhoto({
  name,
  photo,
  style,
  fallback = "circle",
  recyclingKey,
  contentPosition = "center",
}: Props) {
  const [failed, setFailed] = useState(false);

  const source = useMemo(() => {
    if (failed) {
      return fallback === "box" ? images.unknownAvatarBox : images.unknownAvatar;
    }
    return resolveCandidatePhoto(photo, fallback, name);
  }, [failed, fallback, name, photo]);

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
        source={source}
        style={{ width: "100%", height: "100%" }}
        contentFit="cover"
        contentPosition={contentPosition}
        cachePolicy="memory-disk"
        recyclingKey={recyclingKey ?? name}
        transition={0}
        onError={() => setFailed(true)}
      />
    </View>
  );
}
