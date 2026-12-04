import { render, screen } from '@testing-library/react';
import ShelterProfilePage from './ShelterProfilePage';
import { useShelter, type ShelterState } from '../../../context/useShelter';
import type { ShelterResponse } from '../../../services/shelter';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('../../../context/useShelter');

// The form has its own tests; here we only check what the page passes to it.
// Like the real form, the mock takes its starting values from savedShelter
// only when it mounts.
jest.mock(
  '../../../components/shelter/ShelterProfileForm/ShelterProfileForm',
  () => {
    const { useState } = jest.requireActual('react');
    const MockForm = (props: { savedShelter: ShelterResponse | null }) => {
      const [savedShelter] = useState(props.savedShelter);
      return <p>form for {savedShelter ? savedShelter.slug : 'new'}</p>;
    };
    return { __esModule: true, default: MockForm };
  }
);

const mockedUseShelter = useShelter as jest.MockedFunction<typeof useShelter>;

const mockShelterState = (shelterState: ShelterState) => {
  mockedUseShelter.mockReturnValue({ shelterState, setShelter: jest.fn() });
};

const shelter = { id: 7, slug: 'happy-paws' } as ShelterResponse;

describe('ShelterProfilePage', () => {
  test('shows a loading message and no form while loading', () => {
    mockShelterState({ status: 'loading' });

    render(<ShelterProfilePage />);

    expect(screen.getByText('common.loading')).toBeInTheDocument();
    expect(screen.queryByText(/form for/)).not.toBeInTheDocument();
  });

  test('shows an error and no form when loading fails', () => {
    mockShelterState({ status: 'error' });

    render(<ShelterProfilePage />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'shelter.pages.profile.loadError'
    );
    expect(screen.queryByText(/form for/)).not.toBeInTheDocument();
  });

  test('shows the empty form when there is no shelter yet', () => {
    mockShelterState({ status: 'success', shelter: null });

    render(<ShelterProfilePage />);

    expect(screen.getByText('form for new')).toBeInTheDocument();
  });

  test('passes the saved shelter to the form', () => {
    mockShelterState({ status: 'success', shelter });

    render(<ShelterProfilePage />);

    expect(screen.getByText('form for happy-paws')).toBeInTheDocument();
  });

  test('re-creates the form in edit mode once the shelter is created', () => {
    mockShelterState({ status: 'success', shelter: null });
    const { rerender } = render(<ShelterProfilePage />);

    mockShelterState({ status: 'success', shelter });
    rerender(<ShelterProfilePage />);

    expect(screen.getByText('form for happy-paws')).toBeInTheDocument();
  });
});
