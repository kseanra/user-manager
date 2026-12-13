import React, { ReactNode } from 'react';
import { Alert, Button } from '@mui/material';

// Task R-06: an error boundary with reset.

export interface FallbackProps {
  /** The error that was thrown while rendering. */
  error: Error;
  /** Clear the error and render the children again. */
  reset: () => void;
}

export interface ErrorBoundaryProps {
  children?: ReactNode;
  /** Renders instead of the children after an error. A default fallback is used when omitted. */
  fallback?: (props: FallbackProps) => ReactNode;
  /** When any of these values changes (Object.is), a boundary that shows an error resets itself. */
  resetKeys?: unknown[];
  /** Called once for every error caught, for example to log it. */
  onError?: (error: Error, info: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

function keysChanged(a: unknown[] = [], b: unknown[] = []) {
  return a.length !== b.length || a.some((value, i) => !Object.is(value, b[i]));
}

function DefaultFallback({ reset }: FallbackProps) {
  return (
    <Alert
      severity="error"
      sx={{ m: 4 }}
      action={
        <Button color="inherit" size="small" onClick={reset}>
          Try again
        </Button>
      }
    >
      Something went wrong.
    </Alert>
  );
}

export default class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    this.props.onError?.(error, info);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    // Reset only when the keys change while an error is shown, so an error caused by the new
    // keys themselves isn't cleared on the next unrelated update.
    if (this.state.error && keysChanged(prevProps.resetKeys, this.props.resetKeys)) {
      this.reset();
    }
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (error) {
      const render = this.props.fallback ?? DefaultFallback;
      return render({ error, reset: this.reset });
    }
    return this.props.children;
  }
}
