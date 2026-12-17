"use client";

import { useState } from "react";
import { toast } from "sonner";

import { PreviewCard } from "@/components/pro/profile-builder";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useLoaded } from "@/hooks/use-paged-list";
import { adminApi, type Professional } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";

const TAP = "h-11 md:h-9";
const NOTE_MAX = 500;

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const reason = (err: unknown) => (err instanceof ApiError ? err.formError : "Something went wrong. Please try again.");

/**
 * Staff side of the v0.2 profile review, inside the professional dialog: the
 * profile as customers would see it, Approve / Not yet, the optional "ID seen
 * at studio" mark, and merging a self-made record into the one ONA made.
 * Every action answers with the record as it now is; `onChange` passes it up.
 */
export function ProReview({ pro, onChange }: { pro: Professional; onChange: (p: Professional) => void }) {
  if (!pro.account) return null;
  return (
    <section aria-label="Profile review" className="grid gap-3 rounded-lg border border-border-soft p-3">
      <Decision pro={pro} onChange={onChange} />
      <IdSeen pro={pro} onChange={onChange} />
      <Merge pro={pro} onChange={onChange} />
    </section>
  );
}

function Decision({ pro, onChange }: { pro: Professional; onChange: (p: Professional) => void }) {
  const { data: profile } = useLoaded(() => adminApi.professionalProfile(pro.id), [pro.id, pro.review]);
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(run: () => Promise<Professional>, done: string) {
    setBusy(true);
    setError(null);
    try {
      onChange(await run());
      toast.success(done);
      setWriting(false);
      setNote("");
    } catch (err) {
      setError(reason(err));
    } finally {
      setBusy(false);
    }
  }

  const status = {
    approved: "Approved. Their profile changes show straight away.",
    waiting: `Sent for review${pro.submitted_at ? ` on ${day(pro.submitted_at)}` : ""}.`,
    not_yet: `Sent back: “${pro.review_note}”`,
    draft: "Still building their profile.",
  }[pro.review ?? "draft"];

  return (
    <div className="grid gap-3">
      <div>
        <h3 className="text-[15px] font-bold text-ink">Profile review</h3>
        <p className="mt-0.5 text-[13.5px] text-ink-dim" data-testid="pro-review-status">{status}</p>
      </div>

      {profile ? (
        <>
          <PreviewCard preview={profile.preview} title="What customers will see"
            description="Their real name, phone and email are never shown." />
          {profile.missing.length ? (
            <p className="text-[13px] text-ink-dim">Still missing: {profile.missing.join(", ")}.</p>
          ) : null}
        </>
      ) : profile === null ? (
        <p className="text-[13px] text-err">Their profile could not be loaded.</p>
      ) : null}

      {pro.review === "waiting" ? (
        writing ? (
          <div className="grid gap-2">
            <Label htmlFor="pro-not-yet">What should they change? They see this note.</Label>
            <Textarea id="pro-not-yet" value={note} maxLength={NOTE_MAX} onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Use a clearer photo of your face." />
            <div className="flex flex-wrap gap-2">
              <Button type="button" className={TAP} disabled={busy || !note.trim()}
                onClick={() => void act(() => adminApi.notYetProfessional(pro.id, note.trim()), "Sent back with your note.")}>
                {busy ? "Sending…" : "Send back"}
              </Button>
              <Button type="button" variant="outline" className={TAP} disabled={busy} onClick={() => setWriting(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button type="button" className={`${TAP} max-sm:flex-1`} disabled={busy}
              onClick={() => void act(() => adminApi.approveProfessional(pro.id), "Approved. We emailed them.")}>
              {busy ? "Approving…" : "Approve"}
            </Button>
            <Button type="button" variant="outline" className={`${TAP} max-sm:flex-1`} disabled={busy}
              onClick={() => setWriting(true)}>
              Not yet
            </Button>
          </div>
        )
      ) : null}
      {error ? <p role="alert" className="text-[13px] text-err">{error}</p> : null}
    </div>
  );
}

function IdSeen({ pro, onChange }: { pro: Professional; onChange: (p: Professional) => void }) {
  const [busy, setBusy] = useState(false);
  async function toggle(seen: boolean) {
    setBusy(true);
    try {
      onChange(await adminApi.setIdSeen(pro.id, seen));
    } catch (err) {
      toast.error(reason(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <label className="flex min-h-11 flex-wrap items-center gap-x-2 text-[14px] text-ink">
      <input type="checkbox" checked={Boolean(pro.id_seen_at)} disabled={busy}
        onChange={(e) => void toggle(e.target.checked)} className="size-4 accent-ona-red" />
      ID seen at the studio
      {pro.id_seen_at ? (
        <span className="text-[13px] text-ink-mute">
          by {pro.id_seen_by || "staff"} on {day(pro.id_seen_at)}
        </span>
      ) : null}
    </label>
  );
}

function Merge({ pro, onChange }: { pro: Professional; onChange: (p: Professional) => void }) {
  // Records ONA made that nobody has signed in to: the only ones a login can move onto.
  const { data } = useLoaded(() => adminApi.professionals({ unlinked: "1", page_size: 100 }), [pro.id]);
  const [into, setInto] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const records = data?.results ?? [];
  if (!records.length) return null;
  const target = records.find((r) => r.id === into);

  async function merge() {
    setBusy(true);
    try {
      const merged = await adminApi.mergeProfessional(pro.id, into);
      toast.success(`Merged into ${merged.name}.`);
      onChange(merged);
    } catch (err) {
      toast.error(reason(err));
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-2 border-t border-border-soft pt-3">
      <Label htmlFor="pro-merge">Already have an ONA record for them?</Label>
      <p className="text-[13px] text-ink-dim">
        Move this login and profile onto it. Your notes and their job history are kept, and this copy is removed.
      </p>
      <div className="flex flex-wrap gap-2">
        <Select value={into} onValueChange={(v) => { setInto(v); setConfirming(false); }}>
          <SelectTrigger id="pro-merge" className={`${TAP} min-w-0 flex-1`}>
            <SelectValue placeholder="Choose their ONA record" />
          </SelectTrigger>
          <SelectContent>
            {records.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.name}{r.stage_name ? ` (${r.stage_name})` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {confirming ? null : (
          <Button type="button" variant="outline" className={TAP} disabled={!target} onClick={() => setConfirming(true)}>
            Merge
          </Button>
        )}
      </div>
      {confirming && target ? (
        <div className="grid gap-2 rounded-lg bg-warn-bg p-3 text-[13.5px] text-warn" role="alert">
          <p>Merge into {target.name}? This cannot be undone from here.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className={TAP} disabled={busy} onClick={() => void merge()}>
              {busy ? "Merging…" : "Yes, merge"}
            </Button>
            <Button type="button" variant="outline" className={TAP} disabled={busy} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
