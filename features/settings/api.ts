import { apiGet, apiPatch } from "@/lib/api/client";
import type { ApiResponse } from "@/types";

export interface StipendRule { days: number; amount: number }

export interface AppSettings {
  labels: { INTERNSHIP: string; NYSC_IT: string };
  stations: string[];
  stipend: { INTERNSHIP: StipendRule; NYSC_IT: StipendRule };
  faceCheck: { enabled: boolean; threshold: number };
  allowance: { INTERNSHIP: boolean; NYSC_IT: boolean };
  /** Lagos time ("HH:MM") after which a check-in is marked Late. */
  lateAfter: string;
  /** Days nobody is marked absent (YYYY-MM-DD, Lagos). */
  holidays: Holiday[];
  updatedAt: string | null;
}

export interface Holiday { date: string; name: string }

export type UpdateSettingsInput = {
  labels?: Partial<AppSettings["labels"]>;
  stations?: string[];
  stipend?: { INTERNSHIP?: Partial<StipendRule>; NYSC_IT?: Partial<StipendRule> };
  faceCheck?: { enabled?: boolean; threshold?: number };
  allowance?: { INTERNSHIP?: boolean; NYSC_IT?: boolean };
  lateAfter?: string;
  holidays?: Holiday[];
};

export function getSettings() {
  return apiGet<ApiResponse<{ settings: AppSettings }>>("/api/v1/settings");
}

export function updateSettings(input: UpdateSettingsInput) {
  return apiPatch<ApiResponse<{ settings: AppSettings }>>("/api/v1/settings", input);
}
