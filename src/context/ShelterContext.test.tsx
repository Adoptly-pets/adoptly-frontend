import { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ShelterProvider } from './ShelterContext';
import { useShelter } from './useShelter';
import { getMyShelter, type ShelterResponse } from '../services/shelter';

jest.mock('../services/shelter', () => ({
  getMyShelter: jest.fn(),
}));

const mockedGetMyShelter = getMyShelter as jest.MockedFunction<
  typeof getMyShelter
>;

// The provider passes the shelter on as is, so a partial object is enough
const shelter = { id: 7, slug: 'happy-paws' } as ShelterResponse;
const savedShelter = { id: 7, slug: 'sunny-paws' } as ShelterResponse;

const wrapper = (props: { children: ReactNode }) => (
  <ShelterProvider>{props.children}</ShelterProvider>
);

describe('ShelterProvider', () => {
  beforeEach(() => {
    mockedGetMyShelter.mockReset();
  });

  test('is loading until the request finishes', () => {
    mockedGetMyShelter.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useShelter(), { wrapper });

    expect(result.current.shelterState).toEqual({ status: 'loading' });
  });

  test('gives the loaded shelter', async () => {
    mockedGetMyShelter.mockResolvedValue(shelter);

    const { result } = renderHook(() => useShelter(), { wrapper });

    await waitFor(() =>
      expect(result.current.shelterState).toEqual({
        status: 'success',
        shelter,
      })
    );
  });

  test('gives null when the user has no shelter yet', async () => {
    mockedGetMyShelter.mockResolvedValue(null);

    const { result } = renderHook(() => useShelter(), { wrapper });

    await waitFor(() =>
      expect(result.current.shelterState).toEqual({
        status: 'success',
        shelter: null,
      })
    );
  });

  test('gives an error when the request fails', async () => {
    mockedGetMyShelter.mockRejectedValue({ type: 'network', message: '' });

    const { result } = renderHook(() => useShelter(), { wrapper });

    await waitFor(() =>
      expect(result.current.shelterState).toEqual({ status: 'error' })
    );
  });

  test('requests the shelter once', async () => {
    mockedGetMyShelter.mockResolvedValue(shelter);

    const { result, rerender } = renderHook(() => useShelter(), { wrapper });
    await waitFor(() =>
      expect(result.current.shelterState.status).toBe('success')
    );
    rerender();

    expect(mockedGetMyShelter).toHaveBeenCalledTimes(1);
  });

  test('setShelter replaces the shelter', async () => {
    mockedGetMyShelter.mockResolvedValue(shelter);

    const { result } = renderHook(() => useShelter(), { wrapper });
    await waitFor(() =>
      expect(result.current.shelterState.status).toBe('success')
    );
    act(() => result.current.setShelter(savedShelter));

    expect(result.current.shelterState).toEqual({
      status: 'success',
      shelter: savedShelter,
    });
  });

  test('setShelter gives a shelter to a user who had none', async () => {
    mockedGetMyShelter.mockResolvedValue(null);

    const { result } = renderHook(() => useShelter(), { wrapper });
    await waitFor(() =>
      expect(result.current.shelterState.status).toBe('success')
    );
    act(() => result.current.setShelter(shelter));

    expect(result.current.shelterState).toEqual({
      status: 'success',
      shelter,
    });
  });
});

describe('useShelter', () => {
  test('throws outside ShelterProvider', () => {
    // React logs the thrown error; keep the test output clean
    jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useShelter())).toThrow(
      'useShelter must be used within a ShelterProvider'
    );

    jest.restoreAllMocks();
  });
});
