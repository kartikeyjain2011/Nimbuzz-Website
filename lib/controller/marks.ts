import type { PadFamily } from "./pad";

export type MarkName = "a" | "b" | "x" | "y" | "lb" | "rb" | "lt" | "rt" | "view" | "menu" | "leftStick" | "rightStick";
export type Mark = { /** what stands on the button */ text: string; /** how one says it */ said: string; /** the maker's colour, for the four round ones */ color?: string };

const common: Pick<Record<MarkName, Mark>, "leftStick" | "rightStick"> = { leftStick: { text: "L", said: "Left stick" }, rightStick: { text: "R", said: "Right stick" } };

/** The buttons as they are printed on the controller in the player's hands. */
export const marks: Record<PadFamily, Record<MarkName, Mark>> = {
  xbox: {
    a: { text: "A", said: "A", color: "#6CC04A" },
    b: { text: "B", said: "B", color: "#F0605D" },
    x: { text: "X", said: "X", color: "#4C9BE8" },
    y: { text: "Y", said: "Y", color: "#F2C94C" },
    lb: { text: "LB", said: "LB" },
    rb: { text: "RB", said: "RB" },
    lt: { text: "LT", said: "LT" },
    rt: { text: "RT", said: "RT" },
    view: { text: "⧉", said: "View" },
    menu: { text: "☰", said: "Menu" },
    ...common,
  },
  playstation: {
    a: { text: "✕", said: "Cross", color: "#86AEEB" },
    b: { text: "○", said: "Circle", color: "#F0706D" },
    x: { text: "□", said: "Square", color: "#E59BD0" },
    y: { text: "△", said: "Triangle", color: "#5FC9A6" },
    lb: { text: "L1", said: "L1" },
    rb: { text: "R1", said: "R1" },
    lt: { text: "L2", said: "L2" },
    rt: { text: "R2", said: "R2" },
    view: { text: "Create", said: "Create" },
    menu: { text: "Options", said: "Options" },
    ...common,
  },
  nintendo: {
    a: { text: "B", said: "B", color: "#E5E5E5" },
    b: { text: "A", said: "A", color: "#E5E5E5" },
    x: { text: "Y", said: "Y", color: "#E5E5E5" },
    y: { text: "X", said: "X", color: "#E5E5E5" },
    lb: { text: "L", said: "L" },
    rb: { text: "R", said: "R" },
    lt: { text: "ZL", said: "ZL" },
    rt: { text: "ZR", said: "ZR" },
    view: { text: "−", said: "Minus" },
    menu: { text: "+", said: "Plus" },
    ...common,
  },
};

const swapped = { a: "b", b: "a", x: "y", y: "x" } as const;
/** `swap`: the player has A and B, X and Y change places. */
export const markOf = (family: PadFamily, name: MarkName, swap = false): Mark => marks[family][swap && name in swapped ? swapped[name as "a"] : name];
