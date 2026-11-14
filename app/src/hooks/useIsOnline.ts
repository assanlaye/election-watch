import { useEffect, useState } from "react";
import NetInfo from "@react-native-community/netinfo";

function isConnected(
  state: { isConnected: boolean | null; isInternetReachable: boolean | null },
): boolean {
  if (state.isConnected === false) return false;
  if (state.isInternetReachable === false) return false;
  return true;
}

/** Live connectivity for gating vote; results can still use a local cache. */
export function useIsOnline() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      setOnline(isConnected(state));
    });
    void NetInfo.fetch().then((state) => setOnline(isConnected(state)));
    return unsub;
  }, []);

  return online;
}
