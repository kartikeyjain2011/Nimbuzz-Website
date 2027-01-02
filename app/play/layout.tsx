import type { ReactNode } from "react";
import { ControllerNav } from "@/components/controller/ControllerNav";

/** The queue and the player. Who may be here is checked by the pages themselves; whoever may play may use a controller, also with a trial. */
export default function PlayLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ControllerNav />
    </>
  );
}
