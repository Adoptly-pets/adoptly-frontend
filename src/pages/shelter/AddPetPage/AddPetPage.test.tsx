import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AddPetPage from './AddPetPage';
import { createPet, uploadPetPhotos } from '../../../services/pets';
import { useShelter, type ShelterState } from '../../../context/useShelter';
import type { ShelterResponse } from '../../../services/shelter';

jest.mock('../../../services/pets');
const mockCreatePet = createPet as jest.MockedFunction<typeof createPet>;
const mockUploadPetPhotos = uploadPetPhotos as jest.MockedFunction<
  typeof uploadPetPhotos
>;

jest.mock('../../../context/useShelter');
const mockedUseShelter = useShelter as jest.MockedFunction<typeof useShelter>;

// Appends count or name so the counter and saved message can be asserted
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number; name?: string }) => {
      const value = options?.count ?? options?.name;
      return value === undefined ? key : `${key}:${value}`;
    },
    i18n: { language: 'uk', changeLanguage: jest.fn() },
  }),
}));

const ERRORS = [
  'shelter.pages.addPet.errors.nameRequired',
  'shelter.pages.addPet.errors.speciesRequired',
  'shelter.pages.addPet.errors.genderRequired',
  'shelter.pages.addPet.errors.ageRequired',
  'shelter.pages.addPet.errors.descriptionRequired',
  'shelter.pages.addPet.errors.photosRequired',
];

const PHOTOS_ERROR = 'shelter.pages.addPet.errors.photosRequired';

const addPhoto = () =>
  userEvent.upload(
    screen.getByLabelText(/shelter\.pages\.addPet\.photos\.add/),
    new File(['photo'], 'murka.png', { type: 'image/png' })
  );

const getNameInput = () =>
  screen.getByLabelText(/shelter\.pages\.addPet\.fields\.name/);

const getAgeInput = () =>
  screen.getByLabelText(/shelter\.pages\.addPet\.fields\.age\b/);

const SIZE_ERROR = 'shelter.pages.addPet.errors.sizeRequired';

const selectSpecies = (species: 'DOG' | 'CAT') =>
  userEvent.selectOptions(
    screen.getByRole('combobox', {
      name: /shelter\.pages\.addPet\.fields\.species/,
    }),
    species
  );

const querySizeSelect = () =>
  screen.queryByRole('combobox', {
    name: /shelter\.pages\.addPet\.fields\.size\b/,
  });

const getDescription = () =>
  screen.getByRole('textbox', {
    name: /shelter\.pages\.addPet\.fields\.description/,
  });

const submit = () =>
  userEvent.click(
    screen.getByRole('button', { name: 'shelter.pages.addPet.submit' })
  );

const renderPage = () =>
  render(
    <MemoryRouter>
      <AddPetPage />
    </MemoryRouter>
  );

// A cat needs no size, so these are all the required fields
const fillRequiredFields = async () => {
  await userEvent.type(getNameInput(), 'Murka');
  await selectSpecies('CAT');
  await userEvent.click(
    screen.getByRole('radio', {
      name: 'shelter.pages.addPet.options.gender.FEMALE',
    })
  );
  await userEvent.type(getAgeInput(), '3');
  await userEvent.type(getDescription(), 'Calm cat');
  await addPhoto();
};

const getArrivalMonth = () =>
  screen.getByRole('combobox', {
    name: 'shelter.pages.addPet.fields.arrivalMonth',
  });

const getArrivalYear = () =>
  screen.getByRole('combobox', {
    name: 'shelter.pages.addPet.fields.arrivalYear',
  });

const ARRIVAL_INCOMPLETE = 'shelter.pages.addPet.errors.arrivalIncomplete';
const ARRIVAL_FUTURE = 'shelter.pages.addPet.errors.arrivalFuture';

describe('AddPetPage', () => {
  beforeEach(() => {
    mockCreatePet.mockReset();
    mockCreatePet.mockResolvedValue({ id: 12 });
    mockUploadPetPhotos.mockReset();
    // Only the id and status are read from the shelter
    mockedUseShelter.mockReturnValue({
      shelterState: {
        status: 'success',
        shelter: { id: 7, status: 'APPROVED' } as ShelterResponse,
      },
      setShelter: jest.fn(),
    });
    // jsdom has no object URLs; the photo preview needs one
    URL.createObjectURL = jest.fn(() => 'blob:preview');
    URL.revokeObjectURL = jest.fn();
  });

  describe('without a shelter to add the pet to', () => {
    const mockShelterState = (shelterState: ShelterState) =>
      mockedUseShelter.mockReturnValue({ shelterState, setShelter: jest.fn() });

    const querySubmitButton = () =>
      screen.queryByRole('button', { name: 'shelter.pages.addPet.submit' });

    test('shows a loading message while the shelter is loading', () => {
      mockShelterState({ status: 'loading' });

      renderPage();

      expect(screen.getByText('common.loading')).toBeInTheDocument();
      expect(querySubmitButton()).not.toBeInTheDocument();
    });

    test('shows an error when the shelter is not loaded', () => {
      mockShelterState({ status: 'error' });

      renderPage();

      expect(screen.getByRole('alert')).toHaveTextContent(
        'shelter.pages.addPet.errors.shelterLoadError'
      );
      expect(querySubmitButton()).not.toBeInTheDocument();
    });

    test('asks to fill in the profile when there is no shelter yet', () => {
      mockShelterState({ status: 'success', shelter: null });

      renderPage();

      expect(
        screen.getByText(/shelter\.pages\.addPet\.noProfile/)
      ).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'shelter.pages.addPet.goToProfile' })
      ).toHaveAttribute('href', '/uk/shelter/profile');
      expect(querySubmitButton()).not.toBeInTheDocument();
    });

    test('says pets can be added after the review while the profile is pending', () => {
      mockShelterState({
        status: 'success',
        shelter: { id: 7, status: 'PENDING' } as ShelterResponse,
      });

      renderPage();

      expect(
        screen.getByText('shelter.pages.addPet.profileUnderReview')
      ).toBeInTheDocument();
      expect(querySubmitButton()).not.toBeInTheDocument();
    });
  });

  test('fields are reachable by their labels', () => {
    renderPage();

    expect(
      screen.getByLabelText(/shelter\.pages\.addPet\.fields\.name/)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', {
        name: /shelter\.pages\.addPet\.fields\.species/,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('textbox', {
        name: /shelter\.pages\.addPet\.fields\.description/,
      })
    ).toBeInTheDocument();

    const gender = screen.getByRole('group', {
      name: /shelter\.pages\.addPet\.fields\.gender/,
    });
    expect(within(gender).getAllByRole('radio')).toHaveLength(2);
  });

  test('back link leads to the shelter pets list', () => {
    renderPage();

    expect(
      screen.getByRole('link', { name: 'shelter.pages.addPet.backToList' })
    ).toHaveAttribute('href', '/uk/shelter/pets');
  });

  test('species options use Species values', () => {
    renderPage();

    const select = screen.getByRole('combobox', {
      name: /shelter\.pages\.addPet\.fields\.species/,
    });
    const values = within(select)
      .getAllByRole('option')
      .map(option => option.getAttribute('value'));

    expect(values).toEqual(['', 'DOG', 'CAT']);
  });

  describe('validation', () => {
    test('empty submit shows an error for every required field', async () => {
      renderPage();

      await submit();

      for (const error of ERRORS) {
        expect(await screen.findByText(error)).toBeInTheDocument();
      }
      expect(getNameInput()).toHaveAttribute('aria-invalid', 'true');
      expect(getDescription()).toHaveAttribute('aria-invalid', 'true');
      screen
        .getAllByRole('radio')
        .forEach(radio =>
          expect(radio).toHaveAttribute('aria-invalid', 'true')
        );
    });

    test('filling a field clears its error', async () => {
      renderPage();
      await submit();
      expect(
        await screen.findByText('shelter.pages.addPet.errors.nameRequired')
      ).toBeInTheDocument();

      await userEvent.type(getNameInput(), 'Rex');

      expect(
        screen.queryByText('shelter.pages.addPet.errors.nameRequired')
      ).not.toBeInTheDocument();
      expect(getNameInput()).toHaveAttribute('aria-invalid', 'false');
    });

    test('valid form submits without errors', async () => {
      renderPage();

      await userEvent.type(getNameInput(), 'Rex');
      await selectSpecies('DOG');
      await userEvent.selectOptions(querySizeSelect()!, 'MEDIUM');
      await userEvent.click(
        screen.getByRole('radio', {
          name: 'shelter.pages.addPet.options.gender.MALE',
        })
      );
      await userEvent.type(getAgeInput(), '2');
      await userEvent.type(getDescription(), 'Friendly dog');
      await addPhoto();
      await submit();

      for (const error of [...ERRORS, SIZE_ERROR]) {
        expect(screen.queryByText(error)).not.toBeInTheDocument();
      }
    });

    test('name shorter than 2 characters shows an error', async () => {
      renderPage();

      await userEvent.type(getNameInput(), 'R');
      await submit();

      expect(
        await screen.findByText('shelter.pages.addPet.errors.nameTooShort')
      ).toBeInTheDocument();
    });

    test('name of only spaces shows the required error', async () => {
      renderPage();

      await userEvent.type(getNameInput(), '   ');
      await submit();

      expect(
        await screen.findByText('shelter.pages.addPet.errors.nameRequired')
      ).toBeInTheDocument();
    });

    test('name of 1 character with spaces shows the length error', async () => {
      renderPage();

      await userEvent.type(getNameInput(), ' R ');
      await submit();

      expect(
        await screen.findByText('shelter.pages.addPet.errors.nameTooShort')
      ).toBeInTheDocument();
    });

    test('description of only spaces shows the required error', async () => {
      renderPage();

      await userEvent.type(getDescription(), '   ');
      await submit();

      expect(
        await screen.findByText(
          'shelter.pages.addPet.errors.descriptionRequired'
        )
      ).toBeInTheDocument();
    });

    test('text fields limit their length', () => {
      renderPage();

      expect(getNameInput()).toHaveAttribute('maxLength', '100');
      expect(getDescription()).toHaveAttribute('maxLength', '2000');
      expect(
        screen.getByLabelText('shelter.pages.addPet.fields.breed')
      ).toHaveAttribute('maxLength', '100');
      expect(
        screen.getByLabelText('shelter.pages.addPet.fields.adoptionConditions')
      ).toHaveAttribute('maxLength', '1000');
    });

    test.each([
      ['0', 'YEARS', 'ageYearsRange'],
      ['31', 'YEARS', 'ageYearsRange'],
      ['12', 'MONTHS', 'ageMonthsRange'],
      ['1.5', 'YEARS', 'ageYearsRange'],
      ['2.5', 'MONTHS', 'ageMonthsRange'],
    ])('age %s %s shows the range error', async (age, unit, error) => {
      renderPage();

      await userEvent.type(getAgeInput(), age);
      await userEvent.selectOptions(
        screen.getByLabelText('shelter.pages.addPet.fields.ageUnit'),
        unit
      );
      await submit();

      expect(
        await screen.findByText(`shelter.pages.addPet.errors.${error}`)
      ).toBeInTheDocument();
    });

    test.each([
      ['1', 'YEARS'],
      ['30', 'YEARS'],
      ['0', 'MONTHS'],
      ['11', 'MONTHS'],
    ])('age %s %s is accepted', async (age, unit) => {
      renderPage();
      await fillRequiredFields();

      await userEvent.clear(getAgeInput());
      await userEvent.type(getAgeInput(), age);
      await userEvent.selectOptions(
        screen.getByLabelText('shelter.pages.addPet.fields.ageUnit'),
        unit
      );
      await submit();

      await waitFor(() => expect(mockCreatePet).toHaveBeenCalled());
    });

    test('changing the unit re-checks the age after submit', async () => {
      renderPage();
      await userEvent.type(getAgeInput(), '20');
      await userEvent.selectOptions(
        screen.getByLabelText('shelter.pages.addPet.fields.ageUnit'),
        'MONTHS'
      );
      await submit();
      expect(
        await screen.findByText('shelter.pages.addPet.errors.ageMonthsRange')
      ).toBeInTheDocument();

      await userEvent.selectOptions(
        screen.getByLabelText('shelter.pages.addPet.fields.ageUnit'),
        'YEARS'
      );

      await waitFor(() =>
        expect(
          screen.queryByText('shelter.pages.addPet.errors.ageMonthsRange')
        ).not.toBeInTheDocument()
      );
      expect(getAgeInput()).toHaveAttribute('aria-invalid', 'false');
    });
  });

  describe('photos', () => {
    // Every required field except the photo
    const fillAllButPhoto = async () => {
      await userEvent.type(getNameInput(), 'Murka');
      await selectSpecies('CAT');
      await userEvent.click(
        screen.getByRole('radio', {
          name: 'shelter.pages.addPet.options.gender.FEMALE',
        })
      );
      await userEvent.type(getAgeInput(), '3');
      await userEvent.type(getDescription(), 'Calm cat');
    };

    test('submit without a photo shows an error and saves nothing', async () => {
      renderPage();
      await fillAllButPhoto();

      await submit();

      expect(await screen.findByRole('alert')).toHaveTextContent(PHOTOS_ERROR);
      expect(mockCreatePet).not.toHaveBeenCalled();
    });

    test('adding a photo clears the error', async () => {
      renderPage();
      await fillAllButPhoto();
      await submit();
      expect(await screen.findByText(PHOTOS_ERROR)).toBeInTheDocument();

      await addPhoto();

      await waitFor(() =>
        expect(screen.queryByText(PHOTOS_ERROR)).not.toBeInTheDocument()
      );
    });
  });

  describe('size', () => {
    test('is hidden until Dog is selected', async () => {
      renderPage();
      expect(querySizeSelect()).not.toBeInTheDocument();

      await selectSpecies('CAT');
      expect(querySizeSelect()).not.toBeInTheDocument();

      await selectSpecies('DOG');
      expect(querySizeSelect()).toBeInTheDocument();
    });

    test('options use Size values', async () => {
      renderPage();
      await selectSpecies('DOG');

      const values = within(querySizeSelect()!)
        .getAllByRole('option')
        .map(option => option.getAttribute('value'));

      expect(values).toEqual(['', 'SMALL', 'MEDIUM', 'LARGE']);
    });

    test('is required for a dog', async () => {
      renderPage();
      await selectSpecies('DOG');
      await submit();

      expect(await screen.findByText(SIZE_ERROR)).toBeInTheDocument();
      expect(querySizeSelect()).toHaveAttribute('aria-invalid', 'true');
    });

    test('switching to Cat drops the size from submitted data', async () => {
      renderPage();

      await userEvent.type(getNameInput(), 'Murka');
      await selectSpecies('DOG');
      await userEvent.selectOptions(querySizeSelect()!, 'LARGE');
      await selectSpecies('CAT');
      await userEvent.click(
        screen.getByRole('radio', {
          name: 'shelter.pages.addPet.options.gender.FEMALE',
        })
      );
      await userEvent.type(getAgeInput(), '3');
      await userEvent.type(getDescription(), 'Calm cat');
      await addPhoto();
      await submit();

      expect(querySizeSelect()).not.toBeInTheDocument();
      expect(mockCreatePet).toHaveBeenCalledTimes(1);
      expect(mockCreatePet.mock.calls[0][1]).not.toHaveProperty('size');
    });
  });

  test('age unit labels follow the entered number', async () => {
    renderPage();

    expect(
      screen.getByText('shelter.pages.addPet.options.ageUnit.YEARS:0')
    ).toBeInTheDocument();

    await userEvent.type(getAgeInput(), '5');

    expect(
      screen.getByText('shelter.pages.addPet.options.ageUnit.YEARS:5')
    ).toBeInTheDocument();
    expect(
      screen.getByText('shelter.pages.addPet.options.ageUnit.MONTHS:5')
    ).toBeInTheDocument();
  });

  test('description counter shows remaining characters', async () => {
    renderPage();

    expect(
      screen.getByText('shelter.pages.addPet.counter:2000')
    ).toBeInTheDocument();

    await userEvent.type(getDescription(), 'Rex');

    expect(
      screen.getByText('shelter.pages.addPet.counter:1997')
    ).toBeInTheDocument();
  });

  describe('spayed/neutered switch', () => {
    const getSwitch = () =>
      screen.getByRole('switch', {
        name: 'shelter.pages.addPet.fields.spayedNeutered',
      });

    test('is off by default', () => {
      renderPage();

      expect(getSwitch()).not.toBeChecked();
    });

    test.each([
      ['untouched', false, 0],
      ['turned on', true, 1],
    ])('submits %s switch as %s', async (_, expected, clicks) => {
      renderPage();

      await fillRequiredFields();
      for (let i = 0; i < clicks; i++) {
        await userEvent.click(getSwitch());
      }
      await submit();

      expect(mockCreatePet).toHaveBeenCalledTimes(1);
      expect(mockCreatePet.mock.calls[0][1]).toMatchObject({
        isSterilized: expected,
      });
    });
  });

  describe('arrival date', () => {
    beforeEach(() => {
      // Real timers keep running so userEvent doesn't hang
      jest.useFakeTimers({ advanceTimers: true });
      jest.setSystemTime(new Date(2026, 10, 15)); // 15 November 2026
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('years go from the current year back 30', () => {
      renderPage();

      const years = within(getArrivalYear())
        .getAllByRole('option')
        .map(option => option.getAttribute('value'))
        .filter(Boolean);

      expect(years).toHaveLength(31);
      expect(years[0]).toBe('2026');
      expect(years[30]).toBe('1996');
    });

    test('only month or only year shows the incomplete error', async () => {
      renderPage();

      await userEvent.selectOptions(getArrivalMonth(), '5');
      await submit();

      expect(await screen.findByText(ARRIVAL_INCOMPLETE)).toBeInTheDocument();
      expect(getArrivalMonth()).toHaveAttribute('aria-invalid', 'true');
      expect(getArrivalYear()).toHaveAttribute('aria-invalid', 'true');
    });

    test('choosing the missing part clears the error', async () => {
      renderPage();

      await userEvent.selectOptions(getArrivalYear(), '2025');
      await submit();
      expect(await screen.findByText(ARRIVAL_INCOMPLETE)).toBeInTheDocument();

      await userEvent.selectOptions(getArrivalMonth(), '5');

      expect(screen.queryByText(ARRIVAL_INCOMPLETE)).not.toBeInTheDocument();
      expect(getArrivalMonth()).toHaveAttribute('aria-invalid', 'false');
      expect(getArrivalYear()).toHaveAttribute('aria-invalid', 'false');
    });

    test('a month later than now shows the future error', async () => {
      renderPage();

      await userEvent.selectOptions(getArrivalMonth(), '12');
      await userEvent.selectOptions(getArrivalYear(), '2026');
      await submit();

      expect(await screen.findByText(ARRIVAL_FUTURE)).toBeInTheDocument();
    });

    test('current month submits arrival as numbers', async () => {
      renderPage();

      await fillRequiredFields();
      await userEvent.selectOptions(getArrivalMonth(), '11');
      await userEvent.selectOptions(getArrivalYear(), '2026');
      await submit();

      expect(mockCreatePet).toHaveBeenCalledTimes(1);
      expect(mockCreatePet.mock.calls[0][1]).toMatchObject({
        arrivalMonth: 11,
        arrivalYear: 2026,
      });
    });
  });

  describe('submit', () => {
    const getSubmitButton = () =>
      screen.getByRole('button', { name: 'shelter.pages.addPet.submit' });

    test('creates the pet for the shelter from the dashboard', async () => {
      renderPage();

      await fillRequiredFields();
      await submit();

      expect(mockCreatePet).toHaveBeenCalledWith(7, expect.any(Object));
    });

    test('sends birth date instead of age', async () => {
      jest.useFakeTimers({ advanceTimers: true });
      jest.setSystemTime(new Date(2026, 10, 15)); // 15 November 2026
      renderPage();

      await fillRequiredFields(); // age: 3 years
      await submit();

      const payload = mockCreatePet.mock.calls[0][1];
      expect(payload).toMatchObject({ birthYear: 2023, birthMonth: 11 });
      expect(payload).not.toHaveProperty('ageValue');
      expect(payload).not.toHaveProperty('ageUnit');
      jest.useRealTimers();
    });

    test('sends name and description without outer spaces', async () => {
      renderPage();

      await fillRequiredFields();
      await userEvent.type(getNameInput(), '  ');
      await userEvent.type(getDescription(), '  ');
      await submit();

      expect(mockCreatePet.mock.calls[0][1]).toMatchObject({
        name: 'Murka',
        description: 'Calm cat',
      });
    });

    test('leaves out empty breed and adoption conditions', async () => {
      renderPage();

      await fillRequiredFields();
      await submit();

      const payload = mockCreatePet.mock.calls[0][1];
      expect(payload.breed).toBeUndefined();
      expect(payload.adoptionConditions).toBeUndefined();
    });

    test('sends breed when it is filled in', async () => {
      renderPage();

      await fillRequiredFields();
      await userEvent.type(
        screen.getByLabelText('shelter.pages.addPet.fields.breed'),
        'Siamese'
      );
      await submit();

      expect(mockCreatePet.mock.calls[0][1]).toMatchObject({
        breed: 'Siamese',
      });
    });

    describe('when saving fails', () => {
      // The page logs the failure; keep the test output clean
      beforeEach(() => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
      });

      afterEach(() => {
        jest.restoreAllMocks();
      });

      test('shows a server error and keeps the form', async () => {
        mockCreatePet.mockRejectedValueOnce({
          type: 'server',
          status: 500,
          message: 'Server error',
        });
        renderPage();

        await fillRequiredFields();
        await submit();

        expect(await screen.findByRole('alert')).toHaveTextContent(
          'errors.serverError'
        );
        expect(getNameInput()).toHaveValue('Murka');
        expect(screen.getByAltText('murka.png')).toBeInTheDocument();
        expect(mockUploadPetPhotos).not.toHaveBeenCalled();
      });

      test('keeps the pet and says it is saved without photos when photos fail to upload', async () => {
        mockUploadPetPhotos.mockRejectedValueOnce({
          type: 'server',
          status: 413,
          message: 'Payload too large',
        });
        renderPage();

        await fillRequiredFields();
        await submit();

        expect(await screen.findByRole('alert')).toHaveTextContent(
          'shelter.pages.addPet.savedWithoutPhotos:Murka'
        );
        expect(getNameInput()).toHaveValue('');
        expect(screen.queryByAltText('murka.png')).not.toBeInTheDocument();
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
      });

      test('hides the saved without photos message on the next save', async () => {
        mockUploadPetPhotos.mockRejectedValueOnce({
          type: 'network',
          message: 'Network error',
        });
        renderPage();

        await fillRequiredFields();
        await submit();
        await screen.findByRole('alert');
        // user-event still remembers the age typed before reset(), so clear it first
        await userEvent.clear(getAgeInput());
        await fillRequiredFields();
        await submit();

        await waitFor(() =>
          expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        );
        expect(mockCreatePet).toHaveBeenCalledTimes(2);
      });

      test('shows a network error when there is no connection', async () => {
        mockCreatePet.mockRejectedValueOnce({
          type: 'network',
          message: 'Network error',
        });
        renderPage();

        await fillRequiredFields();
        await submit();

        expect(await screen.findByRole('alert')).toHaveTextContent(
          'errors.networkError'
        );
      });

      test('hides the error after a successful retry', async () => {
        mockCreatePet.mockRejectedValueOnce({
          type: 'network',
          message: 'Network error',
        });
        renderPage();

        await fillRequiredFields();
        await submit();
        await screen.findByRole('alert');
        await submit();

        await waitFor(() =>
          expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        );
      });
    });

    test('uploads the form photos to the created pet', async () => {
      renderPage();

      await fillRequiredFields();
      await submit();

      await waitFor(() => expect(mockUploadPetPhotos).toHaveBeenCalled());
      const [shelterId, petId, photos] = mockUploadPetPhotos.mock.calls[0];
      expect(shelterId).toBe(7);
      expect(petId).toBe(12);
      expect(photos.map(photo => photo.name)).toEqual(['murka.png']);
    });

    test('does not send the photos with the pet data', async () => {
      renderPage();

      await fillRequiredFields();
      await submit();

      expect(mockCreatePet.mock.calls[0][1]).not.toHaveProperty('photos');
    });

    test('disables the save button while saving', async () => {
      mockCreatePet.mockReturnValueOnce(new Promise(() => {}));
      renderPage();

      await fillRequiredFields();
      expect(getSubmitButton()).toBeEnabled();
      await submit();

      expect(getSubmitButton()).toBeDisabled();
    });
  });

  describe('after saving', () => {
    const SAVED = 'shelter.pages.addPet.saved:Murka';

    beforeEach(() => {
      // Real timers keep running so userEvent doesn't hang
      jest.useFakeTimers({ advanceTimers: true });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('shows the saved message, clears the form and focuses the name', async () => {
      renderPage();

      await fillRequiredFields();
      await submit();

      // Focus is set in an effect after the save
      await waitFor(() => expect(getNameInput()).toHaveFocus());
      expect(screen.getByRole('status')).toHaveTextContent(SAVED);
      expect(getNameInput()).toHaveValue('');
      expect(screen.queryByAltText('murka.png')).not.toBeInTheDocument();
    });

    test('hides the saved message after 5 seconds', async () => {
      renderPage();

      await fillRequiredFields();
      await submit();
      // The effect that starts the timer has run once the name is focused
      await waitFor(() => expect(getNameInput()).toHaveFocus());
      expect(screen.getByRole('status')).toHaveTextContent(SAVED);

      act(() => {
        jest.advanceTimersByTime(5000);
      });

      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    test('shows no saved message when saving fails', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      mockCreatePet.mockRejectedValueOnce({
        type: 'server',
        status: 500,
        message: 'Server error',
      });
      renderPage();

      await fillRequiredFields();
      await submit();

      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
      jest.restoreAllMocks();
    });
  });
});
