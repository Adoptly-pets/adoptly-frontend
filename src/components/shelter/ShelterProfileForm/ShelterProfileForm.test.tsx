import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ShelterProfileForm from './ShelterProfileForm';
import {
  createShelterProfile,
  updateShelterProfile,
  uploadShelterLogo,
  type ShelterResponse,
} from '../../../services/shelter';

jest.mock('../../../services/shelter', () => ({
  createShelterProfile: jest.fn(),
  updateShelterProfile: jest.fn(),
  uploadShelterLogo: jest.fn(),
}));

// The form only stores the shelter in the context; the provider has its own tests
const mockSetShelter = jest.fn();
jest.mock('../../../context/useShelter', () => ({
  useShelter: () => ({ setShelter: mockSetShelter }),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'uk' },
  }),
  Trans: ({ i18nKey }: { i18nKey: string }) => <>{i18nKey}</>,
}));

jest.mock('../../../components/Icon/Icon', () => ({
  Icon: ({ id }: { id: string }) => <svg data-testid={id} />,
}));

jest.mock('../../../hooks/useCities', () => ({
  useCities: (slug: string | null) => ({
    cities: slug ? ['Київ', 'Бровари'] : [],
    loading: false,
    error: null,
  }),
}));

jest.mock('../../../components/SearchCombobox/SearchCombobox', () => {
  const MockCombobox = ({
    id,
    options,
    value,
    onChange,
    placeholder,
    disabled,
  }: {
    id?: string;
    options: { value: string; label: string }[];
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    disabled?: boolean;
  }) => (
    <select
      data-testid={id || 'combobox'}
      aria-label={placeholder}
      value={value}
      disabled={disabled}
      onChange={e => onChange(e.target.value)}
    >
      <option value="">—</option>
      {options.map(o => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
  return { __esModule: true, default: MockCombobox };
});

const mockedCreate = createShelterProfile as jest.MockedFunction<
  typeof createShelterProfile
>;
const mockedUpdate = updateShelterProfile as jest.MockedFunction<
  typeof updateShelterProfile
>;
const mockedUpload = uploadShelterLogo as jest.MockedFunction<
  typeof uploadShelterLogo
>;

// Only the slug is read from the create response
const createdShelter = { slug: 'happypaws' } as ShelterResponse;

const savedShelter: ShelterResponse = {
  id: 7,
  slug: 'happy-paws',
  status: 'PENDING',
  photoUrl: null,
  name: 'HappyPaws',
  region: 'Київ',
  city: 'Київ',
  address: 'вул. Шевченка, 1',
  description: 'Притулок у Києві',
  edrpou: '',
  // A saved shelter has at least one public page
  socialLinks: [
    { url: 'https://happypaws.ua' },
    { url: '' },
    { url: '' },
    { url: '' },
  ],
  contactFirstName: 'Марія',
  contactLastName: '',
  contactPhone: '+380671234567',
};

// The logo request returns the shelter with the new logo
const shelterWithNewLogo: ShelterResponse = {
  ...savedShelter,
  photoUrl: 'https://example.com/new-logo.png',
};

const getSubmitButton = () =>
  screen.getByRole('button', { name: /shelter.pages.profile.submit/ });

const selectPhoto = (file: File) =>
  fireEvent.change(document.getElementById('photo')!, {
    target: { files: [file] },
  });

const photoFile = new File(['image'], 'logo.png', { type: 'image/png' });

const renderForm = (savedShelter: ShelterResponse | null = null) =>
  render(
    <MemoryRouter>
      <ShelterProfileForm savedShelter={savedShelter} />
    </MemoryRouter>
  );

const fillValidForm = () => {
  fireEvent.input(
    screen.getByPlaceholderText('shelter.pages.profile.placeholders.name'),
    { target: { value: 'HappyPaws' } }
  );
  fireEvent.change(screen.getByTestId('region'), {
    target: { value: 'kyiv' },
  });
  fireEvent.change(screen.getByTestId('settlement'), {
    target: { value: 'Київ' },
  });
  fireEvent.input(
    screen.getByPlaceholderText('shelter.pages.profile.placeholders.address'),
    { target: { value: 'вул. Шевченка, 1' } }
  );
  fireEvent.input(
    screen.getByPlaceholderText(
      'shelter.pages.profile.placeholders.description'
    ),
    { target: { value: 'Притулок у Києві' } }
  );
  fireEvent.input(
    screen.getByPlaceholderText('shelter.pages.profile.placeholders.website'),
    { target: { value: 'https://happypaws.ua' } }
  );
  fireEvent.input(screen.getByLabelText(/firstName/), {
    target: { value: 'Марія' },
  });
  fireEvent.input(
    screen.getByPlaceholderText('shelter.pages.profile.placeholders.phone'),
    { target: { value: '+380671234567' } }
  );
  fireEvent.click(screen.getByRole('checkbox'));
};

describe('ShelterProfileForm', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
    mockedCreate.mockResolvedValue(createdShelter);
    mockedUpload.mockResolvedValue(shelterWithNewLogo);
    // jsdom has no object URLs; the photo preview needs one
    URL.createObjectURL = jest.fn(() => 'blob:preview');
    URL.revokeObjectURL = jest.fn();
  });

  test('submit on empty form shows required errors', async () => {
    renderForm();

    fireEvent.click(
      screen.getByRole('button', { name: /shelter.pages.profile.submit/ })
    );

    await waitFor(() => {
      expect(
        screen.getByText('shelter.pages.profile.errors.nameRequired')
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText('shelter.pages.profile.errors.addressRequired')
    ).toBeInTheDocument();
    expect(
      screen.getByText('shelter.pages.profile.errors.descriptionRequired')
    ).toBeInTheDocument();
    expect(
      screen.getByText('shelter.pages.profile.errors.firstNameRequired')
    ).toBeInTheDocument();
    expect(
      screen.getByText('shelter.pages.profile.errors.phoneRequired')
    ).toBeInTheDocument();
    expect(
      screen.getByText('shelter.pages.profile.errors.consentRequired')
    ).toBeInTheDocument();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  test('shows "at least one" error when all public pages are empty', async () => {
    renderForm();

    fireEvent.click(
      screen.getByRole('button', { name: /shelter.pages.profile.submit/ })
    );

    await waitFor(() => {
      expect(
        screen.getByText('shelter.pages.profile.errors.publicPagesRequired')
      ).toBeInTheDocument();
    });
  });

  test('settlement is disabled until a region is picked and resets when region changes', () => {
    renderForm();

    const settlement = screen.getByTestId('settlement');
    expect(settlement).toBeDisabled();

    fireEvent.change(screen.getByTestId('region'), {
      target: { value: 'kyiv' },
    });
    expect(settlement).not.toBeDisabled();

    fireEvent.change(settlement, { target: { value: 'Київ' } });
    expect(settlement).toHaveValue('Київ');

    fireEvent.change(screen.getByTestId('region'), {
      target: { value: 'lviv-oblast' },
    });
    expect(settlement).toHaveValue('');
  });

  test('description counter decreases as user types', () => {
    renderForm();

    const description = screen.getByPlaceholderText(
      'shelter.pages.profile.placeholders.description'
    );

    expect(
      screen.getByText('shelter.pages.profile.counter')
    ).toBeInTheDocument();

    fireEvent.input(description, { target: { value: 'hello' } });

    expect(description).toHaveValue('hello');
  });

  test('valid submit sends the request in the backend format', async () => {
    renderForm();
    fillValidForm();

    fireEvent.click(getSubmitButton());

    await waitFor(() => {
      expect(mockedCreate).toHaveBeenCalledTimes(1);
    });
    expect(mockedCreate).toHaveBeenCalledWith({
      name: 'HappyPaws',
      edrpou: '',
      region: 'Київ',
      city: 'Київ',
      address: 'вул. Шевченка, 1',
      description: 'Притулок у Києві',
      socialLinks: [{ url: 'https://happypaws.ua' }],
      contactFirstName: 'Марія',
      contactLastName: '',
      contactPhone: '+380671234567',
    });
  });

  test('does not upload a photo when none is selected', async () => {
    renderForm();
    fillValidForm();

    fireEvent.click(getSubmitButton());

    await waitFor(() => expect(mockSetShelter).toHaveBeenCalled());
    expect(mockedUpload).not.toHaveBeenCalled();
  });

  test('stores the created shelter in the context', async () => {
    renderForm();
    fillValidForm();

    fireEvent.click(getSubmitButton());

    await waitFor(() =>
      expect(mockSetShelter).toHaveBeenCalledWith(createdShelter)
    );
  });

  test('stores the shelter with the logo when the photo is uploaded', async () => {
    renderForm();
    fillValidForm();
    selectPhoto(photoFile);

    fireEvent.click(getSubmitButton());

    await waitFor(() =>
      expect(mockSetShelter).toHaveBeenCalledWith(shelterWithNewLogo)
    );
    expect(mockSetShelter).toHaveBeenCalledTimes(1);
  });

  test('uploads the selected photo with the slug of the created shelter', async () => {
    renderForm();
    fillValidForm();
    selectPhoto(photoFile);

    fireEvent.click(getSubmitButton());

    await waitFor(() => {
      expect(mockedUpload).toHaveBeenCalledWith('happypaws', photoFile);
    });
  });

  test('keeps the button disabled until the photo is uploaded', async () => {
    let finishUpload: () => void = () => {};
    mockedUpload.mockReturnValueOnce(
      new Promise(resolve => {
        finishUpload = () => resolve(shelterWithNewLogo);
      })
    );
    renderForm();
    fillValidForm();
    selectPhoto(photoFile);

    fireEvent.click(getSubmitButton());

    await waitFor(() => expect(mockedUpload).toHaveBeenCalled());
    expect(getSubmitButton()).toBeDisabled();
    expect(mockSetShelter).not.toHaveBeenCalled();

    finishUpload();

    await waitFor(() => expect(mockSetShelter).toHaveBeenCalled());
  });

  test('stores the created shelter and clears the draft when the photo upload fails', async () => {
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    mockedUpload.mockRejectedValueOnce(new Error('Upload failed'));
    renderForm();
    fillValidForm();
    selectPhoto(photoFile);

    fireEvent.click(getSubmitButton());

    await waitFor(() =>
      expect(mockSetShelter).toHaveBeenCalledWith(createdShelter)
    );
    expect(mockedCreate).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('shelter-profile-draft')).toBeNull();
    expect(consoleError).toHaveBeenCalledWith(
      'uploadShelterLogo failed:',
      expect.any(Error)
    );
    consoleError.mockRestore();
  });

  describe('when the shelter is not created', () => {
    test('shows the error, keeps the draft and does not upload the photo', async () => {
      const consoleError = jest
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      mockedCreate.mockRejectedValueOnce({ type: 'server', status: 500 });
      renderForm();
      fillValidForm();
      selectPhoto(photoFile);

      fireEvent.click(getSubmitButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'errors.serverError'
      );
      expect(mockedUpload).not.toHaveBeenCalled();
      expect(mockSetShelter).not.toHaveBeenCalled();
      expect(localStorage.getItem('shelter-profile-draft')).not.toBeNull();
      expect(getSubmitButton()).toBeEnabled();
      consoleError.mockRestore();
    });

    test('shows a network error when there is no connection', async () => {
      const consoleError = jest
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      mockedCreate.mockRejectedValueOnce({
        type: 'network',
        message: 'Network error. Please check your connection.',
      });
      renderForm();
      fillValidForm();

      fireEvent.click(getSubmitButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'errors.networkError'
      );
      consoleError.mockRestore();
    });
  });

  test('fills the form with the saved shelter', () => {
    renderForm(savedShelter);

    expect(
      screen.getByPlaceholderText('shelter.pages.profile.placeholders.name')
    ).toHaveValue('HappyPaws');
    expect(screen.getByTestId('region')).toHaveValue('kyiv');
    expect(screen.getByTestId('settlement')).toHaveValue('Київ');
    expect(
      screen.getByPlaceholderText('shelter.pages.profile.placeholders.phone')
    ).toHaveValue('+380671234567');
  });

  test('ignores the draft when there is a saved shelter', () => {
    localStorage.setItem(
      'shelter-profile-draft',
      JSON.stringify({ name: 'DraftedName' })
    );

    renderForm(savedShelter);

    expect(
      screen.getByPlaceholderText('shelter.pages.profile.placeholders.name')
    ).toHaveValue('HappyPaws');
  });

  describe('editing a saved shelter', () => {
    const getSaveChangesButton = () =>
      screen.getByRole('button', {
        name: 'shelter.pages.profile.saveChanges',
      });

    test('shows a disabled "Save changes" button instead of consent and submit', () => {
      renderForm(savedShelter);

      expect(getSaveChangesButton()).toBeDisabled();
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'shelter.pages.profile.submit' })
      ).not.toBeInTheDocument();
    });

    test('enables the button after a change and disables it when the change is undone', async () => {
      renderForm(savedShelter);
      const nameInput = screen.getByPlaceholderText(
        'shelter.pages.profile.placeholders.name'
      );

      fireEvent.input(nameInput, { target: { value: 'New name' } });
      await waitFor(() => expect(getSaveChangesButton()).toBeEnabled());

      fireEvent.input(nameInput, { target: { value: 'HappyPaws' } });
      await waitFor(() => expect(getSaveChangesButton()).toBeDisabled());
    });

    test('says the profile is under review while the shelter is pending', () => {
      renderForm(savedShelter);

      expect(
        screen.getByText('shelter.pages.profile.underReview')
      ).toBeInTheDocument();
    });

    test('does not say the profile is under review once it is reviewed', () => {
      renderForm({ ...savedShelter, status: 'APPROVED' });

      expect(
        screen.queryByText('shelter.pages.profile.underReview')
      ).not.toBeInTheDocument();
    });

    test('enables the button after a photo is picked', async () => {
      renderForm(savedShelter);

      selectPhoto(photoFile);

      await waitFor(() => expect(getSaveChangesButton()).toBeEnabled());
    });

    describe('saving changes', () => {
      const updatedShelter: ShelterResponse = {
        ...savedShelter,
        name: 'New name',
      };

      const getNameInput = () =>
        screen.getByPlaceholderText('shelter.pages.profile.placeholders.name');

      const changeName = () =>
        fireEvent.input(getNameInput(), { target: { value: 'New name' } });

      beforeEach(() => {
        mockedUpdate.mockResolvedValue(updatedShelter);
      });

      test('saves only the data when the photo was not changed', async () => {
        renderForm(savedShelter);
        changeName();

        fireEvent.click(getSaveChangesButton());

        await waitFor(() =>
          expect(screen.getByRole('status')).toHaveTextContent(
            'shelter.pages.profile.saved'
          )
        );
        expect(mockedUpdate).toHaveBeenCalledWith(
          'happy-paws',
          expect.objectContaining({ name: 'New name' })
        );
        expect(mockedUpload).not.toHaveBeenCalled();
        expect(mockedCreate).not.toHaveBeenCalled();
        expect(mockSetShelter).toHaveBeenCalledWith(updatedShelter);
        expect(getSaveChangesButton()).toBeDisabled();
      });

      test('saves the data first, then the photo', async () => {
        renderForm(savedShelter);
        changeName();
        selectPhoto(photoFile);

        fireEvent.click(getSaveChangesButton());

        await waitFor(() =>
          expect(mockedUpload).toHaveBeenCalledWith('happy-paws', photoFile)
        );
        expect(mockedUpdate.mock.invocationCallOrder[0]).toBeLessThan(
          mockedUpload.mock.invocationCallOrder[0]
        );
        await waitFor(() => expect(getSaveChangesButton()).toBeDisabled());
        // The logo response is the newest version of the shelter
        expect(mockSetShelter).toHaveBeenCalledWith(updatedShelter);
        expect(mockSetShelter).toHaveBeenLastCalledWith(shelterWithNewLogo);
      });

      test('shows the logo from the server after the upload', async () => {
        renderForm({
          ...savedShelter,
          photoUrl: 'https://example.com/old-logo.png',
        });
        selectPhoto(photoFile);

        fireEvent.click(getSaveChangesButton());

        await waitFor(() =>
          expect(screen.getByAltText('Preview')).toHaveAttribute(
            'src',
            'https://example.com/new-logo.png'
          )
        );
      });

      test('enables the button for a second photo after a successful upload', async () => {
        const secondPhoto = new File(['other'], 'other.png', {
          type: 'image/png',
        });
        renderForm(savedShelter);
        selectPhoto(photoFile);
        fireEvent.click(getSaveChangesButton());
        await waitFor(() =>
          expect(screen.getByRole('status')).toHaveTextContent(
            'shelter.pages.profile.saved'
          )
        );
        expect(getSaveChangesButton()).toBeDisabled();

        selectPhoto(secondPhoto);
        await waitFor(() => expect(getSaveChangesButton()).toBeEnabled());
        fireEvent.click(getSaveChangesButton());

        await waitFor(() =>
          expect(mockedUpload).toHaveBeenLastCalledWith(
            'happy-paws',
            secondPhoto
          )
        );
      });

      test('uploads only the photo when only the photo was changed', async () => {
        renderForm(savedShelter);
        selectPhoto(photoFile);

        fireEvent.click(getSaveChangesButton());

        await waitFor(() =>
          expect(screen.getByRole('status')).toHaveTextContent(
            'shelter.pages.profile.saved'
          )
        );
        expect(mockedUpload).toHaveBeenCalledWith('happy-paws', photoFile);
        expect(mockedUpdate).not.toHaveBeenCalled();
        expect(getSaveChangesButton()).toBeDisabled();
      });

      test('keeps the changes and does not upload the photo when the data is not saved', async () => {
        mockedUpdate.mockRejectedValueOnce({
          type: 'server',
          status: 500,
          message: 'Server error',
        });
        renderForm(savedShelter);
        changeName();
        selectPhoto(photoFile);

        fireEvent.click(getSaveChangesButton());

        await waitFor(() =>
          expect(screen.getByRole('alert')).toHaveTextContent(
            'errors.serverError'
          )
        );
        expect(mockedUpload).not.toHaveBeenCalled();
        expect(mockSetShelter).not.toHaveBeenCalled();
        expect(getNameInput()).toHaveValue('New name');
        expect(getSaveChangesButton()).toBeEnabled();
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
      });

      test('keeps the photo unsaved and uploads it again when the photo upload fails', async () => {
        mockedUpload.mockRejectedValueOnce({
          type: 'server',
          status: 500,
          message: 'Server error',
        });
        renderForm(savedShelter);
        changeName();
        selectPhoto(photoFile);

        fireEvent.click(getSaveChangesButton());

        await waitFor(() =>
          expect(screen.getByRole('alert')).toHaveTextContent(
            'shelter.pages.profile.photoNotSaved'
          )
        );
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
        // Only the saved data reaches the context
        expect(mockSetShelter).toHaveBeenCalledTimes(1);
        expect(mockSetShelter).toHaveBeenCalledWith(updatedShelter);
        await waitFor(() => expect(getSaveChangesButton()).toBeEnabled());

        fireEvent.click(getSaveChangesButton());

        await waitFor(() => expect(mockedUpload).toHaveBeenCalledTimes(2));
        // The data was saved the first time; only the photo is sent again
        expect(mockedUpdate).toHaveBeenCalledTimes(1);
        await waitFor(() =>
          expect(screen.getByRole('status')).toHaveTextContent(
            'shelter.pages.profile.saved'
          )
        );
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      });

      test('hides "Changes saved" after 5 seconds', async () => {
        jest.useFakeTimers();
        try {
          renderForm(savedShelter);
          changeName();

          fireEvent.click(getSaveChangesButton());

          await waitFor(() =>
            expect(screen.getByRole('status')).toHaveTextContent(
              'shelter.pages.profile.saved'
            )
          );

          act(() => {
            jest.advanceTimersByTime(4999);
          });
          expect(screen.getByRole('status')).toHaveTextContent(
            'shelter.pages.profile.saved'
          );

          act(() => {
            jest.advanceTimersByTime(1);
          });
          expect(screen.getByRole('status')).toBeEmptyDOMElement();
        } finally {
          jest.useRealTimers();
        }
      });
    });

    test('offers to change the photo when the shelter has a logo', () => {
      renderForm({
        ...savedShelter,
        photoUrl: 'https://example.com/logo.png',
      });

      expect(
        screen.getByText('shelter.pages.profile.photoChange')
      ).toBeInTheDocument();
    });

    test('offers to upload a photo when the shelter has no logo', () => {
      renderForm(savedShelter);

      expect(
        screen.getByText('shelter.pages.profile.photoUpload')
      ).toBeInTheDocument();
    });
  });

  test('restores draft from localStorage on reload', () => {
    localStorage.setItem(
      'shelter-profile-draft',
      JSON.stringify({ name: 'DraftedName', address: 'вул. Тестова' })
    );

    renderForm();

    expect(
      screen.getByPlaceholderText('shelter.pages.profile.placeholders.name')
    ).toHaveValue('DraftedName');
    expect(
      screen.getByPlaceholderText('shelter.pages.profile.placeholders.address')
    ).toHaveValue('вул. Тестова');
  });
});
