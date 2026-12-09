import { createPet, type CreatePetRequest } from './pets';
import { apiClient } from './api';

jest.mock('./api', () => ({
  apiClient: {
    post: jest.fn(),
  },
}));

const mockedPost = apiClient.post as jest.MockedFunction<typeof apiClient.post>;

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
