"use client";

import { Plus, UserRoundCog } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useFields, useSaveState } from "@/hooks/use-save-state";
import { ProReview } from "@/components/admin/pro-review";
import { FormError } from "@/components/auth/fields";
import { Pager, SearchBox } from "@/components/dashboard/list-controls";
import { PageHeader } from "@/components/dashboard/page-header";
import { TextField } from "@/components/dashboard/text-field";
import { EmptyState, ErrorState, RowsSkeleton } from "@/components/dashboard/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable } from "@/components/dashboard/data-table";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePagedList } from "@/hooks/use-paged-list";
import {
  adminApi,
  PAGE_SIZE,
  RATE_TYPES,
  type Professional,
  type ProfessionalInput,
  type RateType,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";
import { parseGhsToPesewas, pesewasToInput } from "@/lib/money";

/**
 * /admin/professionals — the people ONA can put on a session (Task 13, UI in
 * Task 15). Staff-only records: no login in v0.1 (ADR-016). Contact details
 * and notes never leave this console; customers see a stage name and skills.
 */
export default function AdminProfessionalsPage() {
  const [waiting, setWaiting] = useState(false);
  const { data, search, page, setPage, onSearch, refresh } = usePagedList(
    (q) => adminApi.professionals({ ...q, review: waiting ? "waiting" : undefined }), [waiting]);
  const [editing, setEditing] = useState<Professional | "new" | null>(null);
  const isMobile = useIsMobile();

  return (
    <div className="mx-auto w-full max-w-7xl">
      <PageHeader
        title="Professionals"
        description="Session musicians, producers and other creatives ONA can arrange. Staff-only records."
        actions={
          <Button className="h-11 md:h-9" onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" />
            Add professional
          </Button>
        }
      />
      <div className="mb-4 grid gap-3">
        <div role="group" aria-label="Show" className="flex gap-2">
          {([false, true] as const).map((w) => (
            <Button key={String(w)} type="button" variant={waiting === w ? "default" : "outline"} aria-pressed={waiting === w}
              className="h-11 flex-1 sm:flex-none md:h-9" onClick={() => { setWaiting(w); setPage(1); }}>
              {w ? "Waiting for review" : "All"}
            </Button>
          ))}
        </div>
        <SearchBox label="Search professionals" placeholder="Name, stage name, email or phone" onSearch={onSearch} />
      </div>

      {data === null ? (
        <ErrorState message="Professionals could not be loaded." onRetry={refresh} />
      ) : data === undefined ? (
        <RowsSkeleton rows={4} />
      ) : data.results.length === 0 ? (
        <EmptyState
          icon={UserRoundCog}
          title={search ? "No professionals match" : waiting ? "Nothing waiting for review" : "No professionals yet"}
          body={search ? "Try another name." : waiting ? "Profiles professionals send to ONA show up here." : "Add the people ONA works with, so they can be assigned to sessions and jobs."}
          action={search || waiting ? undefined : <Button className="h-11" onClick={() => setEditing("new")}>Add professional</Button>}
        />
      ) : (
        <>
          {isMobile ? (
            <ul className="space-y-3">
              {data.results.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(p)}
                    data-testid="admin-pro-row"
                    className="w-full rounded-xl border border-border-default bg-surface p-4 text-left"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <b className="text-ink">{p.stage_name || p.name}</b>
                      <span className="flex gap-1">
                        <ReviewBadge review={p.review} />
                        <AccountBadge account={p.account} />
                        {p.is_active ? null : <Badge variant="outline">Inactive</Badge>}
                      </span>
                    </span>
                    {p.stage_name ? <span className="block text-[13px] text-ink-mute">{p.name}</span> : null}
                    <span className="mt-1 block text-[13.5px] text-ink-dim">{p.rate_display}</span>
                    <Skills skills={p.skills} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <DataTable
              caption="Professionals"
              head={
                <>
                  <TableHead className="pl-4">Professional</TableHead>
                  <TableHead>Skills</TableHead>
                  <TableHead>Rate</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="pr-4">Status</TableHead>
                </>
              }
            >
              {data.results.map((p) => (
                <TableRow key={p.id} data-testid="admin-pro-row" className="cursor-pointer" onClick={() => setEditing(p)}>
                  <TableCell className="pl-4">
                    <p className="font-bold text-ink">{p.stage_name || p.name}</p>
                    {p.stage_name ? <p className="text-[13px] text-ink-mute">{p.name}</p> : null}
                  </TableCell>
                  <TableCell className="max-w-72">
                    <Skills skills={p.skills} />
                  </TableCell>
                  <TableCell className="text-ink">{p.rate_display}</TableCell>
                  <TableCell className="text-[13px] text-ink-dim">
                    {p.phone || "—"}
                    {p.email ? <span className="block truncate">{p.email}</span> : null}
                  </TableCell>
                  <TableCell className="pr-4">
                    <span className="flex flex-wrap gap-1">
                      {p.is_active ? <Badge className="bg-ok-bg text-ok">Active</Badge> : <Badge variant="outline">Inactive</Badge>}
                      <AccountBadge account={p.account} />
                      <ReviewBadge review={p.review} />
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </DataTable>
          )}
          <Pager page={page} pageSize={PAGE_SIZE} count={data.count} onPage={setPage} />
        </>
      )}

      <ProfessionalDialog
        target={editing}
        onClose={() => setEditing(null)}
        onReviewed={(p) => {
          setEditing(p);
          refresh();
        }}
        onSaved={(p, created) => {
          setEditing(null);
          toast.success(created ? `${p.stage_name || p.name} added.` : `${p.stage_name || p.name} saved.`);
          refresh();
        }}
      />
    </div>
  );
}

function ReviewBadge({ review }: { review: Professional["review"] }) {
  if (review === "waiting") return <Badge className="bg-warn-bg text-warn">Waiting for review</Badge>;
  if (review === "not_yet") return <Badge variant="outline">Sent back</Badge>;
  if (review === "approved") return <Badge className="bg-ok-bg text-ok">Approved</Badge>;
  return null;
}

function AccountBadge({ account }: { account: Professional["account"] }) {
  if (account === "active") return <Badge className="bg-info-bg text-info">Signed up</Badge>;
  if (account === "invited") return <Badge variant="outline">Invited</Badge>;
  return null;
}

/** Give this professional a login linked to their record, or resend the invite (v0.2). */
function SignIn({ pro }: { pro: Professional }) {
  const [account, setAccount] = useState(pro.account);
  const [busy, setBusy] = useState(false);
  if (account === "active") {
    return <p className="text-[13.5px] text-ink-dim">Signed up: they manage their own profile.</p>;
  }
  async function invite() {
    setBusy(true);
    try {
      const r = await adminApi.inviteProfessional(pro.id);
      toast.success(r.detail);
      setAccount((a) => a ?? "invited");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.formError : "Could not send the invite.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-soft p-3">
      <p className="min-w-0 flex-1 text-[13.5px] text-ink-dim">
        {account === "invited"
          ? "Invited: waiting for them to choose a password."
          : pro.email
            ? "No login yet. Invite them to build their own profile."
            : "Add an email address to invite them to sign in."}
      </p>
      <Button type="button" variant="outline" className="h-11 md:h-9" disabled={busy || !pro.email} onClick={() => void invite()}>
        {busy ? "Sending…" : account === "invited" ? "Resend invite" : "Invite to sign in"}
      </Button>
    </div>
  );
}

function Skills({ skills }: { skills: string[] }) {
  if (!skills.length) return <span className="text-[13px] text-ink-mute">—</span>;
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {skills.map((s) => (
        <Badge key={s} variant="secondary" className="font-normal">
          {s}
        </Badge>
      ))}
    </span>
  );
}

function ProfessionalDialog({
  target,
  onClose,
  onReviewed,
  onSaved,
}: {
  target: Professional | "new" | null;
  onClose: () => void;
  onReviewed: (p: Professional) => void;
  onSaved: (p: Professional, created: boolean) => void;
}) {
  const open = target !== null;
  const existing = target && target !== "new" ? target : null;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {open ? (
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[18px] font-bold">
              {existing ? `Edit ${existing.stage_name || existing.name}` : "Add a professional"}
            </DialogTitle>
            <DialogDescription>Contact details and notes stay with ONA. Customers see the stage name and skills.</DialogDescription>
          </DialogHeader>
          {existing ? <ProReview pro={existing} onChange={onReviewed} /> : null}
          <ProfessionalForm key={existing?.id ?? "new"} existing={existing} onCancel={onClose} onSaved={onSaved} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function ProfessionalForm({
  existing,
  onCancel,
  onSaved,
}: {
  existing: Professional | null;
  onCancel: () => void;
  onSaved: (p: Professional, created: boolean) => void;
}) {
  const [f, set] = useFields({
    name: existing?.name ?? "",
    stage_name: existing?.stage_name ?? "",
    skills: existing?.skills.join(", ") ?? "",
    rate_type: (existing?.rate_type ?? "negotiable") as RateType,
    rate: existing?.rate_pesewas ? pesewasToInput(existing.rate_pesewas) : "",
    phone: existing?.phone ?? "",
    email: existing?.email ?? "",
    notes: existing?.notes ?? "",
    is_active: existing?.is_active ?? true,
  });
  const { busy, setBusy, errors, setErrors, formError: error, setFormError: setError, formRef, reject, fail } =
    useSaveState();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setErrors({});
    let rate: number | null = null;
    if (f.rate_type !== "negotiable") {
      rate = parseGhsToPesewas(f.rate);
      if (rate === null || rate === 0) {
        reject({ rate_pesewas: "Enter the rate in cedis, or choose Negotiable." });
        return;
      }
    }
    const input: ProfessionalInput = {
      name: f.name.trim(),
      stage_name: f.stage_name.trim(),
      skills: f.skills.split(",").map((s) => s.trim()).filter(Boolean),
      rate_type: f.rate_type,
      rate_pesewas: rate,
      phone: f.phone.trim(),
      email: f.email.trim(),
      notes: f.notes,
      is_active: f.is_active,
    };
    setBusy(true);
    try {
      const saved = existing
        ? await adminApi.updateProfessional(existing.id, input)
        : await adminApi.createProfessional(input);
      onSaved(saved, !existing);
    } catch (err) {
      fail(err);
    }
  }

  const err = (k: string) => errors[k];
  return (
    <form ref={formRef} onSubmit={(e) => void save(e)} noValidate className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField id="pro-name" label="Name" value={f.name} onChange={(v) => set("name", v)} error={err("name")} />
        <TextField id="pro-stage" label="Stage name (shown to customers)" placeholder="Empty = “ONA session professional”" value={f.stage_name} onChange={(v) => set("stage_name", v)} error={err("stage_name")} />
      </div>
      <TextField id="pro-skills" label="Skills, separated by commas" placeholder="session guitar, mixing" value={f.skills} onChange={(v) => set("skills", v)} error={err("skills")} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="pro-rate-type">Rate</Label>
          <Select value={f.rate_type} onValueChange={(v) => set("rate_type", v as RateType)}>
            <SelectTrigger id="pro-rate-type" className="h-11 w-full md:h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RATE_TYPES.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {f.rate_type !== "negotiable" ? (
          <TextField id="pro-rate" label="Amount (GHS)" inputMode="decimal" placeholder="e.g. 300" value={f.rate} onChange={(v) => set("rate", v)} error={err("rate_pesewas")} />
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField id="pro-phone" label="Phone" type="tel" value={f.phone} onChange={(v) => set("phone", v)} error={err("phone")} />
        <TextField id="pro-email" label="Email" type="email" value={f.email} onChange={(v) => set("email", v)} error={err("email")} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="pro-notes">Notes (staff only)</Label>
        <Textarea id="pro-notes" value={f.notes} onChange={(e) => set("notes", e.target.value)} />
      </div>
      <label className="flex min-h-11 items-center gap-2 text-[14px] text-ink">
        <input type="checkbox" checked={f.is_active} onChange={(e) => set("is_active", e.target.checked)} className="size-4 accent-ona-red" />
        Available for new sessions and jobs
      </label>
      {existing ? <SignIn pro={existing} /> : null}
      <FormError message={error} />
      <DialogFooter>
        <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="h-11" disabled={busy}>
          {busy ? "Saving…" : existing ? "Save" : "Add professional"}
        </Button>
      </DialogFooter>
    </form>
  );
}
