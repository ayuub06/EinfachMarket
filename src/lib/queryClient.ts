import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, onlineManager } from '@tanstack/react-query';

const ONE_DAY = 1000 * 60 * 60 * 24;

// Tell React Query when the phone goes offline/online, so it pauses and
// resumes requests instead of failing them.
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => setOnline(!!state.isConnected)),
);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      gcTime: ONE_DAY, // keep data long enough to be saved for offline use
      retry: 1,
    },
  },
});

// Saves fetched data on the phone so listings and chats open without a connection.
export const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'campus-market-cache',
});

export const persistMaxAge = ONE_DAY;
