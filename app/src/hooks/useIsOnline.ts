import { useEffect, useState } from "react";
import NetInfo from "@react-native-community/netinfo";

function isConnected(
  state: { isConnected: boolean | null; isInternetReachable: boolean | null },
): boolean {
  // Treat unknown reachability as online — on web PWAs, isInternetReachable
  // often flaps null/false and was disabling the Submit ballot button.
  if (state.isConnected === false) return false;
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
