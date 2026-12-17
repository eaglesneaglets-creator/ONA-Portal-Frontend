/**
 * Staff review of a professional's profile (v0.2 slice 3): Approve, Not yet with a
 * required note, and a merge that asks before it acts.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProReview } from "@/components/admin/pro-review";
import type { Professional } from "@/lib/api/admin";

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", () => ({ api: { get, post, patch: vi.fn(), delete: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const PRO: Professional = {
  id: "p1", name: "Kwesi Mensah", stage_name: "KweSound", skills: ["guitar"], rate_type: "negotiable",
  rate_pesewas: null, rate_display: "Negotiable", phone: "", email: "k@x.test", notes: "", is_active: true,
  account: "active", review: "waiting", submitted_at: "2026-12-15T10:00:00Z", review_note: "",
  id_seen_at: null, id_seen_by: "", created_at: "", updated_at: "",
};

const PROFILE = {
  missing: [],
  preview: { display_name: "KweSound", photo_url: "", bio: "Session guitar.", languages: [], skills: ["guitar"],
    rate_display: "Negotiable", portfolio: [] },
};

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  get.mockImplementation((path: string) =>
    Promise.resolve(path.includes("/profile/") ? PROFILE : { count: 0, results: [] }));
});

describe("ProReview", () => {
  it("shows nothing for a record with no login", () => {
    const { container } = render(<ProReview pro={{ ...PRO, account: null, review: null }} onChange={vi.fn()} />);
    expect(container.textContent).toBe("");
  });

  it("approves a waiting profile", async () => {
    const onChange = vi.fn();
    post.mockResolvedValue({ ...PRO, review: "approved" });
    render(<ProReview pro={PRO} onChange={onChange} />);
    expect(await screen.findByText("KweSound")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ review: "approved" })));
    expect(post).toHaveBeenCalledWith("/admin/professionals/p1/approve/", {}, { retries: 0 });
  });

  it("needs a note before sending a profile back", async () => {
    post.mockResolvedValue({ ...PRO, review: "not_yet", review_note: "Clearer photo." });
    render(<ProReview pro={PRO} onChange={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Not yet" }));
    const send = screen.getByRole("button", { name: "Send back" }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/What should they change/), { target: { value: " Clearer photo. " } });
    fireEvent.click(send);
    await waitFor(() => expect(post).toHaveBeenCalledWith("/admin/professionals/p1/not-yet/",
      { note: "Clearer photo." }, { retries: 0 }));
  });

  it("offers no decision once approved", async () => {
    render(<ProReview pro={{ ...PRO, review: "approved" }} onChange={vi.fn()} />);
    expect((await screen.findByTestId("pro-review-status")).textContent).toMatch(/^Approved/);
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });
});
