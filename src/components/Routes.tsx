/**
 * Routes component - Defines navigation structure
 * Manages auth vs app stacks based on login state
 */

import React from 'react';
import { Linking } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { navigationRef } from '../utils/NavigationService';
import { registerNavigationTracing, Sentry } from '../shared/observability/sentry';
import { logger } from '../shared/logger';
import NavBar from './NavBar';
import {
  CustomerForm,
  Customers,
  InvoiceForm,
  Invoices,
  ItemForm,
  Items,
  Login,
  Profile,
  SignUp,
  Splash,
  Dashboard,
  InvoiceDetails,
  InvoicePdfPreview,
  Payments,
  PaymentDetails,
  ManualPayment,
  Settings,
} from '../pages/index';
import type { BottomTabParamList, RootStackParamList } from '../types';
import { ChangePassword, ForgotPassword, ResetPassword, ResetTokenContext } from '../pages/authentication/RecoveryScreens';
import { parseResetLink } from '../pages/authentication/recoveryUtils';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<BottomTabParamList>();

/**
 * HomeTabs - Bottom tab navigation for main app
 */
const HomeTabs: React.FC = () => {
  return (
    <Tab.Navigator
      initialRouteName="dashboard"
      tabBar={(props) => <NavBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="dashboard" component={Dashboard} />
      <Tab.Screen name="invoices" component={Invoices} />
      <Tab.Screen name="payments" component={Payments} />
      <Tab.Screen name="customers" component={Customers} />
      <Tab.Screen name="items" component={Items} />
    </Tab.Navigator>
  );
};

/**
 * AppStack - Main app navigation (after login)
 */
const AppStack: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="splash" component={Splash} />
      <Stack.Screen name="home" component={HomeTabs} />
      <Stack.Screen name="customerForm" component={CustomerForm} />
      <Stack.Screen name="itemForm" component={ItemForm} />
      <Stack.Screen name="invoiceForm" component={InvoiceForm} />
      <Stack.Screen name="invoiceDetails" component={InvoiceDetails} />
      <Stack.Screen name="invoicePdfPreview" component={InvoicePdfPreview} />
      <Stack.Screen name="paymentDetails" component={PaymentDetails} />
      <Stack.Screen name="manualPayment" component={ManualPayment} />
      <Stack.Screen name="profile" component={Profile} />
      <Stack.Screen name="settings" component={Settings} />
      <Stack.Screen name="change-password" component={ChangePassword} />
      <Stack.Screen name="reset-password" component={ResetPassword} />
    </Stack.Navigator>
  );
};

/**
 * AuthStack - Authentication navigation (before login)
 */
const AuthStack: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" component={Login} />
      <Stack.Screen name="signup" component={SignUp} />
      <Stack.Screen name="forgot-password" component={ForgotPassword} />
      <Stack.Screen name="reset-password" component={ResetPassword} />
    </Stack.Navigator>
  );
};

interface RoutesProps {
  isLoggedIn: boolean;
}

/**
 * Routes - Main router component
 * Switches between auth and app stacks based on login state
 */
const Routes: React.FC<RoutesProps> = ({ isLoggedIn }) => {
  const navReadyAt = React.useRef<number>(0);
  const [resetToken, setResetToken] = React.useState<string | null>(null);
  const pendingLink = React.useRef(false);
  const clearResetToken = React.useCallback(() => setResetToken(null), []);

  const openPendingLink = React.useCallback(() => {
    if (pendingLink.current && navigationRef.isReady()) {
      pendingLink.current = false;
      navigationRef.navigate('reset-password');
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    let receivedWhileStarting = false;
    const handleUrl = (url: string) => {
      const link = parseResetLink(url, process.env.EXPO_PUBLIC_RESET_LINK_ORIGIN);
      if (!link || !active) return false;
      setResetToken(link.token);
      pendingLink.current = true;
      openPendingLink();
      return true;
    };
    const subscription = Linking.addEventListener('url', ({ url }) => {
      receivedWhileStarting = handleUrl(url) || receivedWhileStarting;
    });
    void Linking.getInitialURL().then((url) => {
      if (url && !receivedWhileStarting) handleUrl(url);
    }).catch(() => {
      if (active) {
        logger.warn('Unable to read the initial link', 'navigation');
      }
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [openPendingLink]);

  React.useEffect(() => {
    registerNavigationTracing(navigationRef);
  }, []);

  return (
    <ResetTokenContext.Provider value={{ token: resetToken, clear: clearResetToken }}>
    <NavigationContainer
      ref={navigationRef}
      onReady={() => {
        navReadyAt.current = performance.now();
        openPendingLink();
      }}
      onStateChange={() => {
        const route = navigationRef.getCurrentRoute();
        const now = performance.now();
        const transitionDurationMs = navReadyAt.current > 0 ? Math.round(now - navReadyAt.current) : 0;
        navReadyAt.current = now;

        const slowTransitionThreshold = __DEV__ ? 5000 : 700;
        if (transitionDurationMs > slowTransitionThreshold) {
          logger.warn('Slow screen transition detected', 'navigation', {
            routeName: route?.name,
            transitionDurationMs,
          });
        }

        Sentry.addBreadcrumb({
          category: 'navigation',
          message: `Route: ${route?.name ?? 'unknown'}`,
          level: 'info',
          data: {
            transitionDurationMs,
          },
        });
      }}
    >
      {isLoggedIn ? <AppStack /> : <AuthStack />}
    </NavigationContainer>
    </ResetTokenContext.Provider>
  );
};

export default Routes;
