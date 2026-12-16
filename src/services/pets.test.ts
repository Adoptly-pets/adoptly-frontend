import {
  createPet,
  deletePet,
  uploadPetPhotos,
  type CreatePetRequest,
} from './pets';
import { apiClient } from './api';

jest.mock('./api', () => ({
  apiClient: {
    post: jest.fn(),
    delete: jest.fn(),
  },
}));

const mockedPost = apiClient.post as jest.MockedFunction<typeof apiClient.post>;
const mockedDelete = apiClient.delete as jest.MockedFunction<
  typeof apiClient.delete
>;

const request: CreatePetRequest = {
  name: 'Murka',
  species: 'CAT',
  gender: 'FEMALE',
  birthYear: 2023,
  birthMonth: 11,
  description: 'Calm cat',
  isSterilized: true,
};

const apiError = { type: 'server', status: 500, message: 'Server error' };

describe('createPet', () => {
  beforeEach(() => {
    mockedPost.mockReset();
  });

  test('posts the pet to the shelter it belongs to', async () => {
    mockedPost.mockResolvedValue({ data: {} });

    await createPet(7, request);

    expect(mockedPost).toHaveBeenCalledWith('/shelters/7/pets', request);
  });

  test('returns the created pet', async () => {
    mockedPost.mockResolvedValue({ data: { id: 12 } });

    await expect(createPet(7, request)).resolves.toEqual({ id: 12 });
  });

  test('propagates the error from the API', async () => {
    mockedPost.mockRejectedValue(apiError);

    await expect(createPet(7, request)).rejects.toEqual(apiError);
  });
});

describe('uploadPetPhotos', () => {
  const photos = [
    new File(['a'], 'a.jpg', { type: 'image/jpeg' }),
    new File(['b'], 'b.png', { type: 'image/png' }),
  ];

  beforeEach(() => {
    mockedPost.mockReset();
  });

  test('posts the photos to the pet as multipart form data', async () => {
    mockedPost.mockResolvedValue({ data: [] });

    await uploadPetPhotos(7, 12, photos);

    expect(mockedPost).toHaveBeenCalledWith(
      '/shelters/7/pets/12/images',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
  });

  test('sends every photo under files in the same order', async () => {
    mockedPost.mockResolvedValue({ data: [] });

    await uploadPetPhotos(7, 12, photos);

    // The server takes the first file as the main photo
    const formData = mockedPost.mock.calls[0][1] as FormData;
    const sent = formData.getAll('files') as File[];
    expect(sent.map(file => file.name)).toEqual(['a.jpg', 'b.png']);
  });
});

describe('deletePet', () => {
  beforeEach(() => {
    mockedDelete.mockReset();
  });

  test('deletes the pet from its shelter', async () => {
    mockedDelete.mockResolvedValue({ data: null });

    await deletePet(7, 12);

    expect(mockedDelete).toHaveBeenCalledWith('/shelters/7/pets/12');
  });
});
