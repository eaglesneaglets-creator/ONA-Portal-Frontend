"use client";

import { BadgeCheck, Hourglass, ImagePlus, Link2, MessageSquareWarning, Send, Trash2, UserRound } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { FormError } from "@/components/auth/fields";
import { ErrorState, RowsSkeleton } from "@/components/dashboard/states";
import { TextField } from "@/components/dashboard/text-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useLoaded } from "@/hooks/use-paged-list";
import { useFields, useSaveState } from "@/hooks/use-save-state";
import { RATE_TYPES, type RateType } from "@/lib/api/admin";
import { type PortfolioItem, type ProPreview, type ProProfile, proApi } from "@/lib/api/pro";
import { splitFailure } from "@/lib/forms";
import { mediaSrc } from "@/lib/media";
import { parseGhsToPesewas, pesewasToInput } from "@/lib/money";

const BIO_MAX = 600;
const TAP = "h-11 md:h-9";
const IMAGE_TYPES = "image/jpeg,image/png,image/webp";

/** The one message to show for a failed upload or delete. */
function why(err: unknown): string {
  const f = splitFailure(err);
  return f.form ?? Object.values(f.fields)[0] ?? "Something went wrong. Please try again.";
}

const words = (text: string) => text.split(",").map((s) => s.trim()).filter(Boolean);

/**
 * /pro/profile: a professional builds what customers will see, on their phone, and sends it
 * to ONA. Every save returns the whole profile, so the preview and the checklist stay true.
 */
export function ProfileBuilder() {
  const { data, refresh } = useLoaded(() => proApi.profile(), []);
  const [latest, setLatest] = useState<ProProfile | null>(null);
  const profile = latest ?? data;

  if (profile === null)
    return (
      <ErrorState
        message="Your profile could not be loaded. If you have not confirmed your email yet, use the link we sent you first."
        onRetry={refresh}
      />
    );
  if (profile === undefined) return <RowsSkeleton rows={4} />;

  return (
    <div className="grid grid-cols-1 gap-6">
      <Standing profile={profile} onChange={setLatest} />
      <AboutCard profile={profile} onChange={setLatest} />
      <PhotoCard profile={profile} onChange={setLatest} />
      <PortfolioCard profile={profile} onChange={setLatest} />
      <PreviewCard preview={profile.preview} />
    </div>
  );
}

type Part = { profile: ProProfile; onChange: (p: ProProfile) => void };

function Standing({ profile, onChange }: Part) {
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      onChange(await proApi.submit());
      toast.success("Sent to ONA. We will email you once we have looked at it.");
    } catch (err) {
      toast.error(why(err));
    } finally {
      setBusy(false);
    }
  }

  const ready = profile.missing.length === 0;
  const [Icon, title, body] = profile.approved
    ? [BadgeCheck, "You are approved", "Changes you make here show straight away."]
    : profile.submitted_at
      ? [Hourglass, "Waiting for ONA", "We are reviewing your profile. You can keep improving it meanwhile."]
      : profile.review_note
        ? [MessageSquareWarning, "ONA asked for a change", profile.review_note]
        : ready
        ? [Send, "Ready to send", "ONA reviews every professional before customers see them."]
        : [UserRound, "Finish your profile", `Still to add: ${profile.missing.join(", ")}.`];

  return (
    <Card data-testid="pro-profile-standing">
      <CardContent className="flex flex-wrap items-center gap-4">
        <span aria-hidden="true" className="grid size-11 flex-none place-items-center rounded-full bg-info-bg text-info">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-bold text-ink">{title}</h2>
          <p className="mt-1 text-[14px] text-ink-dim">{body}</p>
        </div>
        {!profile.approved && !profile.submitted_at ? (
          <Button className={`${TAP} max-sm:w-full`} disabled={!ready || busy} onClick={() => void submit()}>
            {busy ? "Sending…" : "Submit for review"}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

function AboutCard({ profile, onChange }: Part) {
  const [f, set] = useFields({
    stage_name: profile.stage_name,
    bio: profile.bio,
    languages: profile.languages.join(", "),
    skills: profile.skills.join(", "),
    rate_type: profile.rate_type,
    rate: profile.rate_pesewas ? pesewasToInput(profile.rate_pesewas) : "",
  });
  const { busy, setBusy, errors, formError, setFormError, formRef, reject, fail } = useSaveState();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    let rate: number | null = null;
    if (f.rate_type !== "negotiable") {
      rate = parseGhsToPesewas(f.rate);
      if (!rate) return void reject({ rate_pesewas: "Enter your rate in cedis, or choose Negotiable." });
    }
    if (reject({})) return;
    setBusy(true);
    try {
      const saved = await proApi.saveProfile({
        stage_name: f.stage_name.trim(),
        bio: f.bio.trim(),
        languages: words(f.languages),
        skills: words(f.skills),
        rate_type: f.rate_type,
        rate_pesewas: rate,
      });
      onChange(saved);
      // Show what was kept, so "a, , b" reads "a, b" without a reload.
      set("stage_name", saved.stage_name);
      set("bio", saved.bio);
      set("skills", saved.skills.join(", "));
      set("languages", saved.languages.join(", "));
      setBusy(false);
      toast.success("Profile saved.");
    } catch (err) {
      fail(err);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-[18px] font-bold">About you</CardTitle>
        <CardDescription>Customers see your public name, never your real name.</CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={formRef} onSubmit={(e) => void save(e)} noValidate className="grid grid-cols-1 gap-4">
          <FormError message={formError} />
          <TextField id="pro-stage" label="Public name" placeholder="e.g. KweSound" value={f.stage_name}
            onChange={(v) => set("stage_name", v)} error={errors.stage_name} maxLength={150} />
          <div className="grid gap-1.5">
            <Label htmlFor="pro-bio">Short bio</Label>
            <Textarea id="pro-bio" rows={4} maxLength={BIO_MAX} value={f.bio} onChange={(e) => set("bio", e.target.value)}
              placeholder="What you do, who you have worked with, where you are based."
              aria-invalid={Boolean(errors.bio)} aria-describedby="pro-bio-count" />
            <p id="pro-bio-count" className="text-[13px] text-ink-mute">
              {errors.bio ?? `${f.bio.length} of ${BIO_MAX} characters`}
            </p>
          </div>
          <TextField id="pro-skills" label="What you do, separated by commas" placeholder="session guitar, mixing"
            value={f.skills} onChange={(v) => set("skills", v)} error={errors.skills} />
          <TextField id="pro-languages" label="Languages, separated by commas" placeholder="English, Twi"
            value={f.languages} onChange={(v) => set("languages", v)} error={errors.languages} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="pro-rate-type">Rate</Label>
              <Select value={f.rate_type} onValueChange={(v) => set("rate_type", v as RateType)}>
                <SelectTrigger id="pro-rate-type" className={`${TAP} w-full`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RATE_TYPES.map((r) => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {f.rate_type !== "negotiable" ? (
              <TextField id="pro-rate" label="Amount (GHS)" inputMode="decimal" placeholder="e.g. 300" value={f.rate}
                onChange={(v) => set("rate", v)} error={errors.rate_pesewas} />
            ) : null}
          </div>
          <Button type="submit" className={`${TAP} justify-self-start max-sm:w-full`} disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PhotoCard({ profile, onChange }: Part) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  // Stays under the button: a toast alone is gone before eyes leave the photo.
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<ProProfile>, done: string) {
    setBusy(true);
    setError(null);
    try {
      onChange(await action());
      toast.success(done);
    } catch (err) {
      setError(why(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-[18px] font-bold">Photo</CardTitle>
        <CardDescription>A clear photo of you. We remove the location data phones store in pictures.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-4">
        <Avatar src={profile.photo_url} />
        <input ref={input} type="file" accept={IMAGE_TYPES} className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void run(() => proApi.setPhoto(file), "Photo saved.");
          }} />
        <div className="flex flex-wrap gap-2">
          <Button className={TAP} disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Uploading…" : profile.photo_url ? "Replace photo" : "Upload photo"}
          </Button>
          {profile.photo_url ? (
            <Button variant="outline" className={TAP} disabled={busy}
              onClick={() => void run(() => proApi.removePhoto(), "Photo removed.")}>
              Remove
            </Button>
          ) : null}
        </div>
        {error ? <p role="alert" className="basis-full text-[13px] text-err">{error}</p> : null}
      </CardContent>
    </Card>
  );
}

function Avatar({ src, size = "size-20" }: { src: string; size?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- a signed, short-lived API path; not for the optimiser's cache
    <img src={mediaSrc(src)} alt="" className={`${size} flex-none rounded-full bg-surface-alt object-cover`} />
  ) : (
    <span aria-hidden="true" className={`${size} grid flex-none place-items-center rounded-full bg-surface-alt text-ink-mute`}>
      <UserRound className="size-1/2" />
    </span>
  );
}

function PortfolioCard({ profile, onChange }: Part) {
  const [kind, setKind] = useState<"link" | "image">("link");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const { busy, setBusy, errors, formError, setFormError, formRef, reject, fail } = useSaveState();
  const full = profile.portfolio.length >= profile.max_portfolio;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const local: Record<string, string> = {};
    if (!title.trim()) local.title = "Give it a title.";
    if (kind === "link" && !url.trim()) local.url = "Paste the link.";
    if (kind === "image" && !file) local.file = "Choose a photo.";
    if (reject(local)) return;
    setBusy(true);
    try {
      onChange(kind === "link" ? await proApi.addLink(title.trim(), url.trim()) : await proApi.addImage(title.trim(), file!));
      setTitle("");
      setUrl("");
      setFile(null);
      setBusy(false);
      toast.success("Added to your portfolio.");
    } catch (err) {
      fail(err);
    }
  }

  async function remove(item: PortfolioItem) {
    try {
      onChange(await proApi.removeItem(item.id));
      toast.success(`Removed “${item.title}”.`);
    } catch (err) {
      toast.error(why(err));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-[18px] font-bold">Portfolio</CardTitle>
        <CardDescription>
          Photos of your work, or links to where your music and videos play. {profile.portfolio.length} of{" "}
          {profile.max_portfolio}.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-5">
        {profile.portfolio.length ? (
          <ul className="grid grid-cols-1 gap-2">
            {profile.portfolio.map((item) => (
              <li key={item.id} className="flex min-w-0 items-center gap-3 rounded-lg border border-border-soft p-2">
                <Thumb item={item} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold text-ink">{item.title}</p>
                  {item.kind === "link" ? (
                    <p className="truncate text-[13px] text-ink-mute">{new URL(item.url).hostname.replace(/^www\./, "")}</p>
                  ) : null}
                </div>
                <Button variant="ghost" size="icon-lg" className="size-11 md:size-9" aria-label={`Remove ${item.title}`}
                  onClick={() => void remove(item)}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}

        {full ? (
          <p className="text-[14px] text-ink-dim">Your portfolio is full. Remove a piece to add another.</p>
        ) : (
          <form ref={formRef} onSubmit={(e) => void add(e)} noValidate className="grid grid-cols-1 gap-4">
            <FormError message={formError} />
            <div role="group" aria-label="What to add" className="flex gap-2">
              {(["link", "image"] as const).map((k) => (
                <Button key={k} type="button" variant={kind === k ? "default" : "outline"} aria-pressed={kind === k}
                  className={`${TAP} flex-1 sm:flex-none`} onClick={() => setKind(k)}>
                  {k === "link" ? <Link2 /> : <ImagePlus />}
                  {k === "link" ? "A link" : "A photo"}
                </Button>
              ))}
            </div>
            <TextField id="pf-title" label="Title" placeholder="e.g. First Light (mix)" maxLength={120} value={title}
              onChange={setTitle} error={errors.title} />
            {kind === "link" ? (
              <TextField id="pf-url" label="Link from YouTube, SoundCloud, Audiomack or Instagram" type="url"
                inputMode="url" placeholder="https://soundcloud.com/…" value={url} onChange={setUrl} error={errors.url} />
            ) : (
              <div className="grid gap-1.5">
                <Label htmlFor="pf-file">Photo</Label>
                <input id="pf-file" type="file" accept={IMAGE_TYPES} aria-invalid={Boolean(errors.file)}
                  className="text-[14px] text-ink-dim file:mr-3 file:h-11 file:rounded-lg file:border file:border-border-soft file:bg-surface file:px-3 file:font-bold file:text-ink md:file:h-9"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                {errors.file ? <p className="text-[13px] text-err">{errors.file}</p> : null}
              </div>
            )}
            <Button type="submit" className={`${TAP} justify-self-start max-sm:w-full`} disabled={busy}>
              {busy ? "Adding…" : "Add to portfolio"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function Thumb({ item }: { item: PortfolioItem }) {
  return item.kind === "image" && item.image_url ? (
    // eslint-disable-next-line @next/next/no-img-element -- a signed, short-lived API path; not for the optimiser's cache
    <img src={mediaSrc(item.image_url)} alt="" className="size-12 flex-none rounded-md bg-surface-alt object-cover" />
  ) : (
    <span aria-hidden="true" className="grid size-12 flex-none place-items-center rounded-md bg-surface-alt text-ink-mute">
      <Link2 className="size-5" />
    </span>
  );
}

/** Also the staff review's view of a profile (admin/professionals), with its own heading. */
export function PreviewCard({
  preview,
  title = "How customers will see you",
  description = "Once ONA approves you. Your real name, phone and email are never shown.",
}: { preview: ProPreview; title?: string; description?: string }) {
  return (
    <Card data-testid="pro-preview">
      <CardHeader>
        <CardTitle className="text-[18px] font-bold">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar src={preview.photo_url} size="size-16" />
          <div className="min-w-0">
            <p className="truncate text-[18px] font-bold text-ink">{preview.display_name}</p>
            <p className="text-[14px] text-ink-dim">{preview.rate_display}</p>
          </div>
        </div>
        {preview.bio ? <p className="text-[14px] whitespace-pre-line text-ink">{preview.bio}</p> : null}
        {preview.skills.length ? (
          <div className="flex flex-wrap gap-1.5">
            {preview.skills.map((s) => (
              <Badge key={s} variant="outline">{s}</Badge>
            ))}
          </div>
        ) : null}
        {preview.languages.length ? (
          <p className="text-[13px] text-ink-dim">Speaks {preview.languages.join(", ")}</p>
        ) : null}
        {preview.portfolio.length ? (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {preview.portfolio.map((item) => (
              <li key={item.id} className="flex min-w-0 items-center gap-3">
                <Thumb item={item} />
                {item.kind === "link" ? (
                  <a href={item.url} target="_blank" rel="noopener noreferrer"
                    className="min-w-0 truncate text-[14px] font-bold text-ona-blue underline-offset-2 hover:underline">
                    {item.title}
                  </a>
                ) : (
                  <span className="min-w-0 truncate text-[14px] font-bold text-ink">{item.title}</span>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}
