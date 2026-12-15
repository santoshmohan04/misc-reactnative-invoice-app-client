/**
 * Splash screen with RTK Query data loading
 * Loads invoices, customers, and items on app initialization
 * Implements retry logic and graceful degradation
 */

import React, { useEffect, useState } from 'react';
import { ScrollView, BackHandler, StyleSheet, View, Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Logo from '../components/Logo';
import { useGetInvoicesQuery } from '../store/apis/dataApi';
import { useGetCustomersQuery } from '../store/apis/dataApi';
import { useGetItemsQuery } from '../store/apis/dataApi';
import type { RootStackParamList } from '../types';
import { useAppTheme } from '../theme/ThemeProvider';
import { AppButton } from '../shared/components/AppButton';
import { AppLoadingState } from '../shared/components/AppLoadingState';
import { AppErrorMessage } from '../shared/components/AppErrorMessage';
import { radius, spacing } from '../theme/tokens';

// Retry configuration
const RETRY_CONFIG = {
  MAX_RETRIES: 2,
  RETRY_DELAY_MS: 2000,
  LOAD_TIMEOUT_MS: 8000,
};

/**
 * Splash component with graceful degradation
 * Attempts to load all data with retry logic
 * Falls back to partial load instead of forcing app exit
 */
const Splash = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  
  // RTK Query hooks - automatically manage loading/error states
  const invoicesQuery = useGetInvoicesQuery({ page: 1, limit: 25, sortBy: 'createdAt', sortOrder: 'desc' });
  const customersQuery = useGetCustomersQuery({ page: 1, limit: 25, sortBy: 'name', sortOrder: 'asc' });
  const itemsQuery = useGetItemsQuery({ page: 1, limit: 25, sortBy: 'name', sortOrder: 'asc' });

  const [retryCount, setRetryCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingPhase, setIsLoadingPhase] = useState(true);

  // Monitor all queries and transition to home when ready
  useEffect(() => {
    const checkLoadStatus = async () => {
      // Track which assets loaded successfully
      const loadedAssets = {
        invoices: invoicesQuery.isSuccess,
        customers: customersQuery.isSuccess,
        items: itemsQuery.isSuccess,
      };

      // Check if all queries are done (not pending)
      const allQueriesDone =
        invoicesQuery.status !== 'pending' &&
        customersQuery.status !== 'pending' &&
        itemsQuery.status !== 'pending';

      if (!allQueriesDone) {
        // Still loading
        return;
      }

      // Determine if we have minimum viable load (at least invoices + customers)
      const hasMinimalLoad = loadedAssets.invoices;

      if (!hasMinimalLoad) {
        handleLoadError();
        return;
      }

      // Success - navigate to home
      setIsLoadingPhase(false);
      // Small delay for better UX before navigation
      setTimeout(() => {
        navigation.replace('home');
      }, 300);
    };

    checkLoadStatus();
  }, [
    invoicesQuery.status,
    customersQuery.status,
    itemsQuery.status,
    navigation,
  ]);

  const handleLoadError = async () => {
    const canRetry = retryCount < RETRY_CONFIG.MAX_RETRIES;

    if (canRetry) {
      // Show retry message
      setError(
        `Loading data failed. Retrying... (${retryCount + 1}/${RETRY_CONFIG.MAX_RETRIES})`,
      );
      setRetryCount(retryCount + 1);

      // Wait before retrying
      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_CONFIG.RETRY_DELAY_MS),
      );

      // Trigger retry by refetching
      invoicesQuery.refetch();
      customersQuery.refetch();
      itemsQuery.refetch();
    } else {
      // No more retries - proceed with degraded state
      setError('Some data could not be loaded. Check your connection and try again.');
      setIsLoadingPhase(false);
      setRetryCount(0);

      // Auto-proceed after showing error
      setTimeout(() => {
        navigation.replace('home');
      }, 3000);
    }
  };

  const handleRetry = () => {
    setRetryCount(0);
    setError(null);
    setIsLoadingPhase(true);
    invoicesQuery.refetch();
    customersQuery.refetch();
    itemsQuery.refetch();
  };

  // Back button - prevent going back from splash
  useEffect(() => {
    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      () => true,
    );
    return () => backHandler.remove();
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <View style={[styles.card, {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          padding: spacing.md,
          borderRadius: radius.card,
        }]}>
          <Logo />

          {isLoadingPhase && (
            <AppLoadingState message={error ?? 'Loading your data...'} size="small" />
          )}

          {error && !isLoadingPhase && (
            <View style={styles.errorContainer}>
              <AppErrorMessage message="Some data could not be loaded" />
              <Text style={[styles.errorMessage, { color: colors.textSecondary }]}>{error}</Text>
              <Text style={[styles.infoText, { color: colors.textSecondary }]}>
                The app will start shortly with limited functionality.
              </Text>
              <AppButton title="Retry Now" variant="outline" onPress={handleRetry} />
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  card: {
    borderWidth: 1,
  },
  errorContainer: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  errorMessage: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  infoText: {
    fontSize: 12,
    fontStyle: 'italic',
    marginBottom: spacing.md,
  },
});

export default Splash;
