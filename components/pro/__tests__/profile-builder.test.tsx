/**
 * Profile builder (v0.2): the checklist gates "Submit for review", every save swaps in the
 * profile the API returns, and the preview shows the public name only.
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProfileBuilder } from "@/components/pro/profile-builder";
import type { ProProfile } from "@/lib/api/pro";

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
const patch = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/client", () => ({ api: { get, post, patch, delete: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const EMPTY: ProProfile = {
  stage_name: "", bio: "", languages: [], skills: [], rate_type: "negotiable", rate_pesewas: null,
  photo_url: "", portfolio: [], max_portfolio: 12, submitted_at: null, review_note: "", approved: false,
  missing: ["a public name", "a photo", "a short bio", "at least one skill", "one portfolio item"],
  preview: { display_name: "ONA session professional", photo_url: "", bio: "", languages: [], skills: [],
    rate_display: "Negotiable", portfolio: [] },
};

const DONE: ProProfile = {
  ...EMPTY, stage_name: "KweSound", bio: "Session guitar.", skills: ["guitar"], photo_url: "/api/v1/pro/media/t/",
  portfolio: [{ id: "p1", kind: "link", title: "First Light", url: "https://soundcloud.com/k/first-light", image_url: "" }],
  missing: [],
  preview: { display_name: "KweSound", photo_url: "/api/v1/pro/media/t/", bio: "Session guitar.", languages: [],
    skills: ["guitar"], rate_display: "Negotiable",
    portfolio: [{ id: "p1", kind: "link", title: "First Light", url: "https://soundcloud.com/k/first-light", image_url: "" }] },
};

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  patch.mockReset();
});

describe("ProfileBuilder", () => {
  it("lists what is missing and keeps Submit off until it is all there", async () => {
    get.mockResolvedValue(EMPTY);
    render(<ProfileBuilder />);
    const standing = await screen.findByTestId("pro-profile-standing");
    expect(within(standing).getByText(/Still to add: a public name, a photo/)).toBeTruthy();
    expect((within(standing).getByRole("button", { name: "Submit for review" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("saves the about section and shows the new preview", async () => {
    get.mockResolvedValue(EMPTY);
    patch.mockResolvedValue({ ...EMPTY, stage_name: "KweSound", skills: ["guitar", "mixing"],
      preview: { ...EMPTY.preview, display_name: "KweSound" } });
    render(<ProfileBuilder />);
    fireEvent.change(await screen.findByLabelText("Public name"), { target: { value: " KweSound " } });
    fireEvent.change(screen.getByLabelText("What you do, separated by commas"), { target: { value: "guitar, , mixing" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(within(screen.getByTestId("pro-preview")).getByText("KweSound")).toBeTruthy());
    expect(patch).toHaveBeenCalledWith("/pro/profile/", expect.objectContaining({ stage_name: "KweSound", skills: ["guitar", "mixing"] }),
      { retries: 0 });
    // The box shows what was kept, not the stray comma.
    expect((screen.getByLabelText("What you do, separated by commas") as HTMLInputElement).value).toBe("guitar, mixing");
  });

  it("keeps a failed photo upload's reason on screen", async () => {
    get.mockResolvedValue(EMPTY);
    post.mockRejectedValue(new Error("offline"));
    const { container } = render(<ProfileBuilder />);
    await screen.findByRole("button", { name: "Upload photo" });
    const file = new File(["x"], "me.jpg", { type: "image/jpeg" });
    fireEvent.change(container.querySelector('input[type="file"][aria-hidden="true"]')!, { target: { files: [file] } });
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("Something went wrong. Please try again.");
  });

  it("shows ONA's note when the profile was sent back, and lets them send it again", async () => {
    get.mockResolvedValue({ ...DONE, review_note: "Use a clearer photo." });
    render(<ProfileBuilder />);
    const standing = await screen.findByTestId("pro-profile-standing");
    expect(within(standing).getByText("ONA asked for a change")).toBeTruthy();
    expect(within(standing).getByText("Use a clearer photo.")).toBeTruthy();
    expect((within(standing).getByRole("button", { name: "Submit for review" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("asks for a rate before saving a paid rate type", async () => {
    get.mockResolvedValue({ ...EMPTY, rate_type: "hourly" });
    render(<ProfileBuilder />);
    fireEvent.click(await screen.findByRole("button", { name: "Save" }));
    expect(await screen.findByText("Enter your rate in cedis, or choose Negotiable.")).toBeTruthy();
    expect(patch).not.toHaveBeenCalled();
  });

  it("submits a complete profile and then says it is waiting", async () => {
    get.mockResolvedValue(DONE);
    post.mockResolvedValue({ ...DONE, submitted_at: "2026-12-15T10:00:00Z" });
    render(<ProfileBuilder />);
    fireEvent.click(await screen.findByRole("button", { name: "Submit for review" }));
    expect(await screen.findByText("Waiting for ONA")).toBeTruthy();
    expect(post).toHaveBeenCalledWith("/pro/profile/submit/", undefined, { retries: 0 });
    expect(screen.queryByRole("button", { name: "Submit for review" })).toBeNull();
  });
});
