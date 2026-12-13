import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ErrorBoundary from './ErrorBoundary';

// Task R-06: error boundary with reset.

let shouldThrow = true;

function Bomb({ label = 'Child content' }: { label?: string }) {
  if (shouldThrow) throw new Error('Boom');
  return <p>{label}</p>;
}

beforeEach(() => {
  shouldThrow = true;
  // React logs caught errors to console.error; keep the output readable.
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('renders its children when nothing throws', () => {
  shouldThrow = false;
  render(
    <ErrorBoundary>
      <Bomb />
    </ErrorBoundary>
  );
  expect(screen.getByText('Child content')).toBeInTheDocument();
});

test('shows the default fallback and reports the error', () => {
  const onError = jest.fn();
  render(
    <ErrorBoundary onError={onError}>
      <Bomb />
    </ErrorBoundary>
  );

  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('Something went wrong.');
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError.mock.calls[0][0]).toEqual(expect.objectContaining({ message: 'Boom' }));
  expect(onError.mock.calls[0][1]).toHaveProperty('componentStack');
});

test('Try again renders the children again', () => {
  render(
    <ErrorBoundary>
      <Bomb />
    </ErrorBoundary>
  );
  expect(screen.getByRole('alert')).toBeInTheDocument();

  shouldThrow = false;
  userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(screen.getByText('Child content')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('a custom fallback receives the error and a reset function', () => {
  render(
    <ErrorBoundary
      fallback={({ error, reset }) => (
        <div>
          <span>Custom: {error.message}</span>
          <button onClick={reset}>Reload section</button>
        </div>
      )}
    >
      <Bomb />
    </ErrorBoundary>
  );

  expect(screen.getByText('Custom: Boom')).toBeInTheDocument();
  shouldThrow = false;
  userEvent.click(screen.getByRole('button', { name: 'Reload section' }));
  expect(screen.getByText('Child content')).toBeInTheDocument();
});

test('changing resetKeys resets a boundary that shows an error', () => {
  const { rerender } = render(
    <ErrorBoundary resetKeys={['/about']}>
      <Bomb />
    </ErrorBoundary>
  );
  expect(screen.getByRole('alert')).toBeInTheDocument();

  shouldThrow = false;
  rerender(
    <ErrorBoundary resetKeys={['/about']}>
      <Bomb />
    </ErrorBoundary>
  );
  expect(screen.getByRole('alert')).toBeInTheDocument(); // same keys: still showing the error

  rerender(
    <ErrorBoundary resetKeys={['/dashboard']}>
      <Bomb label="Dashboard" />
    </ErrorBoundary>
  );
  expect(screen.getByText('Dashboard')).toBeInTheDocument();
});

test('only the subtree inside the boundary is replaced', () => {
  render(
    <div>
      <h1>Page title</h1>
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    </div>
  );
  expect(screen.getByRole('heading', { name: 'Page title' })).toBeInTheDocument();
  expect(screen.getByRole('alert')).toBeInTheDocument();
});
