import NetInfo from "@react-native-community/netinfo";

/** One-shot connectivity check (stores / non-React call sites). */
export async function getIsOnline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    if (state.isConnected === false) return false;
    if (state.isInternetReachable === false) return false;
    return true;
  } catch {
    return true;
  }
}
