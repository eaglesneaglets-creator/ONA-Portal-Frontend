/**
 * The staff console API — /api/v1/admin/ (Task 14).
 *
 * Every endpoint here is ONA-staff only; the backend enforces it
 * (IsONAAdmin), the admin layout's RequireAuth only keeps others out of the
 * UI. Money arrives as integer pesewas with a server-formatted `_display`
 * string beside it — the browser never does money arithmetic.
 */

import { api, type Page } from "@/lib/api/client";
import type { Booking } from "@/lib/api/bookings";
import type { KycStatus } from "@/lib/api/kyc";
import type { ProProfile } from "@/lib/api/pro";

export interface CustomerBrief {
  id: string;
  public_ref: number | null;
  name: string;
  email: string;
  phone: string;
  /** What they said brought them to ONA, from the welcome flow ("" if not asked). */
  intent_display: string;
}

/** Where a customer is on their journey (backend: apps/accounts/journey.py). */
export type CustomerStage = "signed_up" | "booked" | "paid" | "came_in";

export interface RecentCustomer {
  id: string;
  name: string;
  email: string;
  date_joined: string;
  stage: CustomerStage;
  stage_display: string;
  intent_display: string;
}

/** "Launch ONA": the fixed checklist behind GET /admin/setup/. */
export interface SetupItem {
  key: string;
  group: string;
  title: string;
  done: boolean;
  level: "ok" | "warn" | "blocker";
  body: string;
  href: string | null;
  where: string;
}
export interface Setup {
  ready: boolean;
  blockers: number;
  done: number;
  total: number;
  items: SetupItem[];
}

export type BookingAction = "confirm" | "complete" | "cancel";

export interface StaffBooking extends Booking {
  customer: CustomerBrief;
  paid_pesewas: number;
  refunded_pesewas: number;
  /** Net of refunds. */
  paid_display: string;
  status_display: string;
  /** No booking of this customer's came before it: their first visit. */
  is_first_booking: boolean;
  allowed_actions: BookingAction[];
  updated_at: string;
  /** Staff view: the real name as well as the stage name. */
  assigned_professional: { id: string; name: string; stage_name: string } | null;
  created_by_email: string | null;
  room_total_display: string;
  /** Still owed after payments and refunds (server-computed). */
  outstanding_pesewas: number;
  outstanding_display: string;
}

export interface Commission {
  percent: number;
  amount_pesewas: number;
  amount_display: string;
}

export interface LedgerEntry {
  id: string;
  entry_type: "hold" | "release" | "refund";
  entry_type_display: string;
  amount_pesewas: number;
  amount_display: string;
  beneficiary: string;
  beneficiary_display: string;
  created_at: string;
  created_by_email: string | null;
  note: string;
  commission: Commission | null;
  /** A person recorded it (manual payment or refund); a provider never sets this. */
  recorded_by_staff: boolean;
}

export interface StaffTransaction {
  id: string;
  booking: { id: string; reference: string };
  customer: { id: string; name: string; email: string };
  provider: "paystack" | "manual" | "credit";
  provider_display: string;
  provider_ref: string | null;
  is_manual: boolean;
  method: PaymentMethod | "";
  method_display: string;
  amount_pesewas: number;
  amount_display: string;
  /** Paystack's processing fee, charged on top and kept by Paystack — never held by ONA. */
  fee_pesewas: number;
  fee_display: string;
  /** What the customer was charged: amount + fee. */
  charged_display: string;
  status: "pending" | "succeeded" | "failed";
  status_display: string;
  failure_reason: string;
  commission_percent: number;
  held_pesewas: number;
  held_display: string;
  commission_pesewas: number;
  created_at: string;
  ledger: LedgerEntry[];
}

export interface HistoryEntry {
  action: string;
  actor_email: string | null;
  created_at: string;
  metadata: Record<string, unknown>;
}

/** A cancelled booking's deposit kept as credit (ONA's terms: 30 days). */
export interface DepositCredit {
  booking: string;
  reference: string;
  amount_pesewas: number;
  amount_display: string;
  /** ISO date: the new session must be completed by then. */
  until: string;
}

export interface StaffBookingDetail extends StaffBooking {
  transactions: StaffTransaction[];
  history: HistoryEntry[];
  /** The customer's unexpired credit this booking could take. */
  available_credits: DepositCredit[];
  /**
   * Where the customer's identity check stands (null: never started). A sent
   * check is enough to book; staff approve it before the session. Absent on older APIs.
   */
  customer_identity?: CustomerIdentity | null;
}

export interface CustomerIdentity {
  /** Opens /admin/kyc/{verification_id}. */
  verification_id: string;
  status: KycStatus;
  status_display: string;
  /** Approved now or on an earlier attempt. */
  verified: boolean;
}

export interface StaffCustomer {
  id: string;
  public_ref: number | null;
  name: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  is_active: boolean;
  is_email_verified: boolean;
  date_joined: string;
  booking_count: number;
  upcoming_count: number;
  last_session_at: string | null;
  paid_pesewas: number;
  paid_display: string;
  /** Joined in the last two weeks. */
  is_new: boolean;
  stage: CustomerStage;
  stage_display: string;
  intent_display: string;
}

export interface Overview {
  today_count: number;
  pending_count: number;
  week_count: number;
  week_hours: number;
  customers_total: number;
  customers_new_30d: number;
  received_30d_pesewas: number;
  received_30d_display: string;
  commission_30d_pesewas: number;
  commission_30d_display: string;
  needs_confirmation: StaffBooking[];
  today: StaffBooking[];
  /** Joined in the last two weeks, newest first. */
  new_customers: RecentCustomer[];
  /** Joined in the last 30 days, by how far each got (cumulative). */
  funnel: { joined_30d: number; stages: { key: CustomerStage; label: string; reached: number }[] };
}

export type PaymentMethod = "cash" | "mobile_money" | "bank_transfer" | "card_terminal" | "other";

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "mobile_money", label: "Mobile Money" },
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "card_terminal", label: "Card machine" },
  { value: "other", label: "Other" },
];

/* Catalogue and content (Task 16) */

export interface AdminRoom {
  id: string;
  name: string;
  description: string;
  hourly_rate_pesewas: number | null;
  hourly_rate_display: string;
  capacity: number;
  is_active: boolean;
  sort_order: number;
}

export type CatalogueKind = "rooms" | "services" | "engineers" | "packages";

export interface AdminFaq {
  id: string;
  question: string;
  answer: string;
  is_published: boolean;
  sort_order: number;
  updated_at: string;
}

/* ── The public website (/admin/website) ─────────────────────────────────── */

/** An image as a page draws it: see lib/media.ts for turning src into a URL. */
export interface MediaRef {
  id: string;
  src: string;
  width: number;
  height: number;
  alt: string;
}

export interface AdminMedia {
  id: string;
  src: string;
  width: number;
  height: number;
  bytes: number;
  alt_text: string;
  /** Where the site shows it, in words; empty when it can be deleted. */
  used_by: string[];
  created_at: string;
  /** Under 1600 px on its long side: soft on a laptop or a sharp phone screen. */
  is_small: boolean;
  /** AI upscaling of this photo: "" never asked, pending, done (a new copy exists) or failed. */
  enhance_status: "" | "pending" | "done" | "failed";
  enhance_error: string;
  /** Set on an enhanced copy: the photo it was made from. */
  enhanced_from: string | null;
}

export interface AdminSite {
  hero_eyebrow: string;
  hero_title: string;
  hero_body: string;
  hero_image: string | null;
  hero_image_detail: MediaRef | null;
  hero_focus: number;
  google_rating: string | null;
  google_review_count: number | null;
  google_reviews_url: string;
  updated_at: string;
}

export interface AdminGalleryItem {
  id: string;
  media: string;
  media_detail: MediaRef;
  caption: string;
  is_published: boolean;
  sort_order: number;
}

export interface AdminTestimonial {
  id: string;
  quote: string;
  author: string;
  rating: number | null;
  source: "google" | "facebook" | "direct";
  is_published: boolean;
  sort_order: number;
}

export type RateType = "hourly" | "daily" | "per_song" | "per_project" | "per_event" | "negotiable";

export const RATE_TYPES: { value: RateType; label: string }[] = [
  { value: "hourly", label: "Per hour" },
  { value: "daily", label: "Per day" },
  { value: "per_song", label: "Per song" },
  { value: "per_project", label: "Per project" },
  { value: "per_event", label: "Per event" },
  { value: "negotiable", label: "Negotiable" },
];

export interface Professional {
  id: string;
  name: string;
  stage_name: string;
  skills: string[];
  rate_type: RateType;
  rate_pesewas: number | null;
  rate_display: string;
  phone: string;
  email: string;
  notes: string;
  is_active: boolean;
  /** Their login (v0.2): none yet, invited (no password chosen), or signed up. */
  account: null | "invited" | "active";
  /** ONA's review of their profile (v0.2); null with no login. */
  review: null | "draft" | "waiting" | "not_yet" | "approved";
  submitted_at: string | null;
  review_note: string;
  /** Staff saw their ID in person: when, and who ("" when not). */
  id_seen_at: string | null;
  id_seen_by: string;
  created_at: string;
  updated_at: string;
}

export type ProfessionalInput = Pick<
  Professional,
  "name" | "stage_name" | "skills" | "rate_type" | "rate_pesewas" | "phone" | "email" | "notes" | "is_active"
>;

export type JobStatus = "requested" | "arranged" | "in_progress" | "completed" | "cancelled";

export const JOB_STATUSES: { value: JobStatus; label: string }[] = [
  { value: "requested", label: "Requested" },
  { value: "arranged", label: "Arranged" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export interface Job {
  id: string;
  reference: string;
  customer: string;
  customer_brief: { id: string; name: string; email: string; phone: string };
  professional: string | null;
  professional_brief: { id: string; name: string; stage_name: string } | null;
  title: string;
  brief: string;
  status: JobStatus;
  status_display: string;
  due_on: string | null;
  fee_pesewas: number | null;
  fee_display: string;
  notes: string;
  created_by_email: string | null;
  created_at: string;
  updated_at: string;
}

export type JobInput = Partial<
  Pick<Job, "customer" | "professional" | "title" | "brief" | "status" | "due_on" | "fee_pesewas" | "notes">
>;

interface NewCustomer {
  email: string;
  first_name: string;
  last_name?: string;
  phone?: string;
}

interface StaffBookingInput {
  customer?: string;
  new_customer?: NewCustomer;
  room: string;
  engineer: string;
  service: string;
  /** ISO datetime, on the hour, studio time. */
  start_at: string;
  hours: number;
  /** Songs or tracks, for services priced that way. */
  quantity?: number;
  notes?: string;
  status: "pending" | "confirmed";
  professional?: string | null;
  professional_fee_pesewas?: number;
  allow_outside_hours?: boolean;
}

type Query = Record<string, string | number | undefined | null>;

function qs(params: Query): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const PAGE_SIZE = 20;

export const adminApi = {
  overview: () => api.get<Overview>("/admin/overview/"),
  setup: () => api.get<Setup>("/admin/setup/"),

  bookings: (q: { when?: "upcoming" | "past" | "today"; status?: string; search?: string; customer?: string; page?: number }) =>
    api.get<Page<StaffBooking>>(`/admin/bookings/${qs({ ...q, page_size: PAGE_SIZE })}`),
  booking: (id: string) => api.get<StaffBookingDetail>(`/admin/bookings/${id}/`),
  transition: (id: string, action: BookingAction, reason?: string, keepAsCredit = false) =>
    api.post<StaffBookingDetail>(
      `/admin/bookings/${id}/${action}/`,
      { ...(reason ? { reason } : {}), ...(keepAsCredit ? { keep_as_credit: true } : {}) },
      { retries: 0 },
    ),
  applyCredit: (id: string, sourceBooking: string) =>
    api.post<StaffBookingDetail>(`/admin/bookings/${id}/apply-credit/`, { source_booking: sourceBooking }, { retries: 0 }),

  customers: (q: { search?: string; page?: number }) =>
    api.get<Page<StaffCustomer>>(`/admin/customers/${qs({ ...q, page_size: PAGE_SIZE })}`),
  customer: (id: string) => api.get<StaffCustomer>(`/admin/customers/${id}/`),

  payments: (q: { status?: string; search?: string; page?: number }) =>
    api.get<Page<StaffTransaction>>(`/admin/payments/${qs({ ...q, page_size: PAGE_SIZE })}`),

  // Task 15 — manual brokering.
  createBooking: (input: StaffBookingInput) =>
    api.post<StaffBookingDetail>("/admin/bookings/", input, { retries: 0 }),
  assign: (id: string, professional: string | null, professional_fee_pesewas: number) =>
    api.post<StaffBookingDetail>(
      `/admin/bookings/${id}/assign/`,
      { professional, professional_fee_pesewas },
      { retries: 0 },
    ),

  professionals: (q: { search?: string; is_active?: boolean; page?: number; page_size?: number;
    review?: "waiting"; unlinked?: "1" }) =>
    api.get<Page<Professional>>(`/admin/professionals/${qs({ page_size: PAGE_SIZE, ...q, is_active: q.is_active === undefined ? undefined : String(q.is_active) })}`),
  professionalProfile: (id: string) => api.get<ProProfile>(`/admin/professionals/${id}/profile/`),
  approveProfessional: (id: string) =>
    api.post<Professional>(`/admin/professionals/${id}/approve/`, {}, { retries: 0 }),
  notYetProfessional: (id: string, note: string) =>
    api.post<Professional>(`/admin/professionals/${id}/not-yet/`, { note }, { retries: 0 }),
  setIdSeen: (id: string, seen: boolean) =>
    seen
      ? api.post<Professional>(`/admin/professionals/${id}/id-seen/`, {}, { retries: 0 })
      : api.delete<Professional>(`/admin/professionals/${id}/id-seen/`, { retries: 0 }),
  /** Move this record's login and profile onto the ONA record `into`; returns that record. */
  mergeProfessional: (id: string, into: string) =>
    api.post<Professional>(`/admin/professionals/${id}/merge/`, { into }, { retries: 0 }),
  createProfessional: (input: ProfessionalInput) =>
    api.post<Professional>("/admin/professionals/", input, { retries: 0 }),
  updateProfessional: (id: string, input: Partial<ProfessionalInput>) =>
    api.patch<Professional>(`/admin/professionals/${id}/`, input, { retries: 0 }),
  /** Create their login (or resend the invite); the reply says which. */
  inviteProfessional: (id: string) =>
    api.post<{ detail: string }>(`/admin/professionals/${id}/invite/`, {}, { retries: 0 }),

  // Task 16 — manual money.
  recordPayment: (
    bookingId: string,
    input: { amount_pesewas: number; method: PaymentMethod; reference?: string; note?: string },
  ) => api.post<StaffBookingDetail>(`/admin/bookings/${bookingId}/payments/`, input, { retries: 0 }),
  recordRefund: (txnId: string, amount_pesewas: number, note: string) =>
    api.post<StaffTransaction>(`/admin/payments/${txnId}/refund/`, { amount_pesewas, note }, { retries: 0 }),

  // Task 16 — catalogue and content.
  catalogue: <T>(kind: CatalogueKind) => api.get<Page<T>>(`/admin/${kind}/?page_size=100`),
  createCatalogue: <T>(kind: CatalogueKind, input: Partial<T>) =>
    api.post<T>(`/admin/${kind}/`, input, { retries: 0 }),
  updateCatalogue: <T>(kind: CatalogueKind, id: string, input: Partial<T>) =>
    api.patch<T>(`/admin/${kind}/${id}/`, input, { retries: 0 }),
  removeCatalogue: (kind: CatalogueKind, id: string) => api.delete<void>(`/admin/${kind}/${id}/`, { retries: 0 }),

  site: () => api.get<AdminSite>("/admin/site/"),
  updateSite: (input: Partial<Omit<AdminSite, "hero_image_detail" | "updated_at">>) =>
    api.patch<AdminSite>("/admin/site/", input, { retries: 0 }),
  media: (page = 1) => api.get<Page<AdminMedia>>(`/admin/media/${qs({ page, page_size: 48 })}`),
  uploadMedia: (file: File, altText: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("alt_text", altText);
    return api.post<AdminMedia>("/admin/media/", form, { retries: 0 });
  },
  updateMedia: (id: string, altText: string) => api.patch<AdminMedia>(`/admin/media/${id}/`, { alt_text: altText }, { retries: 0 }),
  removeMedia: (id: string) => api.delete<void>(`/admin/media/${id}/`, { retries: 0 }),
  /** Queue an AI upscale (202, photo marked pending); the worker swaps the site onto the new copy. */
  enhanceMedia: (id: string) => api.post<AdminMedia>(`/admin/media/${id}/enhance/`, undefined, { retries: 0 }),
  gallery: () => api.get<AdminGalleryItem[]>("/admin/gallery/"),
  createGalleryItem: (input: { media: string; caption?: string; is_published?: boolean; sort_order?: number }) =>
    api.post<AdminGalleryItem>("/admin/gallery/", input, { retries: 0 }),
  updateGalleryItem: (id: string, input: Partial<Pick<AdminGalleryItem, "caption" | "is_published" | "sort_order">>) =>
    api.patch<AdminGalleryItem>(`/admin/gallery/${id}/`, input, { retries: 0 }),
  removeGalleryItem: (id: string) => api.delete<void>(`/admin/gallery/${id}/`, { retries: 0 }),
  testimonials: () => api.get<AdminTestimonial[]>("/admin/testimonials/"),
  createTestimonial: (input: Omit<AdminTestimonial, "id">) =>
    api.post<AdminTestimonial>("/admin/testimonials/", input, { retries: 0 }),
  updateTestimonial: (id: string, input: Partial<Omit<AdminTestimonial, "id">>) =>
    api.patch<AdminTestimonial>(`/admin/testimonials/${id}/`, input, { retries: 0 }),
  removeTestimonial: (id: string) => api.delete<void>(`/admin/testimonials/${id}/`, { retries: 0 }),

  faqs: () => api.get<Page<AdminFaq>>("/admin/faqs/?page_size=100&ordering=sort_order"),
  createFaq: (input: Partial<AdminFaq>) => api.post<AdminFaq>("/admin/faqs/", input, { retries: 0 }),
  updateFaq: (id: string, input: Partial<AdminFaq>) => api.patch<AdminFaq>(`/admin/faqs/${id}/`, input, { retries: 0 }),
  removeFaq: (id: string) => api.delete<void>(`/admin/faqs/${id}/`, { retries: 0 }),

  jobs: (q: { status?: string; open?: boolean; search?: string; page?: number }) =>
    api.get<Page<Job>>(`/admin/jobs/${qs({ ...q, open: q.open ? "1" : undefined, page_size: PAGE_SIZE })}`),
  createJob: (input: JobInput) => api.post<Job>("/admin/jobs/", input, { retries: 0 }),
  updateJob: (id: string, input: JobInput) => api.patch<Job>(`/admin/jobs/${id}/`, input, { retries: 0 }),
};
