import type { Metadata } from "next";

import { AccountSettings } from "@/components/account/account-settings";
import { PageHeader } from "@/components/dashboard/page-header";

export const metadata: Metadata = { title: "Account settings" };

/** /pro/settings: the same details-and-password page customers have. */
export default function ProSettingsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader title="Settings" description="Your details and your password." />
      <AccountSettings />
    </div>
  );
}
