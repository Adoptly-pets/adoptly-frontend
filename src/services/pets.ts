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

export const uploadPetPhotos = async (
  shelterId: number,
  petId: number,
  files: File[]
): Promise<void> => {
  const formData = new FormData();
  files.forEach(file => formData.append('files', file));
  await apiClient.post(
    `/shelters/${shelterId}/pets/${petId}/images`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    }
  );
};

export const deletePet = async (
  shelterId: number,
  petId: number
): Promise<void> => {
  await apiClient.delete(`/shelters/${shelterId}/pets/${petId}`);
};
