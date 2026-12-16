import { Stack } from "expo-router";

/**
 * Stack under the People tab so candidate → manifesto keeps a real parent
 * and back can return to the profile instead of jumping to Home.
 */
export default function CandidatesLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
      }}
    />
  );
}
