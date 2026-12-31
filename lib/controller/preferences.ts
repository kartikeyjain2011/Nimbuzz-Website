import { savedSettings } from "../savedSettings";

export type ControllerPreferences = {
  /** the website listens to the controller */
  web: boolean;
  /** a small bar says what the buttons do */
  hints: boolean;
  /** A and B, X and Y change places, as on a Nintendo controller */
  swapFace: boolean;
  /** the upper and the lower shoulder buttons change places */
  swapShoulders: boolean;
  swapSticks: boolean;
  /** pushing the right stick up looks down */
  invertLook: boolean;
  /** the first part of a stick's way that does nothing, in percent: for a stick that drifts */
  deadZone: number;
  /** in percent; 0 = off */
  vibration: number;
};

/** Sticks reach the game exactly as they are: games have a dead zone of their own, made for the raw stick. */
export const controllerDefaults: ControllerPreferences = { web: true, hints: true, swapFace: false, swapShoulders: false, swapSticks: false, invertLook: false, deadZone: 0, vibration: 100 };

export const MOST_DEAD_ZONE = 30;

export function readControllerPreferences(json: string | null): ControllerPreferences {
  let v: Partial<Record<keyof ControllerPreferences, unknown>> = {};
  try {
    v = JSON.parse(json ?? "{}") ?? {};
  } catch {}
  const yes = (key: "web" | "hints" | "swapFace" | "swapShoulders" | "swapSticks" | "invertLook") => (typeof v[key] === "boolean" ? (v[key] as boolean) : controllerDefaults[key]);
  const percent = (key: "deadZone" | "vibration", most: number) => (typeof v[key] === "number" && v[key] >= 0 && v[key] <= most ? (v[key] as number) : controllerDefaults[key]);
  return {
    web: yes("web"),
    hints: yes("hints"),
    swapFace: yes("swapFace"),
    swapShoulders: yes("swapShoulders"),
    swapSticks: yes("swapSticks"),
    invertLook: yes("invertLook"),
    deadZone: percent("deadZone", MOST_DEAD_ZONE),
    vibration: percent("vibration", 100),
  };
}

const store = savedSettings("nimbus-controller", controllerDefaults, readControllerPreferences);
export const getControllerPreferences = store.get;
export const saveControllerPreferences = store.save;
export const useControllerPreferences = store.useSettings;
