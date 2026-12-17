/** A professional's own endpoints (/api/v1/pro/, v0.2). */

import type { RateType } from "@/lib/api/admin";
import { api } from "@/lib/api/client";

export interface ProMe {
  /** Linked to the record ONA keeps on them (email match or staff invite). */
  has_record: boolean;
  stage_name: string;
  /** Sent to ONA for review. */
  submitted: boolean;
  approved: boolean;
}

export interface PortfolioItem {
  id: string;
  kind: "image" | "link";
  title: string;
  /** Links: where the work plays. */
  url: string;
  /** Photos: API path, signed and short-lived (see mediaSrc). */
  image_url: string;
}

/** What a customer will see once ONA approves them. Never the real name or contact details. */
export interface ProPreview {
  display_name: string;
  photo_url: string;
  bio: string;
  languages: string[];
  skills: string[];
  rate_display: string;
  portfolio: PortfolioItem[];
}

export interface ProProfile {
  stage_name: string;
  bio: string;
  languages: string[];
  skills: string[];
  rate_type: RateType;
  rate_pesewas: number | null;
  photo_url: string;
  portfolio: PortfolioItem[];
  max_portfolio: number;
  /** What still stands between them and "Submit for review", e.g. "a photo". */
  missing: string[];
  submitted_at: string | null;
  /** ONA's "Not yet" note; empty once they send it again. */
  review_note: string;
  approved: boolean;
  preview: ProPreview;
}

export type ProProfileInput = Pick<ProProfile, "stage_name" | "bio" | "languages" | "skills" | "rate_type" | "rate_pesewas">;

const write = { retries: 0 } as const;

function withFile(fields: Record<string, string>, file: File) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  form.append("file", file);
  return form;
}

export const proApi = {
  me: () => api.get<ProMe>("/pro/me/"),
  profile: () => api.get<ProProfile>("/pro/profile/"),
  saveProfile: (input: ProProfileInput) => api.patch<ProProfile>("/pro/profile/", input, write),
  setPhoto: (file: File) => api.post<ProProfile>("/pro/profile/photo/", withFile({}, file), write),
  removePhoto: () => api.delete<ProProfile>("/pro/profile/photo/", write),
  addLink: (title: string, url: string) => api.post<ProProfile>("/pro/portfolio/", { kind: "link", title, url }, write),
  addImage: (title: string, file: File) =>
    api.post<ProProfile>("/pro/portfolio/", withFile({ kind: "image", title }, file), write),
  removeItem: (id: string) => api.delete<ProProfile>(`/pro/portfolio/${id}/`, write),
  submit: () => api.post<ProProfile>("/pro/profile/submit/", undefined, write),
};
