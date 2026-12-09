import { Gender, Pet, Size, Species } from '../types/pet';
import { apiClient } from './api';
import petMock from './mock/pets.json';

export type CreatePetRequest = {
  name: string;
  species: Species;
  gender: Gender;
  size?: Size;
  birthYear: number;
  birthMonth: number;
  description: string;
  isSterilized: boolean;
  breed?: string;
  adoptionConditions?: string;
  arrivalYear?: number;
  arrivalMonth?: number;
};

export type PetResponse = {
  id: number;
};

//TODO: Replace with actual API calls when backend is ready
export const getPetById = async (id: number): Promise<Pet | null> => {
  const pet = (petMock as Pet[]).find(p => p.id === id);
  return pet ?? null;
};

export const createPet = async (
  shelterId: number,
  request: CreatePetRequest
): Promise<PetResponse> => {
  const response = await apiClient.post<PetResponse>(
    `/shelters/${shelterId}/pets`,
    request
  );
  return response.data;
};
