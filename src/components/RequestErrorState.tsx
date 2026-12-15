import React from 'react';
import { AppErrorState } from '../shared/components/AppErrorState';

interface RequestErrorStateProps {
  message?: string;
  onRetry: () => void;
}

const RequestErrorState: React.FC<RequestErrorStateProps> = ({
  message = 'Could not load this information.',
  onRetry,
}) => <AppErrorState title="Could not load this information" message={message} onRetry={onRetry} retryLabel="Try again" />;

export default RequestErrorState;
