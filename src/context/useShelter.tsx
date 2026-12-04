import { createContext, useContext } from 'react';
import { ShelterResponse } from '../services/shelter';

export type ShelterState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; shelter: ShelterResponse | null };

export type ShelterContextValue = {
  shelterState: ShelterState;
  setShelter: (shelter: ShelterResponse) => void;
};

export const ShelterContext = createContext<ShelterContextValue | null>(null);

export const useShelter = () => {
  const context = useContext(ShelterContext);
  if (!context) {
    throw new Error('useShelter must be used within a ShelterProvider');
  }
  return context;
};
