"use client";

import {
  BadgeCheck,
  FolderKanban,
  Inbox,
  House,
  LayoutDashboard,
  MessageSquare,
  UserRound,
} from "lucide-react";

import { PortalShell, type NavGroup, type TabItem } from "@/components/portal/portal-shell";
import { RequireAuth } from "@/lib/auth/guard";

// Mirrors docs/design/pages/pro-dashboard.html.
const GROUPS: NavGroup[] = [
  {
    label: "Work",
    items: [
      { href: "/pro", label: "Dashboard", icon: LayoutDashboard },
      { href: "/pro/requests", label: "Open requests", icon: Inbox, pending: true },
      { href: "/pro/projects", label: "My projects", icon: FolderKanban, pending: true },
      { href: "/pro/messages", label: "Messages", icon: MessageSquare, pending: true },
    ],
  },
  {
    label: "Profile",
    items: [
      { href: "/pro/profile", label: "My profile", icon: UserRound, pending: true },
      { href: "/pro/status", label: "Approval status", icon: BadgeCheck, pending: true },
      // In the account menu and the phone's More sheet; hidden so the header can name it.
      { href: "/pro/settings", label: "Settings", hidden: true },
    ],
  },
];

// shortcut: one tab until the profile builder ships (v0.2 slice 2), which adds Profile.
const TABS: TabItem[] = [{ href: "/pro", label: "Home", icon: House }];

export default function ProShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <PortalShell role="professional" groups={GROUPS} tabs={TABS}>
        {children}
      </PortalShell>
    </RequireAuth>
  );
}
