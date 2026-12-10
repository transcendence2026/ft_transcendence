import axios from "axios";
import { CUISINE } from "./explore";

export type Cuisine = (typeof CUISINE)[number];

export interface GastronomicPreferences {
  favoriteCuisines: Cuisine[];
  spicyLevel: number;
  preferredPriceMin: number;
  preferredPriceMax: number;
}

const API_BASE_URL =
  import.meta.env.VITE_API_URL !== undefined
    ? import.meta.env.VITE_API_URL
    : import.meta.env.DEV
      ? "http://localhost:3000"
      : "";

export async function getGastronomicPreferences(): Promise<GastronomicPreferences> {
  const { data } = await axios.get<GastronomicPreferences>(
    `${API_BASE_URL}/api/preferences/me`,
    { withCredentials: true },
  );
  return data;
}

export async function saveGastronomicPreferences(
  preferences: GastronomicPreferences,
): Promise<GastronomicPreferences> {
  const { data } = await axios.patch<GastronomicPreferences>(
    `${API_BASE_URL}/api/preferences/me`,
    preferences,
    { withCredentials: true },
  );
  return data;
}
