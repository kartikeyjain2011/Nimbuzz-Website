import { markOf, type MarkName } from "@/lib/controller/marks";
import type { PadFamily } from "@/lib/controller/pad";

/** A button as it looks on the controller in the player's hands. `swap`: A and B, X and Y have changed places. */
export function PadButton({ name, family, swap = false }: { name: MarkName; family: PadFamily; swap?: boolean }) {
  const { text, said, color } = markOf(family, name, swap);
  const round = !!color || name === "leftStick" || name === "rightStick";
  return (
    <span role="img" aria-label={said} className={`inline-flex h-[22px] min-w-[22px] shrink-0 items-center justify-center bg-black/60 font-bold outline outline-1 -outline-offset-1 outline-current ${round ? "rounded-full text-[11px]" : "rounded-md px-1.5 text-[10px]"}`} style={{ color: color ?? "#E5E5E5" }}>
      {text}
    </span>
  );
}
