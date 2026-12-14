import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('../src/shared/observability/performance', () => ({
  startJsThreadFreezeMonitor: jest.fn(),
  stopJsThreadFreezeMonitor: jest.fn(),
  trackAppStartup: jest.fn(),
  withLatencyMetric: jest.fn((_name: string, fn: () => unknown) => fn()),
}));

jest.mock('../src/shared/observability/sentry', () => ({
  initSentry: jest.fn(),
  registerNavigationTracing: jest.fn(),
  setSentryUserContext: jest.fn(),
  Sentry: {
    addBreadcrumb: jest.fn(),
    captureException: jest.fn(),
    captureMessage: jest.fn(),
    wrap: (c: unknown) => c,
  },
}));

jest.mock('../src/Main', () => {
  const { Text } = require('react-native');
  return () => <Text>App Root Mounted</Text>;
});

import App from '../App';

describe('App', () => {
  it('renders root providers and Main without crashing', async () => {
    const { findByText } = await render(<App />);
    expect(await findByText('App Root Mounted')).toBeTruthy();
  });
});
