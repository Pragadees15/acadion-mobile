import { useEffect, useState } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

export type NetworkState = {
  isConnected: boolean;
  isInternetReachable: boolean | null;
  type: string | null;
};

export function useNetworkState(): NetworkState {
  const [networkState, setNetworkState] = useState<NetworkState>({
    isConnected: true, // Assume connected initially to avoid false offline state
    isInternetReachable: null,
    type: null,
  });

  useEffect(() => {
    // Get initial state
    NetInfo.fetch().then((state: NetInfoState) => {
      setNetworkState({
        isConnected: state.isConnected ?? false,
        isInternetReachable: state.isInternetReachable ?? null,
        type: state.type ?? null,
      });
    }).catch(() => {
      // If fetching fails, assume offline
      setNetworkState({
        isConnected: false,
        isInternetReachable: false,
        type: null,
      });
    });

    // Subscribe to network state changes
    const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      setNetworkState({
        isConnected: state.isConnected ?? false,
        isInternetReachable: state.isInternetReachable ?? null,
        type: state.type ?? null,
      });
    });

    return unsubscribe;
  }, []);

  return networkState;
}

export function useIsOffline(): boolean {
  const networkState = useNetworkState();
  return !networkState.isConnected || networkState.isInternetReachable === false;
}
