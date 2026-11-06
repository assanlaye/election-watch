import { useMemo, useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";

import {
  candidatePhotoFor,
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
};

/**
 * Always prefers the bundled portrait for `name`, then the API/seed photo,
 * then the unknown avatar — so relative `/candidates_profiles/...` paths
 * never leave a blank frame on device.
 */
export function CandidatePhoto({
  name,
  photo,
  style,
  fallback = "circle",
  recyclingKey,
}: Props) {
  const [failed, setFailed] = useState(false);

  const source = useMemo(() => {
    if (failed) {
      return fallback === "box" ? images.unknownAvatarBox : images.unknownAvatar;
    }
    const local = candidatePhotoFor(name);
    return resolveCandidatePhoto(local ?? photo, fallback);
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
        recyclingKey={recyclingKey ?? name}
        transition={0}
        onError={() => setFailed(true)}
      />
    </View>
  );
}
