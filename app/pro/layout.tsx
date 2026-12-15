import type { Metadata, Viewport } from "next";

import { sectionTitle } from "@/lib/page-title";
import { PRIVATE_PAGE } from "@/lib/site";

import ProShell from "./pro-shell";

// Server file for the tab title and viewport; the shell reads the signed-in user, so it is a client component.
export const metadata: Metadata = { ...PRIVATE_PAGE, title: sectionTitle("Your workspace") };

// As in the other portals: the phone tab bar pads itself clear of the iPhone home indicator.
export const viewport: Viewport = { viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ProShell>{children}</ProShell>;
}
