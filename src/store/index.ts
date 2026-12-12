import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { persistStore, persistReducer } from 'redux-persist';
import {
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from 'redux-persist';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import authSlice from './slices/authSlice';
import customerSlice from './slices/customerSlice';
import invoiceSlice from './slices/invoiceSlice';
import itemSlice from './slices/itemSlice';
import userSlice from './slices/userSlice';
import { logout } from './slices/authSlice';
import { authApi } from './apis/authApi';
import { dataApi } from './apis/dataApi';

/**
 * Redux persist configuration
 * Persists the auth slice only (not API cache). persistReducer wraps the auth
 * reducer directly, so its whitelist would refer to auth's own keys, not 'auth'.
 */
const persistConfig = {
  key: 'auth',
  keyPrefix: 'persist.',
  // Auth credentials are small and belong in the platform keychain/keystore.
  storage: {
    getItem: async (key: string) => {
      const secureValue = await SecureStore.getItemAsync(key);
      if (secureValue !== null || key !== 'persist.auth') return secureValue;
      // Migrate existing sessions, then remove their plaintext copy.
      const legacyValue = await AsyncStorage.getItem('persist:auth');
      if (legacyValue === null) return null;
      try {
        await SecureStore.setItemAsync(key, legacyValue);
        await AsyncStorage.removeItem('persist:auth');
        return legacyValue;
      } catch (error) {
        await AsyncStorage.removeItem('persist:auth').catch(() => undefined);
        throw error;
      }
    },
    setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
    removeItem: (key: string) => SecureStore.deleteItemAsync(key),
  },
};

const persistedAuthReducer = persistReducer(persistConfig, authSlice);
const sessionListener = createListenerMiddleware();
sessionListener.startListening({
  actionCreator: logout,
  effect: (_action, listenerApi) => {
    listenerApi.dispatch(authApi.util.resetApiState());
    listenerApi.dispatch(dataApi.util.resetApiState());
  },
});

/**
 * Redux store configuration with RTK + RTK Query + Persistence
 * Combines traditional Redux slices with RTK Query APIs and offline support
 */
export const store = configureStore({
  reducer: {
    auth: persistedAuthReducer,
    customerUI: customerSlice,
    invoiceUI: invoiceSlice,
    itemUI: itemSlice,
    user: userSlice,
    [authApi.reducerPath]: authApi.reducer,
    [dataApi.reducerPath]: dataApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
        ignoredActionPaths: [
          'meta.arg',
          'payload.headers',
          'meta.baseQueryMeta.request',
          'meta.baseQueryMeta.response',
        ],
        ignoredPaths: ['auth.error'],
      },
    })
      .concat(authApi.middleware)
      .concat(dataApi.middleware)
      .concat(sessionListener.middleware),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export default store;
