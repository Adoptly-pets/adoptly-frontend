import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import ShelterLayout from './ShelterLayout';
import { AuthProvider } from '../../../context/AuthContext';
import { getMyShelter, type ShelterResponse } from '../../../services/shelter';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'uk', changeLanguage: jest.fn() },
  }),
}));

jest.mock('../../../services/shelter', () => ({
  getMyShelter: jest.fn(),
}));

const mockedGetMyShelter = getMyShelter as jest.MockedFunction<
  typeof getMyShelter
>;

// The layout only shows the name; the rest of the shelter is not read here
const shelter = { id: 7, name: 'HappyPaws' } as ShelterResponse;

const renderDashboard = () =>
  render(
    <MemoryRouter initialEntries={['/uk/shelter/profile']}>
      <AuthProvider>
        <Routes>
          <Route path="/:lng/shelter" element={<ShelterLayout />}>
            <Route
              path="profile"
              element={<Link to="/uk/shelter/pets">to pets</Link>}
            />
            <Route
              path="pets"
              element={<Link to="/uk/shelter/profile">to profile</Link>}
            />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );

describe('ShelterLayout', () => {
  beforeEach(() => {
    mockedGetMyShelter.mockReset();
    mockedGetMyShelter.mockResolvedValue(shelter);
  });

  test('loads the shelter once while the owner moves between dashboard pages', async () => {
    renderDashboard();
    expect(
      await screen.findByRole('heading', { name: 'HappyPaws' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText('to pets'));
    fireEvent.click(await screen.findByText('to profile'));
    await screen.findByText('to pets');

    expect(mockedGetMyShelter).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('heading', { name: 'HappyPaws' })
    ).toBeInTheDocument();
  });
});
