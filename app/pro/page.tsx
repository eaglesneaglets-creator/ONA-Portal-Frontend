"use client";

import { BadgeCheck, Hourglass, UserRound } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { ErrorState, RowsSkeleton } from "@/components/dashboard/states";
import { Card, CardContent } from "@/components/ui/card";
import { useLoaded } from "@/hooks/use-paged-list";
import { proApi, type ProMe } from "@/lib/api/pro";

/**
 * /pro: where a professional stands (v0.2). One message, the one that matters now:
 * approved, or what comes next. The profile builder and jobs join this page in later slices.
 */
export default function ProHome() {
  const { data, refresh } = useLoaded(() => proApi.me(), []);
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader title="Your workspace" description="Your place in the ONA Records network." />
      {data === null ? (
        <ErrorState message="Your status could not be loaded." onRetry={refresh} />
      ) : data === undefined ? (
        <RowsSkeleton rows={2} />
      ) : (
        <Standing me={data} />
      )}
    </div>
  );
}

function Standing({ me }: { me: ProMe }) {
  const { icon: Icon, title, body } = me.approved
    ? {
        icon: BadgeCheck,
        title: "You are approved",
        body: "ONA can now put you forward for work. We will contact you when a job fits what you do.",
      }
    : {
        icon: me.has_record ? UserRound : Hourglass,
        title: me.has_record && me.stage_name ? `Welcome, ${me.stage_name}` : "Thanks for signing up",
        body:
          "Next comes your profile: your photo, what you do and examples of your work. It opens here shortly. " +
          "ONA reviews every professional before customers see them.",
      };
  return (
    <Card data-testid="pro-standing">
      <CardContent className="flex gap-4">
        <span aria-hidden="true" className="grid size-11 flex-none place-items-center rounded-full bg-info-bg text-info">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold text-ink">{title}</h2>
          <p className="mt-1 text-[14px] text-ink-dim">{body}</p>
        </div>
      </CardContent>
    </Card>
  );
}
