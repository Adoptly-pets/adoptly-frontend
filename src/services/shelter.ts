import { apiClient, isApiError } from './api';

export type CreateShelterRequest = {
  name: string;
  edrpou?: string;
  region: string;
  city: string;
  address: string;
  description: string;
  socialLinks: { url: string }[];
  contactFirstName: string;
  contactLastName?: string;
  contactPhone: string;
};

export type ShelterResponse = CreateShelterRequest & {
  id: number;
  slug: string;
  status: string;
  photoUrl: string | null;
};

export const createShelterProfile = async (
  request: CreateShelterRequest
): Promise<ShelterResponse> => {
  const response = await apiClient.post<ShelterResponse>('/shelters', request);
  return response.data;
};

export const uploadShelterLogo = async (
  slug: string,
  file: File
): Promise<ShelterResponse> => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiClient.put<ShelterResponse>(
    `/shelters/${slug}/logo`,
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    }
  );
  return response.data;
};

export const getMyShelter = async (): Promise<ShelterResponse | null> => {
  try {
    const response = await apiClient.get<ShelterResponse>('/shelters/me');
    return response.data;
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null;
    throw error;
  }
};

export const updateShelterProfile = async (
  slug: string,
  request: CreateShelterRequest
): Promise<ShelterResponse> => {
  const response = await apiClient.put<ShelterResponse>(
    `/shelters/${slug}`,
    request
  );
  return response.data;
};
