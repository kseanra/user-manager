import React, { ReactNode } from 'react';

// Task R-06: an error boundary with reset. See TASK.md.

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

// TODO(task R-06): catch render errors, show a fallback, and support reset and resetKeys.
export default class ErrorBoundary extends React.Component<ErrorBoundaryProps> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    throw new Error('ErrorBoundary is not implemented yet (task R-06)');
  }

  render() {
    return this.props.children;
  }
}
