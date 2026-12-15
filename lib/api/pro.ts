/** A professional's own endpoints (/api/v1/pro/, v0.2). */

import { api } from "@/lib/api/client";

export interface ProMe {
  /** Linked to the record ONA keeps on them (email match or staff invite). */
  has_record: boolean;
  stage_name: string;
  approved: boolean;
}

export const proApi = {
  me: () => api.get<ProMe>("/pro/me/"),
};
