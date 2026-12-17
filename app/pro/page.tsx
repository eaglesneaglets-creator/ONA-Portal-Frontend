"use client";

import { BadgeCheck, Hourglass, UserRound } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/dashboard/page-header";
import { ErrorState, RowsSkeleton } from "@/components/dashboard/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLoaded } from "@/hooks/use-paged-list";
import { proApi, type ProMe } from "@/lib/api/pro";

/**
 * /pro: where a professional stands (v0.2). One message, the one that matters now:
 * approved, waiting for review, or finish your profile. Jobs join this page in slice 4.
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
    : me.submitted
      ? {
          icon: Hourglass,
          title: "Waiting for ONA",
          body: "We are reviewing your profile and will email you once we have looked at it.",
        }
      : {
          icon: UserRound,
          title: me.stage_name ? `Welcome, ${me.stage_name}` : "Thanks for signing up",
          body:
            "Next, build your profile: your photo, what you do and examples of your work. " +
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
          <Button asChild variant={me.approved || me.submitted ? "outline" : "default"} className="mt-3 h-11 md:h-9">
            <Link href="/pro/profile">{me.approved || me.submitted ? "View your profile" : "Build your profile"}</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
