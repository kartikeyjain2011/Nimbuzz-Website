import type { Metadata } from "next";
import { LibraryView } from "@/components/dashboard/LibraryView";

export const metadata: Metadata = {
  title: "Library — Nimbus",
};

export default function LibraryPage() {
  return <LibraryView />;
}
