"use client";

import { useEffect, useState, type ReactNode } from "react";
import { setPadOwner } from "@/lib/controller/owner";
import { applySettings, connectedPads, familyName, Hold, PAD, padAtRest, padFamily, readPad, type PadButtonName, type PadFamily, type PadState } from "@/lib/controller/pad";
import { controllerDefaults, getControllerPreferences, saveControllerPreferences, useControllerPreferences, type ControllerPreferences } from "@/lib/controller/preferences";
import { PadButton } from "../controller/PadButton";
import { mainButton, otherButton } from "../play/StoreWindow";
import { Icon } from "../ui";
import { Dropdown, type Setting } from "./GamingSettings";
import { Switch } from "./PrivacySettings";
import { rowClass, SettingsIconTile, settingsSvg } from "./SettingsView";

type Live = { index: number; id: string; family: PadFamily; vibrates: boolean; state: PadState };

/** Every controller the browser shows, as often as the screen is drawn, and only when something changed. */
function usePads(): Live[] {
  const [pads, setPads] = useState<Live[]>([]);
  useEffect(() => {
    let loop = 0;
    let last = "";
    const tick = () => {
      loop = requestAnimationFrame(tick);
      const now = connectedPads().map((p) => ({ index: p.index, id: p.id, family: padFamily(p.id), vibrates: !!p.vibrationActuator, state: readPad(p) }));
      const print = JSON.stringify(now, (_, v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v));
      if (print === last) return;
      last = print;
      setPads(now);
    };
    loop = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(loop);
  }, []);
  return pads;
}

const lit = "#22C55E";
const rest = "rgba(255,255,255,0.1)";
const line = "rgba(255,255,255,0.35)";

/** The controller as a drawing: everything that is pressed lights up, sticks and triggers move as far as they really do. */
function Drawing({ state, family }: { state: PadState; family: PadFamily }) {
  const on = (n: PadButtonName) => (state.buttons[PAD[n]] ? lit : rest);
  const [lx, ly, rx, ry, lt, rt] = state.analog;
  // PlayStation has the D-pad on top and both sticks below
  const leftStick = family === "playstation" ? [158, 164] : [118, 112];
  const cross = family === "playstation" ? [118, 112] : [158, 164];
  const stick = ([x, y]: number[], dx: number, dy: number, pressed: boolean) => (
    <g>
      <circle cx={x} cy={y} r="25" fill="rgba(0,0,0,0.45)" stroke={line} />
      <circle cx={x + dx * 13} cy={y + dy * 13} r="15" fill={pressed ? lit : Math.hypot(dx, dy) > 0.05 ? "rgba(34,197,94,0.45)" : "rgba(255,255,255,0.18)"} stroke={line} />
    </g>
  );
  const trigger = (x: number, value: number) => (
    <g>
      <rect x={x} y="8" width="62" height="24" rx="9" fill={rest} stroke={line} />
      <rect x={x} y={32 - 24 * value} width="62" height={24 * value} rx={Math.min(9, 12 * value)} fill={lit} />
    </g>
  );
  const face = (n: "a" | "b" | "x" | "y", dx: number, dy: number, color: string) => <circle cx={284 + dx} cy={112 + dy} r="12" fill={state.buttons[PAD[n]] ? color : "rgba(0,0,0,0.45)"} stroke={color} strokeWidth="2" />;
  const [cx, cy] = cross;
  return (
    <svg viewBox="0 0 400 262" className="h-auto w-full max-w-[380px]" role="img" aria-label="Your controller, live">
      {trigger(86, lt)}
      {trigger(252, rt)}
      <rect x="80" y="38" width="74" height="15" rx="7" fill={on("lb")} stroke={line} />
      <rect x="246" y="38" width="74" height="15" rx="7" fill={on("rb")} stroke={line} />
      <path d="M112 60h176c42 0 64 26 76 70l22 82c7 28-27 42-46 20l-40-44H100l-40 44c-19 22-53 8-46-20l22-82c12-44 34-70 76-70z" fill="rgba(255,255,255,0.05)" stroke={line} strokeWidth="1.5" />
      {stick(leftStick, lx, ly, !!state.buttons[PAD.ls])}
      {stick([242, 164], rx, ry, !!state.buttons[PAD.rs])}
      <rect x={cx - 7} y={cy - 23} width="14" height="17" rx="3" fill={on("up")} stroke={line} />
      <rect x={cx - 7} y={cy + 6} width="14" height="17" rx="3" fill={on("down")} stroke={line} />
      <rect x={cx - 23} y={cy - 7} width="17" height="14" rx="3" fill={on("left")} stroke={line} />
      <rect x={cx + 6} y={cy - 7} width="17" height="14" rx="3" fill={on("right")} stroke={line} />
      {face("a", 0, 25, "#6CC04A")}
      {face("b", 25, 0, "#F0605D")}
      {face("x", -25, 0, "#4C9BE8")}
      {face("y", 0, -25, "#F2C94C")}
      <circle cx="200" cy="82" r="10" fill={on("guide")} stroke={line} />
      <rect x="168" y="106" width="17" height="10" rx="5" fill={on("view")} stroke={line} />
      <rect x="215" y="106" width="17" height="10" rx="5" fill={on("menu")} stroke={line} />
    </svg>
  );
}

function shake(index: number, strong: number, weak: number) {
  const by = getControllerPreferences().vibration / 100;
  void navigator.getGamepads()[index]?.vibrationActuator?.playEffect?.("dual-rumble", { duration: 450, strongMagnitude: strong * by, weakMagnitude: weak * by }).catch(() => {});
}

function TestCard() {
  const pads = usePads();
  const prefs = useControllerPreferences();
  const [picked, setPicked] = useState<number | null>(null);
  const [testing, setTesting] = useState(false);
  const pad = pads.find((p) => p.index === picked) ?? pads[0];

  // while everything is tried out, no button does anything else on the page
  useEffect(() => {
    if (!testing) return;
    setPadOwner("test");
    const out = new Hold([PAD.b], 1000);
    const timer = setInterval(() => {
      const state = connectedPads().map((p) => applySettings(readPad(p), getControllerPreferences()));
      if (!state.length || state.some((s) => out.read(performance.now(), s))) setTesting(false);
    }, 50);
    return () => {
      clearInterval(timer);
      setPadOwner("web");
    };
  }, [testing]);

  return (
    <section aria-label="Your controller" className="flex flex-col items-center gap-6 rounded-xl bg-[#141414] p-5 outline outline-1 -outline-offset-1 outline-white/10 sm:flex-row sm:p-7">
      <div className={`flex w-full justify-center transition-opacity duration-300 sm:w-[46%] ${pad ? "" : "opacity-40"}`}>
        <Drawing state={pad ? applySettings(pad.state, prefs) : padAtRest} family={pad?.family ?? "xbox"} />
      </div>
      <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
        {pad ? (
          <>
            {pads.length > 1 && (
              <div role="tablist" aria-label="Controllers" className="flex gap-2">
                {pads.map((p, i) => (
                  <button key={p.index} type="button" role="tab" aria-selected={p === pad} onClick={() => setPicked(p.index)} className={`h-8 rounded-md px-3 text-xs outline outline-1 -outline-offset-1 ${p === pad ? "text-brand outline-brand" : "text-[#D0D0D0] outline-white/20"}`}>
                    Controller {i + 1}
                  </button>
                ))}
              </div>
            )}
            <p className="flex items-center gap-2 text-lg text-white">
              <span aria-hidden className="size-2 rounded-full bg-brand shadow-[0_0_10px_#22C55E]" />
              {familyName[pad.family]} controller connected
            </p>
            <p className="text-xs leading-5 text-[#D0D0D0]">
              {testing ? (
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  Press everything you like, nothing happens on the page. Hold <PadButton name="b" family={pad.family} swap={prefs.swapFace} /> for a second to stop.
                </span>
              ) : (
                "The drawing shows what the website and your games get, with your settings below already in it."
              )}
            </p>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-[11px] text-[#9BA6B5] tabular-nums">
              {(["Left stick", "Right stick"] as const).map((name, i) => {
                const { analog } = applySettings(pad.state, prefs);
                return (
                  <div key={name} className="flex justify-between gap-2">
                    <dt>{name}</dt>
                    <dd>
                      {analog[i * 2].toFixed(2)}, {analog[i * 2 + 1].toFixed(2)}
                    </dd>
                  </div>
                );
              })}
            </dl>
            <div className="mt-1 flex flex-wrap gap-2">
              <button type="button" onClick={() => setTesting((t) => !t)} className={mainButton}>
                {testing ? "Stop the test" : "Test all buttons"}
              </button>
              {pad.vibrates && (
                <button type="button" disabled={!prefs.vibration} onClick={() => shake(pad.index, 1, 1)} className={otherButton}>
                  Test vibration
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="text-lg text-white">No controller yet</p>
            <p className="text-xs leading-5 text-[#D0D0D0]">Connect it with a cable or Bluetooth, then press any button on it. Xbox, PlayStation and most other controllers work. Browsers only show a controller once one of its buttons was pressed.</p>
          </>
        )}
      </div>
    </section>
  );
}

const percent = (v: number) => (v ? `${v}%` : "Off");
const choice = (id: "deadZone" | "vibration", title: string, desc: string, values: number[], hints: Record<number, string>): Setting & { id: "deadZone" | "vibration" } => ({ id, title, desc, icon: "", options: values.map((v) => ({ value: percent(v), hint: hints[v] })), initial: percent(controllerDefaults[id]) });
const deadZone = choice("deadZone", "Stick dead zone", "Choose a small one if your character moves by itself.", [0, 5, 10, 15, 20, 25], { 0: "Recommended" });
const vibration = choice("vibration", "Vibration", "How strongly the controller shakes in games.", [0, 25, 50, 75, 100], { 100: "Full" });

type SwitchKey = { [K in keyof ControllerPreferences]: ControllerPreferences[K] extends boolean ? K : never }[keyof ControllerPreferences];
const switches: { key: SwitchKey; title: string; desc: string; icon: ReactNode }[] = [
  { key: "web", title: "Use it on the website", desc: "Move with the D-pad or the left stick, choose with the lower button.", icon: settingsSvg(<path d="M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5" />) },
  { key: "hints", title: "Show what the buttons do", desc: "A small bar at the bottom while you use the controller.", icon: settingsSvg(<><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>) },
  { key: "swapFace", title: "Swap A and B, X and Y", desc: "As on a Nintendo controller. On the website and in games.", icon: settingsSvg(<path d="M7 7h12l-3-3M17 17H5l3 3" />) },
  { key: "swapShoulders", title: "Swap shoulder buttons and triggers", desc: "LB and LT, RB and RT change places in games.", icon: settingsSvg(<path d="M7 17V5L4 8M17 7v12l3-3" />) },
  { key: "swapSticks", title: "Swap the sticks", desc: "The right stick walks, the left one looks around.", icon: settingsSvg(<><circle cx="7.5" cy="12" r="4" /><circle cx="16.5" cy="12" r="4" /></>) },
  { key: "invertLook", title: "Invert looking up and down", desc: "Pushing the right stick up looks down, as in a plane.", icon: settingsSvg(<path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4" />) },
];

export function ControllerSettings() {
  const prefs = useControllerPreferences();
  const [open, setOpen] = useState<string | null>(null);
  const row = (key: string, title: string, desc: string, icon: ReactNode, control: ReactNode, i: number) => (
    <li key={key} style={{ animationDelay: `${i * 50}ms` }} className={`relative animate-[slide-in_600ms_cubic-bezier(0.16,1,0.3,1)_both] ${open === key ? "z-40" : "z-0"}`}>
      <div className={`${rowClass} flex-wrap sm:flex-nowrap`}>
        <SettingsIconTile>{icon}</SettingsIconTile>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-base leading-5 text-white">{title}</span>
          <span className="text-xs leading-5 font-light text-[#D0D0D0]">{desc}</span>
        </span>
        {control}
      </div>
    </li>
  );
  const pick = (s: typeof deadZone) => (
    <Dropdown setting={s} value={percent(prefs[s.id])} onChange={(v) => saveControllerPreferences({ [s.id]: v === "Off" ? 0 : parseInt(v) })} open={open === s.id} onOpenChange={(o) => setOpen(o ? s.id : null)} />
  );
  const changed = (Object.keys(controllerDefaults) as (keyof ControllerPreferences)[]).some((k) => prefs[k] !== controllerDefaults[k]);

  return (
    <div className="flex flex-col gap-6">
      <TestCard />
      <ul className="flex flex-col gap-3">
        {row("vibration", vibration.title, vibration.desc, settingsSvg(<path d="M8 5h8v14H8zM4 9v6M20 9v6" />), pick(vibration), 0)}
        {row("deadZone", deadZone.title, deadZone.desc, settingsSvg(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /></>), pick(deadZone), 1)}
        {switches.map((s, i) => row(s.key, s.title, s.desc, s.icon, <Switch checked={prefs[s.key]} onChange={() => saveControllerPreferences({ [s.key]: !prefs[s.key] })} label={s.title} />, i + 2))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-md bg-white/[0.03] p-4 text-xs leading-5 text-[#D0D0D0]">
        <p className="flex min-w-0 flex-1 items-start gap-2.5">
          <Icon name="/dashboard-icons/famicons_game-controller-outline.svg" className="mt-0.5 size-4 shrink-0 text-brand" />
          <span>In a game, hold View and Menu together for a moment (Create and Options on PlayStation) to open the session menu, e.g. to end your session. In the store&apos;s window, the left stick moves the mouse pointer and the lower button clicks.</span>
        </p>
        {changed && (
          <button type="button" onClick={() => saveControllerPreferences(controllerDefaults)} className={otherButton}>
            Back to the defaults
          </button>
        )}
      </div>
    </div>
  );
}
