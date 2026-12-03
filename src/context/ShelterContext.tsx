import { ReactNode, useState, useEffect } from 'react';
import { getMyShelter, ShelterResponse } from '../services/shelter';
import { ShelterContext, ShelterState } from './useShelter';

export const ShelterProvider = ({ children }: { children: ReactNode }) => {
  const [shelterState, setShelterState] = useState<ShelterState>({
    status: 'loading',
  });

  useEffect(() => {
    let ignored = false;
    getMyShelter()
      .then(shelter => {
        if (!ignored) {
          setShelterState({ status: 'success', shelter });
        }
      })
      .catch(() => {
        if (!ignored) {
          setShelterState({ status: 'error' });
        }
      });
    return () => {
      ignored = true;
    };
  }, []);

  const setShelter = (shelter: ShelterResponse) => {
    setShelterState({ status: 'success', shelter });
  };

  return (
    <ShelterContext.Provider value={{ shelterState, setShelter }}>
      {children}
    </ShelterContext.Provider>
  );
};
