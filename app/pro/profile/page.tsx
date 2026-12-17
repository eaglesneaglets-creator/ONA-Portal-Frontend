import type { Metadata } from "next";

import { PageHeader } from "@/components/dashboard/page-header";
import { ProfileBuilder } from "@/components/pro/profile-builder";

export const metadata: Metadata = { title: "Your profile" };

/** /pro/profile: what customers will see, built here and sent to ONA for review (v0.2). */
export default function ProProfilePage() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader title="Your profile" description="Build it once. ONA reviews it before customers see it." />
      <ProfileBuilder />
    </div>
  );
}
