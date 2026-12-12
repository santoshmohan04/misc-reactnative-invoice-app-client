/**
 * Environment configuration for the mobile app
 * Automatically selects API URL based on environment
 */

import { Platform } from 'react-native';
import Constants from 'expo-constants';

// 10.0.2.2 is the special alias to your host loopback interface for Android Emulators
const DEV_API_URL = Platform.OS === 'android' ? 'http://10.0.2.2:3333' : 'http://localhost:3333';


const ENV = {
  dev: {
    apiUrl: DEV_API_URL,
    apiTimeout: 30000,
  },
  staging: {
    apiUrl: 'https://staging-api.invoice-app.com',
    apiTimeout: 30000,
  },
  prod: {
    apiUrl: 'https://miscnodeapis.misctechapps.org',
    apiTimeout: 30000,
  },
};

type EnvironmentType = 'dev' | 'staging' | 'prod';

declare const process: {
  env: {
    EXPO_PUBLIC_ENV?: string;
    EXPO_PUBLIC_API_URL?: string;
  };
};

// Expo replaces these direct references in the client bundle. Reading through
// globalThis.process.env prevents EXPO_PUBLIC_* values from being inlined.
const runtimeEnv = {
  EXPO_PUBLIC_ENV: process.env.EXPO_PUBLIC_ENV,
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
};

// Get environment from process.env or default to production
const getEnvironment = (): EnvironmentType => {
  // Check EXPO_PUBLIC_ENV (Expo convention for public env vars)
  const env = runtimeEnv.EXPO_PUBLIC_ENV as EnvironmentType | undefined;
  if (env && env in ENV) {
    return env;
  }
  return 'prod';
};

export const getConfig = () => {
  const environment = getEnvironment();
  return ENV[environment];
};

const getApiUrlFromExpoConfig = (): string | null => {
  const extra = (Constants.expoConfig?.extra ?? null) as
    | { baseUrl?: string }
    | null;

  if (!extra) {
    return null;
  }

  return extra.baseUrl ?? null;
};

export const getApiUrl = () => {
  // Allow override via EXPO_PUBLIC_API_URL
  if (runtimeEnv.EXPO_PUBLIC_API_URL) {
    return runtimeEnv.EXPO_PUBLIC_API_URL;
  }

  const configApiUrl = getApiUrlFromExpoConfig();
  if (configApiUrl) {
    return configApiUrl;
  }

  return getConfig().apiUrl;
};

export const getApiTimeout = () => {
  return getConfig().apiTimeout;
};

export default {
  getConfig,
  getApiUrl,
  getApiTimeout,
};
