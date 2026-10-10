import type { Metadata } from "next";
import { StoreView } from "@/components/dashboard/StoreView";

export const metadata: Metadata = {
  title: "Store — Nimbus",
};

export default function StorePage() {
  return <StoreView />;
}
