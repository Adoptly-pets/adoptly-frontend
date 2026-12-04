import { lazy, Suspense } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import ErrorBoundary from './ErrorBoundary';

const ThrowingComponent = () => {
  throw new Error('Sync test error');
};

const MaybeThrowing = (props: { shouldThrow: boolean }) => {
  if (props.shouldThrow) throw new Error('Sync test error');
  return <div>Child content</div>;
};

describe('ErrorBoundary', () => {
  // React logs errors caught by boundaries to console.error.
  // Suppress that noise so it does not clutter test output.
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  test('renders children when no error occurs', () => {
    render(
      <ErrorBoundary resetKey="/a" fallback={<div>Fallback</div>}>
        <div>Child content</div>
      </ErrorBoundary>
    );

    expect(screen.getByText('Child content')).toBeInTheDocument();
    expect(screen.queryByText('Fallback')).not.toBeInTheDocument();
  });

  test('renders fallback when a child throws synchronously', () => {
    render(
      <ErrorBoundary resetKey="/a" fallback={<div>Fallback</div>}>
        <ThrowingComponent />
      </ErrorBoundary>
    );

    expect(screen.getByText('Fallback')).toBeInTheDocument();
    expect(screen.queryByText('Child content')).not.toBeInTheDocument();
  });

  test('renders fallback when a lazy import rejects', async () => {
    const FailingLazyComponent = lazy(() =>
      Promise.reject(new Error('Chunk load failed'))
    );

    render(
      <ErrorBoundary resetKey="/a" fallback={<div>Recovery UI</div>}>
        <Suspense fallback={<div>Loading</div>}>
          <FailingLazyComponent />
        </Suspense>
      </ErrorBoundary>
    );

    await waitFor(() => {
      expect(screen.getByText('Recovery UI')).toBeInTheDocument();
    });
    expect(screen.queryByText('Loading')).not.toBeInTheDocument();
  });

  test('shows the children again when resetKey changes after an error', () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/a" fallback={<div>Fallback</div>}>
        <MaybeThrowing shouldThrow={true} />
      </ErrorBoundary>
    );
    expect(screen.getByText('Fallback')).toBeInTheDocument();

    rerender(
      <ErrorBoundary resetKey="/b" fallback={<div>Fallback</div>}>
        <MaybeThrowing shouldThrow={false} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Child content')).toBeInTheDocument();
    expect(screen.queryByText('Fallback')).not.toBeInTheDocument();
  });

  test('keeps the fallback while resetKey stays the same', () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/a" fallback={<div>Fallback</div>}>
        <MaybeThrowing shouldThrow={true} />
      </ErrorBoundary>
    );

    rerender(
      <ErrorBoundary resetKey="/a" fallback={<div>Fallback</div>}>
        <MaybeThrowing shouldThrow={false} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Fallback')).toBeInTheDocument();
  });

  test('catches an error once when the new page throws right after the path changes', () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/a" fallback={<div>Fallback</div>}>
        <MaybeThrowing shouldThrow={false} />
      </ErrorBoundary>
    );

    rerender(
      <ErrorBoundary resetKey="/b" fallback={<div>Fallback</div>}>
        <MaybeThrowing shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Fallback')).toBeInTheDocument();
    const caughtLogs = consoleErrorSpy.mock.calls.filter(
      call => call[0] === 'ErrorBoundary caught an error:'
    );
    expect(caughtLogs).toHaveLength(1);
  });
});
