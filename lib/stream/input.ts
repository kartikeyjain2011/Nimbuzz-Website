/**
 * Input capture and encoding for the stream DataChannel.
 *
 * The wire format is defined by the server's decoder in
 * backend/nimbus-stream-cpp/.../WebRTCServerSessionImpl.cpp (InputMsgType +
 * ProcessBinaryInputMessage). Every value is little-endian, matching the
 * server's ReadLE<T>. A mismatch here does not error — it silently injects the
 * wrong input into the game, so these layouts must stay in lockstep.
 *
 * Layouts:
 *   KEY_DOWN/KEY_UP/KEY_REPEAT : u8 type, u16 vk
 *   MOUSE_MOVE_REL/ABS         : u8 type, f32 x, f32 y
 *   MOUSE_BUTTON_DOWN/UP       : u8 type, u8 button
 *   MOUSE_WHEEL                : u8 type, f32 dx, f32 dy
 *   GAMEPAD_BUTTON             : u8 type, u8 pad, u8 button, u8 pressed
 *   GAMEPAD_AXIS               : u8 type, u8 pad, u8 axis, f32 value
 *   GAMEPAD_CONNECT            : legacy u8 type, u8 pad [, u8 source class]
 *   GAMEPAD_DISCONNECT         : legacy u8 type, u8 pad; leased type + pad + generation + sequence
 *   GAMEPAD_ATTACH             : u8 type + versioned capability declaration
 *   GAMEPAD_ATTACH_RESULT      : server acknowledgement/result (received on HID)
 *   GAMEPAD_KEEPALIVE          : u8 type + pad + generation + sequence
 *   GAMEPAD_ANALOG             : u8 type, u8 pad, u32 generation, u32 sequence,
 *                                i16 LX, LY, RX, RY, u16 L2, R2 ("hid-state" channel)
 *   GAMEPAD_RUMBLE             : u8 type, u8 pad, u32 generation, u32 sequence,
 *                                u8 strong, u8 weak (received on "hid-state")
 */

import { applySettings, readPad } from "../controller/pad";
import { getControllerPreferences } from "../controller/preferences";

export const InputMsgType = {
  KEY_DOWN: 1,
  KEY_UP: 2,
  MOUSE_MOVE_REL: 3,
  MOUSE_MOVE_ABS: 4,
  MOUSE_BUTTON_DOWN: 5,
  MOUSE_BUTTON_UP: 6,
  MOUSE_WHEEL: 7,
  GAMEPAD_BUTTON: 8,
  GAMEPAD_AXIS: 9,
  TOUCH: 10,
  GAMEPAD_MOTION: 11,
  GAMEPAD_CONNECT: 12,
  GAMEPAD_DISCONNECT: 13,
  KEY_REPEAT: 14,
  GAMEPAD_ATTACH: 15,
  GAMEPAD_ATTACH_RESULT: 16,
  GAMEPAD_KEEPALIVE: 17,
  GAMEPAD_RUMBLE: 18,
  GAMEPAD_ANALOG: 19,
} as const;

export const ControllerAttachmentProtocolVersion = 1;
export const ControllerCapabilitySchemaVersion = 1;
export const MaxGamepadSlots = 4;

/**
 * Advisory source class sent during attachment. This is a best-effort local
 * classifier, not device authentication. Only this coarse enum leaves the
 * browser: raw Gamepad.id, VID/PID, serial, HID path, and reports do not.
 */
export const GamepadSourceClass = {
  UNKNOWN: 0,
  XBOX: 1,
  PS4: 2,
  PS5_DUALSENSE: 3,
  GENERIC: 4,
} as const;

export type GamepadSourceClassValue =
  (typeof GamepadSourceClass)[keyof typeof GamepadSourceClass];

/** @deprecated Use GamepadSourceClass for new attachment messages. */
export const GamepadPhysicalFamily = {
  UNKNOWN: GamepadSourceClass.UNKNOWN,
  XBOX: GamepadSourceClass.XBOX,
  DUALSHOCK4: GamepadSourceClass.PS4,
  DUALSENSE: GamepadSourceClass.PS5_DUALSENSE,
  GENERIC: GamepadSourceClass.GENERIC,
} as const;

export type GamepadPhysicalFamilyValue =
  (typeof GamepadPhysicalFamily)[keyof typeof GamepadPhysicalFamily];

export const GamepadCapability = {
  STANDARD_MAPPING: 1 << 0,
  FOUR_AXES: 1 << 1,
  SEVENTEEN_BUTTONS: 1 << 2,
  ANALOG_TRIGGERS: 1 << 3,
  GUIDE_BUTTON: 1 << 4,
} as const;

export const StandardGamepadCapabilities =
  GamepadCapability.STANDARD_MAPPING |
  GamepadCapability.FOUR_AXES |
  GamepadCapability.SEVENTEEN_BUTTONS |
  GamepadCapability.ANALOG_TRIGGERS |
  GamepadCapability.GUIDE_BUTTON;

/**
 * Negotiated target profile. Mirrors nsdk::ctls::ControllerTargetProfile in
 * backend/nimbus-stream-cpp/sdk/controllers/ControllerTypes.h — these numbers
 * are the wire encoding, so they must stay identical to that header.
 */
export const ControllerTargetProfile = {
  NONE: 0,
  XBOX360: 1,
  DUALSHOCK4: 2,
  /**
   * NimbusPlay generic HID game pad published by the Nimbuzz UMDF driver. It
   * carries a NimbusPlay device identity and is not a re-badged Xbox,
   * DualShock 4, or DualSense controller.
   */
  GENERIC_HID: 3,
  DUALSENSE: 4,
} as const;

/**
 * Acknowledgement codes. Mirrors nsdk::ctls::ControllerAttachmentResult in
 * ControllerTypes.h, with the same numeric values for the same reason.
 */
export const ControllerAttachmentResult = {
  ACCEPTED_X360: 1,
  ACCEPTED_DS4: 2,
  DS4_COMPATIBILITY: 3,
  GENERIC_X360_COMPATIBILITY: 4,
  LEGACY_X360_COMPATIBILITY: 5,
  // Codes 6..9 record which source family the server mapped onto the generic
  // HID game pad. The target is that one NimbusPlay pad in every case; the
  // code names the upstream source class, not the created device.
  ACCEPTED_GENERIC_HID: 6,
  XBOX_GENERIC_HID_COMPATIBILITY: 7,
  DS4_GENERIC_HID_COMPATIBILITY: 8,
  DUALSENSE_GENERIC_HID_COMPATIBILITY: 9,
  ACCEPTED_DUALSENSE: 10,
  REJECTED_PROTOCOL: 64,
  REJECTED_CAPABILITIES: 65,
  REJECTED_SOURCE: 66,
  REJECTED_POLICY: 67,
  REJECTED_SLOT_IN_USE: 68,
  REJECTED_REATTACH_REQUIRED: 69,
  REJECTED_PROVIDER_UNAVAILABLE: 70,
  REJECTED_STALE_SEQUENCE: 71,
  REJECTED_SESSION: 72,
} as const;

export type ControllerAttachmentResultValue =
  (typeof ControllerAttachmentResult)[keyof typeof ControllerAttachmentResult];
export type ControllerTargetProfileValue =
  (typeof ControllerTargetProfile)[keyof typeof ControllerTargetProfile];

export interface GamepadAttachmentRequest {
  slot: number;
  source: GamepadSourceClassValue;
  capabilities: number;
  sequence: number;
}

export interface GamepadLease {
  generation: number;
  sequence: number;
}

export interface GamepadAttachmentResponse {
  slot: number;
  result: ControllerAttachmentResultValue;
  target: ControllerTargetProfileValue;
  generation: number;
  sequence: number;
}

// Gamepad.id is user-agent-defined. These documented VID/PID pairs and
// unambiguous family labels are advisory classification heuristics only.
const DUALSHOCK4_GAMEPAD_ID = new RegExp(
  String.raw`(?:\b054c\b[\s\S]{0,48}\b(?:05c4|09cc|0ba0)\b|\bdualshock\s*4\b|\bds4\b)`,
  "i",
);
const DUALSENSE_GAMEPAD_ID = new RegExp(
  String.raw`(?:\b054c\b[\s\S]{0,48}\b(?:0ce6|0df2)\b|\bdualsense\b|\bdual\s*sense\b|\bdualsense\s*edge\b)`,
  "i",
);
const XBOX_GAMEPAD_ID = new RegExp(
  String.raw`(?:\b045e\b|\bxbox\b|\bxinput\b|\bx-box\b)`,
  "i",
);

/**
 * Return capabilities that are safe to serialize. Standard mapping provides
 * W3C-defined semantic ordering; unfamiliar local metadata remains generic.
 */
export function getGamepadCapabilities(
  gamepad: Pick<Gamepad, "id" | "mapping" | "buttons" | "axes">,
): number {
  // The spec sizes `buttons` by the highest mapped index, so a standard pad
  // without a guide button (index 16) reports 16. That button just stays up.
  if (gamepad.mapping !== "standard" || gamepad.buttons.length < 16 || gamepad.axes.length < 4) {
    return 0;
  }
  return StandardGamepadCapabilities;
}

/**
 * Classify only for local, best-effort source advice. An unfamiliar
 * standard-mapped controller becomes GENERIC. The server decides which
 * controller games see.
 */
export function getGamepadSourceClass(
  gamepad: Pick<Gamepad, "id" | "mapping" | "buttons" | "axes">,
): GamepadSourceClassValue {
  if (getGamepadCapabilities(gamepad) !== StandardGamepadCapabilities) {
    return GamepadSourceClass.UNKNOWN;
  }
  if (DUALSENSE_GAMEPAD_ID.test(gamepad.id)) return GamepadSourceClass.PS5_DUALSENSE;
  if (DUALSHOCK4_GAMEPAD_ID.test(gamepad.id)) return GamepadSourceClass.PS4;
  if (XBOX_GAMEPAD_ID.test(gamepad.id)) return GamepadSourceClass.XBOX;
  return GamepadSourceClass.GENERIC;
}

/** @deprecated Use getGamepadSourceClass for new attachment messages. */
export function getGamepadPhysicalFamily(
  gamepad: Pick<Gamepad, "id" | "mapping" | "buttons" | "axes">,
): GamepadPhysicalFamilyValue {
  return getGamepadSourceClass(gamepad);
}

function assertGamepadSlot(slot: number): void {
  if (!Number.isInteger(slot) || slot < 0 || slot >= MaxGamepadSlots) {
    throw new RangeError(`Invalid gamepad slot ${slot}`);
  }
}

function assertUint32(value: number, name: string, allowZero = false): void {
  if (!Number.isInteger(value) || value < (allowZero ? 0 : 1) || value > 0xffff_ffff) {
    throw new RangeError(`Invalid ${name}`);
  }
}

function isKnownSourceClass(value: number): value is GamepadSourceClassValue {
  return value === GamepadSourceClass.UNKNOWN ||
    value === GamepadSourceClass.XBOX ||
    value === GamepadSourceClass.PS4 ||
    value === GamepadSourceClass.PS5_DUALSENSE ||
    value === GamepadSourceClass.GENERIC;
}

// These two lists stay exhaustive rather than range checks: a value this
// client does not know cannot be routed safely, so it must be dropped rather
// than trusted. Extend them alongside ControllerTypes.h.
function isKnownTargetProfile(value: number): value is ControllerTargetProfileValue {
  return value === ControllerTargetProfile.NONE ||
    value === ControllerTargetProfile.XBOX360 ||
    value === ControllerTargetProfile.DUALSHOCK4 ||
    value === ControllerTargetProfile.GENERIC_HID ||
    value === ControllerTargetProfile.DUALSENSE;
}

function isKnownAttachmentResult(value: number): value is ControllerAttachmentResultValue {
  return value === ControllerAttachmentResult.ACCEPTED_X360 ||
    value === ControllerAttachmentResult.ACCEPTED_DS4 ||
    value === ControllerAttachmentResult.DS4_COMPATIBILITY ||
    value === ControllerAttachmentResult.GENERIC_X360_COMPATIBILITY ||
    value === ControllerAttachmentResult.LEGACY_X360_COMPATIBILITY ||
    value === ControllerAttachmentResult.ACCEPTED_GENERIC_HID ||
    value === ControllerAttachmentResult.XBOX_GENERIC_HID_COMPATIBILITY ||
    value === ControllerAttachmentResult.DS4_GENERIC_HID_COMPATIBILITY ||
    value === ControllerAttachmentResult.DUALSENSE_GENERIC_HID_COMPATIBILITY ||
    value === ControllerAttachmentResult.ACCEPTED_DUALSENSE ||
    value === ControllerAttachmentResult.REJECTED_PROTOCOL ||
    value === ControllerAttachmentResult.REJECTED_CAPABILITIES ||
    value === ControllerAttachmentResult.REJECTED_SOURCE ||
    value === ControllerAttachmentResult.REJECTED_POLICY ||
    value === ControllerAttachmentResult.REJECTED_SLOT_IN_USE ||
    value === ControllerAttachmentResult.REJECTED_REATTACH_REQUIRED ||
    value === ControllerAttachmentResult.REJECTED_PROVIDER_UNAVAILABLE ||
    value === ControllerAttachmentResult.REJECTED_STALE_SEQUENCE ||
    value === ControllerAttachmentResult.REJECTED_SESSION;
}

/** Mirrors IsAcceptedControllerAttachmentResult in ControllerAttachment.h. */
export function isAcceptedGamepadAttachment(
  result: ControllerAttachmentResultValue,
): boolean {
  return result === ControllerAttachmentResult.ACCEPTED_X360 ||
    result === ControllerAttachmentResult.ACCEPTED_DS4 ||
    result === ControllerAttachmentResult.DS4_COMPATIBILITY ||
    result === ControllerAttachmentResult.GENERIC_X360_COMPATIBILITY ||
    result === ControllerAttachmentResult.LEGACY_X360_COMPATIBILITY ||
    result === ControllerAttachmentResult.ACCEPTED_GENERIC_HID ||
    result === ControllerAttachmentResult.XBOX_GENERIC_HID_COMPATIBILITY ||
    result === ControllerAttachmentResult.DS4_GENERIC_HID_COMPATIBILITY ||
    result === ControllerAttachmentResult.DUALSENSE_GENERIC_HID_COMPATIBILITY ||
    result === ControllerAttachmentResult.ACCEPTED_DUALSENSE;
}

/** Server mouse button ids: 0 left, 1 middle, 2 right, 3 back, 4 forward. */
const BROWSER_TO_SERVER_BUTTON: Record<number, number> = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4 };

export function encodeKey(
  type: number,
  virtualKey: number,
  scanCode = 0,
  extended = false,
): ArrayBuffer {
  // Keep the legacy three-byte representation for callers that only have a
  // VK. Browser capture always supplies the physical scan code below, which
  // preserves distinctions such as Enter vs NumpadEnter and left/right
  // navigation keys for Windows games.
  const buf = new ArrayBuffer(scanCode || extended ? 5 : 3);
  const view = new DataView(buf);
  view.setUint8(0, type);
  view.setUint16(1, virtualKey, true);
  if (buf.byteLength === 5) {
    view.setUint8(3, scanCode);
    view.setUint8(4, extended ? 1 : 0);
  }
  return buf;
}

export function encodeMouseMove(type: number, x: number, y: number): ArrayBuffer {
  const buf = new ArrayBuffer(9);
  const view = new DataView(buf);
  view.setUint8(0, type);
  view.setFloat32(1, x, true);
  view.setFloat32(5, y, true);
  return buf;
}

export function encodeMouseButton(type: number, button: number): ArrayBuffer {
  const buf = new ArrayBuffer(2);
  const view = new DataView(buf);
  view.setUint8(0, type);
  view.setUint8(1, button);
  return buf;
}

export function encodeMouseWheel(dx: number, dy: number): ArrayBuffer {
  const buf = new ArrayBuffer(9);
  const view = new DataView(buf);
  view.setUint8(0, InputMsgType.MOUSE_WHEEL);
  view.setFloat32(1, dx, true);
  view.setFloat32(5, dy, true);
  return buf;
}

export function encodeGamepadButton(
  pad: number,
  button: number,
  pressed: boolean,
  value = pressed ? 1 : 0,
  lease?: GamepadLease,
): ArrayBuffer {
  assertGamepadSlot(pad);
  // 17 is outside the standard mapping: the touchpad click of a PlayStation pad.
  if (!Number.isInteger(button) || button < 0 || button > 17) {
    throw new RangeError(`Invalid gamepad button ${button}`);
  }
  if (!Number.isFinite(value)) throw new RangeError("Invalid gamepad button value");
  // The first eight bytes preserve the legacy wire contract. A leased input
  // appends generation + monotonic sequence, binding it to an acknowledged
  // target without sending any physical-device identity.
  const buf = new ArrayBuffer(lease ? 16 : 8);
  const view = new DataView(buf);
  view.setUint8(0, InputMsgType.GAMEPAD_BUTTON);
  view.setUint8(1, pad);
  view.setUint8(2, button);
  view.setUint8(3, pressed ? 1 : 0);
  view.setFloat32(4, Math.max(0, Math.min(1, value)), true);
  if (lease) {
    assertUint32(lease.generation, "gamepad lease generation");
    assertUint32(lease.sequence, "gamepad input sequence");
    view.setUint32(8, lease.generation, true);
    view.setUint32(12, lease.sequence, true);
  }
  return buf;
}

export function encodeGamepadAxis(
  pad: number,
  axis: number,
  value: number,
  lease?: GamepadLease,
): ArrayBuffer {
  assertGamepadSlot(pad);
  if (!Number.isInteger(axis) || axis < 0 || axis >= 4) {
    throw new RangeError(`Invalid gamepad axis ${axis}`);
  }
  if (!Number.isFinite(value) || value < -1 || value > 1) {
    throw new RangeError("Invalid gamepad axis value");
  }
  const buf = new ArrayBuffer(lease ? 15 : 7);
  const view = new DataView(buf);
  view.setUint8(0, InputMsgType.GAMEPAD_AXIS);
  view.setUint8(1, pad);
  view.setUint8(2, axis);
  view.setFloat32(3, value, true);
  if (lease) {
    assertUint32(lease.generation, "gamepad lease generation");
    assertUint32(lease.sequence, "gamepad input sequence");
    view.setUint32(7, lease.generation, true);
    view.setUint32(11, lease.sequence, true);
  }
  return buf;
}

/** Sticks -1..1 as LX, LY, RX, RY (down is positive), then L2 and R2 as 0..1. */
export type GamepadAnalog = [number, number, number, number, number, number];

/** All sticks and triggers of one pad, for the unordered "hid-state" channel. */
export function encodeGamepadAnalog(
  pad: number,
  analog: GamepadAnalog,
  lease: GamepadLease,
): ArrayBuffer {
  assertGamepadSlot(pad);
  assertUint32(lease.generation, "gamepad lease generation");
  assertUint32(lease.sequence, "gamepad analog sequence");
  const buf = new ArrayBuffer(22);
  const view = new DataView(buf);
  view.setUint8(0, InputMsgType.GAMEPAD_ANALOG);
  view.setUint8(1, pad);
  view.setUint32(2, lease.generation, true);
  view.setUint32(6, lease.sequence, true);
  for (let i = 0; i < 4; i++) view.setInt16(10 + i * 2, Math.round(analog[i] * 32767), true);
  view.setUint16(18, Math.round(analog[4] * 65535), true);
  view.setUint16(20, Math.round(analog[5] * 65535), true);
  return buf;
}

/** Motor speeds 0..255 as the game set them; strong is the large motor. */
export interface GamepadRumble extends GamepadLease {
  slot: number;
  strong: number;
  weak: number;
}

export function parseGamepadRumble(data: ArrayBuffer): GamepadRumble | null {
  if (data.byteLength !== 12) return null;
  const view = new DataView(data);
  if (view.getUint8(0) !== InputMsgType.GAMEPAD_RUMBLE) return null;
  return {
    slot: view.getUint8(1),
    generation: view.getUint32(2, true),
    sequence: view.getUint32(6, true),
    strong: view.getUint8(10),
    weak: view.getUint8(11),
  };
}

export function encodeGamepadPresence(
  connected: boolean,
  pad: number,
  family: GamepadPhysicalFamilyValue = GamepadPhysicalFamily.UNKNOWN,
): ArrayBuffer {
  assertGamepadSlot(pad);
  // Keep disconnects byte-for-byte compatible. New connects add one source
  // class byte, which legacy servers ignore after reading the pad.
  const buf = new ArrayBuffer(connected ? 3 : 2);
  const view = new DataView(buf);
  view.setUint8(0, connected ? InputMsgType.GAMEPAD_CONNECT : InputMsgType.GAMEPAD_DISCONNECT);
  view.setUint8(1, pad);
  if (connected) {
    view.setUint8(
      2,
      family === GamepadPhysicalFamily.XBOX ||
      family === GamepadPhysicalFamily.DUALSHOCK4 ||
      family === GamepadPhysicalFamily.DUALSENSE ||
      family === GamepadPhysicalFamily.GENERIC
        ? family
        : GamepadPhysicalFamily.UNKNOWN,
    );
  }
  return buf;
}

/**
 * Begin a leased controller attachment. The server must reply with
 * GAMEPAD_ATTACH_RESULT before the browser emits gamepad state messages.
 */
export function encodeGamepadAttachment(request: GamepadAttachmentRequest): ArrayBuffer {
  assertGamepadSlot(request.slot);
  if (!isKnownSourceClass(request.source)) throw new RangeError("Invalid gamepad source class");
  assertUint32(request.capabilities, "gamepad capabilities", true);
  assertUint32(request.sequence, "gamepad attachment sequence");

  const buf = new ArrayBuffer(13);
  const view = new DataView(buf);
  view.setUint8(0, InputMsgType.GAMEPAD_ATTACH);
  view.setUint8(1, ControllerAttachmentProtocolVersion);
  view.setUint8(2, request.slot);
  view.setUint8(3, request.source);
  view.setUint8(4, ControllerCapabilitySchemaVersion);
  view.setUint32(5, request.capabilities, true);
  view.setUint32(9, request.sequence, true);
  return buf;
}

/** Parse and validate the fixed-size server acknowledgement. */
export function parseGamepadAttachmentResponse(
  data: ArrayBuffer,
): GamepadAttachmentResponse | null {
  if (data.byteLength !== 13) return null;
  const view = new DataView(data);
  if (view.getUint8(0) !== InputMsgType.GAMEPAD_ATTACH_RESULT ||
      view.getUint8(1) !== ControllerAttachmentProtocolVersion) {
    return null;
  }

  const slot = view.getUint8(2);
  const result = view.getUint8(3);
  const target = view.getUint8(4);
  const generation = view.getUint32(5, true);
  const sequence = view.getUint32(9, true);
  if (slot >= MaxGamepadSlots || !isKnownAttachmentResult(result) ||
      !isKnownTargetProfile(target) || sequence === 0 ||
      sequence === 0xffff_ffff) {
    return null;
  }

  if (isAcceptedGamepadAttachment(result)) {
    if (generation === 0 || target === ControllerTargetProfile.NONE) return null;
  } else if (generation !== 0 || target !== ControllerTargetProfile.NONE) {
    return null;
  }

  return { slot, result, target, generation, sequence };
}

/**
 * Detach an acknowledged lease. generation=0 is reserved for cancelling an
 * attach that was sent but not yet acknowledged; sequence then equals its
 * attachment sequence. The legacy two-byte representation remains available
 * for old clients.
 */
export function encodeGamepadDisconnect(
  pad: number,
  lease?: GamepadLease,
): ArrayBuffer {
  assertGamepadSlot(pad);
  if (!lease) return encodeGamepadPresence(false, pad);
  assertUint32(lease.generation, "gamepad lease generation", true);
  assertUint32(lease.sequence, "gamepad disconnect sequence");

  const buf = new ArrayBuffer(10);
  const view = new DataView(buf);
  view.setUint8(0, InputMsgType.GAMEPAD_DISCONNECT);
  view.setUint8(1, pad);
  view.setUint32(2, lease.generation, true);
  view.setUint32(6, lease.sequence, true);
  return buf;
}

/** Renew an acknowledged lease while the controller is idle. */
export function encodeGamepadLeaseKeepalive(
  pad: number,
  lease: GamepadLease,
): ArrayBuffer {
  assertGamepadSlot(pad);
  assertUint32(lease.generation, "gamepad lease generation");
  assertUint32(lease.sequence, "gamepad keepalive sequence");

  const buf = new ArrayBuffer(10);
  const view = new DataView(buf);
  view.setUint8(0, InputMsgType.GAMEPAD_KEEPALIVE);
  view.setUint8(1, pad);
  view.setUint32(2, lease.generation, true);
  view.setUint32(6, lease.sequence, true);
  return buf;
}

/**
 * Map a KeyboardEvent to a Windows virtual-key code.
 *
 * `event.code` is used rather than `event.key` because it describes the
 * physical key: WASD must stay WASD regardless of the player's keyboard layout
 * or whether Shift is held.
 */
export function toVirtualKey(code: string, key: string): number {
  if (/^Key[A-Z]$/.test(code)) return code.charCodeAt(3);
  if (/^Digit[0-9]$/.test(code)) return code.charCodeAt(5);
  if (/^Numpad[0-9]$/.test(code)) return 0x60 + Number(code.slice(6));
  if (/^F([1-9]|1[0-2])$/.test(code)) return 0x6f + Number(code.slice(1));

  const map: Record<string, number> = {
    Backspace: 0x08, Tab: 0x09, Enter: 0x0d, NumpadEnter: 0x0d,
    ShiftLeft: 0xa0, ShiftRight: 0xa1,
    ControlLeft: 0xa2, ControlRight: 0xa3,
    AltLeft: 0xa4, AltRight: 0xa5,
    Pause: 0x13, CapsLock: 0x14, Escape: 0x1b, Space: 0x20,
    PageUp: 0x21, PageDown: 0x22, End: 0x23, Home: 0x24,
    ArrowLeft: 0x25, ArrowUp: 0x26, ArrowRight: 0x27, ArrowDown: 0x28,
    Insert: 0x2d, Delete: 0x2e,
    MetaLeft: 0x5b, MetaRight: 0x5c, ContextMenu: 0x5d,
    NumpadMultiply: 0x6a, NumpadAdd: 0x6b, NumpadSubtract: 0x6d,
    NumpadDecimal: 0x6e, NumpadDivide: 0x6f,
    NumLock: 0x90, ScrollLock: 0x91,
    Semicolon: 0xba, Equal: 0xbb, Comma: 0xbc, Minus: 0xbd,
    Period: 0xbe, Slash: 0xbf, Backquote: 0xc0,
    BracketLeft: 0xdb, Backslash: 0xdc, BracketRight: 0xdd, Quote: 0xde,
      IntlBackslash: 0xe2,
  };

  if (map[code] !== undefined) return map[code];

  // Only letters and digits share their character code with a virtual key.
  // Punctuation does not: "\\" is VK_RWIN and "_" is VK_SLEEP.
  if (/^[a-z0-9]$/i.test(key)) return key.toUpperCase().charCodeAt(0);
  return 0;
}

export interface KeyboardWireInfo {
  virtualKey: number;
  /** Set-1 scan code expected by Win32 KEYEVENTF_SCANCODE. */
  scanCode: number;
  /** E0-prefixed key marker; required for NumpadEnter, arrows, right Ctrl, etc. */
  extended: boolean;
}

// Physical W3C KeyboardEvent.code -> Windows Set-1 scan code. This deliberately
// uses physical positions for games (WASD stays WASD across locales), while text
// fields can use Unicode/IME separately. The map covers the standard 101/102-key
// PC keyboard plus numpad/navigation distinctions that VK alone loses.
const WINDOWS_SCAN_CODES: Record<string, KeyboardWireInfo> = {
  Escape: { virtualKey: 0x1b, scanCode: 0x01, extended: false },
  Digit1: { virtualKey: 0x31, scanCode: 0x02, extended: false },
  Digit2: { virtualKey: 0x32, scanCode: 0x03, extended: false },
  Digit3: { virtualKey: 0x33, scanCode: 0x04, extended: false },
  Digit4: { virtualKey: 0x34, scanCode: 0x05, extended: false },
  Digit5: { virtualKey: 0x35, scanCode: 0x06, extended: false },
  Digit6: { virtualKey: 0x36, scanCode: 0x07, extended: false },
  Digit7: { virtualKey: 0x37, scanCode: 0x08, extended: false },
  Digit8: { virtualKey: 0x38, scanCode: 0x09, extended: false },
  Digit9: { virtualKey: 0x39, scanCode: 0x0a, extended: false },
  Digit0: { virtualKey: 0x30, scanCode: 0x0b, extended: false },
  Minus: { virtualKey: 0xbd, scanCode: 0x0c, extended: false },
  Equal: { virtualKey: 0xbb, scanCode: 0x0d, extended: false },
  Backspace: { virtualKey: 0x08, scanCode: 0x0e, extended: false },
  Tab: { virtualKey: 0x09, scanCode: 0x0f, extended: false },
  KeyQ: { virtualKey: 0x51, scanCode: 0x10, extended: false },
  KeyW: { virtualKey: 0x57, scanCode: 0x11, extended: false },
  KeyE: { virtualKey: 0x45, scanCode: 0x12, extended: false },
  KeyR: { virtualKey: 0x52, scanCode: 0x13, extended: false },
  KeyT: { virtualKey: 0x54, scanCode: 0x14, extended: false },
  KeyY: { virtualKey: 0x59, scanCode: 0x15, extended: false },
  KeyU: { virtualKey: 0x55, scanCode: 0x16, extended: false },
  KeyI: { virtualKey: 0x49, scanCode: 0x17, extended: false },
  KeyO: { virtualKey: 0x4f, scanCode: 0x18, extended: false },
  KeyP: { virtualKey: 0x50, scanCode: 0x19, extended: false },
  BracketLeft: { virtualKey: 0xdb, scanCode: 0x1a, extended: false },
  BracketRight: { virtualKey: 0xdd, scanCode: 0x1b, extended: false },
  Enter: { virtualKey: 0x0d, scanCode: 0x1c, extended: false },
  ControlLeft: { virtualKey: 0xa2, scanCode: 0x1d, extended: false },
  KeyA: { virtualKey: 0x41, scanCode: 0x1e, extended: false },
  KeyS: { virtualKey: 0x53, scanCode: 0x1f, extended: false },
  KeyD: { virtualKey: 0x44, scanCode: 0x20, extended: false },
  KeyF: { virtualKey: 0x46, scanCode: 0x21, extended: false },
  KeyG: { virtualKey: 0x47, scanCode: 0x22, extended: false },
  KeyH: { virtualKey: 0x48, scanCode: 0x23, extended: false },
  KeyJ: { virtualKey: 0x4a, scanCode: 0x24, extended: false },
  KeyK: { virtualKey: 0x4b, scanCode: 0x25, extended: false },
  KeyL: { virtualKey: 0x4c, scanCode: 0x26, extended: false },
  Semicolon: { virtualKey: 0xba, scanCode: 0x27, extended: false },
  Quote: { virtualKey: 0xde, scanCode: 0x28, extended: false },
  Backquote: { virtualKey: 0xc0, scanCode: 0x29, extended: false },
  ShiftLeft: { virtualKey: 0xa0, scanCode: 0x2a, extended: false },
  Backslash: { virtualKey: 0xdc, scanCode: 0x2b, extended: false },
  KeyZ: { virtualKey: 0x5a, scanCode: 0x2c, extended: false },
  KeyX: { virtualKey: 0x58, scanCode: 0x2d, extended: false },
  KeyC: { virtualKey: 0x43, scanCode: 0x2e, extended: false },
  KeyV: { virtualKey: 0x56, scanCode: 0x2f, extended: false },
  KeyB: { virtualKey: 0x42, scanCode: 0x30, extended: false },
  KeyN: { virtualKey: 0x4e, scanCode: 0x31, extended: false },
  KeyM: { virtualKey: 0x4d, scanCode: 0x32, extended: false },
  Comma: { virtualKey: 0xbc, scanCode: 0x33, extended: false },
  Period: { virtualKey: 0xbe, scanCode: 0x34, extended: false },
  Slash: { virtualKey: 0xbf, scanCode: 0x35, extended: false },
  ShiftRight: { virtualKey: 0xa1, scanCode: 0x36, extended: false },
  NumpadMultiply: { virtualKey: 0x6a, scanCode: 0x37, extended: false },
  AltLeft: { virtualKey: 0xa4, scanCode: 0x38, extended: false },
  Space: { virtualKey: 0x20, scanCode: 0x39, extended: false },
  CapsLock: { virtualKey: 0x14, scanCode: 0x3a, extended: false },
  F1: { virtualKey: 0x70, scanCode: 0x3b, extended: false },
  F2: { virtualKey: 0x71, scanCode: 0x3c, extended: false },
  F3: { virtualKey: 0x72, scanCode: 0x3d, extended: false },
  F4: { virtualKey: 0x73, scanCode: 0x3e, extended: false },
  F5: { virtualKey: 0x74, scanCode: 0x3f, extended: false },
  F6: { virtualKey: 0x75, scanCode: 0x40, extended: false },
  F7: { virtualKey: 0x76, scanCode: 0x41, extended: false },
  F8: { virtualKey: 0x77, scanCode: 0x42, extended: false },
  F9: { virtualKey: 0x78, scanCode: 0x43, extended: false },
  F10: { virtualKey: 0x79, scanCode: 0x44, extended: false },
  NumLock: { virtualKey: 0x90, scanCode: 0x45, extended: false },
  ScrollLock: { virtualKey: 0x91, scanCode: 0x46, extended: false },
  Numpad7: { virtualKey: 0x67, scanCode: 0x47, extended: false },
  Numpad8: { virtualKey: 0x68, scanCode: 0x48, extended: false },
  Numpad9: { virtualKey: 0x69, scanCode: 0x49, extended: false },
  NumpadSubtract: { virtualKey: 0x6d, scanCode: 0x4a, extended: false },
  Numpad4: { virtualKey: 0x64, scanCode: 0x4b, extended: false },
  Numpad5: { virtualKey: 0x65, scanCode: 0x4c, extended: false },
  Numpad6: { virtualKey: 0x66, scanCode: 0x4d, extended: false },
  NumpadAdd: { virtualKey: 0x6b, scanCode: 0x4e, extended: false },
  Numpad1: { virtualKey: 0x61, scanCode: 0x4f, extended: false },
  Numpad2: { virtualKey: 0x62, scanCode: 0x50, extended: false },
  Numpad3: { virtualKey: 0x63, scanCode: 0x51, extended: false },
  Numpad0: { virtualKey: 0x60, scanCode: 0x52, extended: false },
  NumpadDecimal: { virtualKey: 0x6e, scanCode: 0x53, extended: false },
  F11: { virtualKey: 0x7a, scanCode: 0x57, extended: false },
  F12: { virtualKey: 0x7b, scanCode: 0x58, extended: false },
  IntlBackslash: { virtualKey: 0xe2, scanCode: 0x56, extended: false },
  ControlRight: { virtualKey: 0xa3, scanCode: 0x1d, extended: true },
  AltRight: { virtualKey: 0xa5, scanCode: 0x38, extended: true },
  NumpadEnter: { virtualKey: 0x0d, scanCode: 0x1c, extended: true },
  NumpadDivide: { virtualKey: 0x6f, scanCode: 0x35, extended: true },
  Insert: { virtualKey: 0x2d, scanCode: 0x52, extended: true },
  Delete: { virtualKey: 0x2e, scanCode: 0x53, extended: true },
  Home: { virtualKey: 0x24, scanCode: 0x47, extended: true },
  End: { virtualKey: 0x23, scanCode: 0x4f, extended: true },
  PageUp: { virtualKey: 0x21, scanCode: 0x49, extended: true },
  PageDown: { virtualKey: 0x22, scanCode: 0x51, extended: true },
  ArrowUp: { virtualKey: 0x26, scanCode: 0x48, extended: true },
  ArrowDown: { virtualKey: 0x28, scanCode: 0x50, extended: true },
  ArrowLeft: { virtualKey: 0x25, scanCode: 0x4b, extended: true },
  ArrowRight: { virtualKey: 0x27, scanCode: 0x4d, extended: true },
  MetaLeft: { virtualKey: 0x5b, scanCode: 0x5b, extended: true },
  MetaRight: { virtualKey: 0x5c, scanCode: 0x5c, extended: true },
  ContextMenu: { virtualKey: 0x5d, scanCode: 0x5d, extended: true },
  PrintScreen: { virtualKey: 0x2c, scanCode: 0x37, extended: true },
  // Scan 0x45 alone is NumLock and the real E1 prefix cannot be expressed, so
  // send no scan code and let the server inject VK_PAUSE.
  Pause: { virtualKey: 0x13, scanCode: 0, extended: false },
  F13: { virtualKey: 0x7c, scanCode: 0x64, extended: false },
  F14: { virtualKey: 0x7d, scanCode: 0x65, extended: false },
  F15: { virtualKey: 0x7e, scanCode: 0x66, extended: false },
  F16: { virtualKey: 0x7f, scanCode: 0x67, extended: false },
  F17: { virtualKey: 0x80, scanCode: 0x68, extended: false },
  F18: { virtualKey: 0x81, scanCode: 0x69, extended: false },
  F19: { virtualKey: 0x82, scanCode: 0x6a, extended: false },
  F20: { virtualKey: 0x83, scanCode: 0x6b, extended: false },
  F21: { virtualKey: 0x84, scanCode: 0x6c, extended: false },
  F22: { virtualKey: 0x85, scanCode: 0x6d, extended: false },
  F23: { virtualKey: 0x86, scanCode: 0x6e, extended: false },
  F24: { virtualKey: 0x87, scanCode: 0x76, extended: false },
  NumpadEqual: { virtualKey: 0x92, scanCode: 0x59, extended: false },
  NumpadComma: { virtualKey: 0xc2, scanCode: 0x7e, extended: false },
  IntlRo: { virtualKey: 0xc1, scanCode: 0x73, extended: false },
  IntlYen: { virtualKey: 0xdc, scanCode: 0x7d, extended: false },
  KanaMode: { virtualKey: 0x15, scanCode: 0x70, extended: false },
  Convert: { virtualKey: 0x1c, scanCode: 0x79, extended: false },
  NonConvert: { virtualKey: 0x1d, scanCode: 0x7b, extended: false },
  Lang1: { virtualKey: 0x15, scanCode: 0x72, extended: false },
  Lang2: { virtualKey: 0x19, scanCode: 0x71, extended: false },
  // Volume keys are left out: the player's own OS also acts on them.
  MediaTrackPrevious: { virtualKey: 0xb1, scanCode: 0x10, extended: true },
  MediaTrackNext: { virtualKey: 0xb0, scanCode: 0x19, extended: true },
  MediaPlayPause: { virtualKey: 0xb3, scanCode: 0x22, extended: true },
  MediaStop: { virtualKey: 0xb2, scanCode: 0x24, extended: true },
};

export function toKeyboardWireInfo(code: string, key: string): KeyboardWireInfo {
  const physical = WINDOWS_SCAN_CODES[code];
  if (physical) return physical;
  return {
    virtualKey: toVirtualKey(code, key),
    scanCode: 0,
    extended: false,
  };
}

export interface InputCaptureOptions {
  /** Sends one encoded message; returns false when the channel is not ready. */
  send: (data: ArrayBuffer) => boolean;
  /**
   * The open unordered "hid-state" channel, or null when the server has none.
   * There a lost packet does not hold back the newer ones.
   */
  stateChannel?: () => Pick<RTCDataChannel, "send"> | null;
  /** Element that receives pointer/keyboard focus (the video surface). */
  target: HTMLElement;
  /** Keys the page keeps for itself, such as the overlay shortcut. */
  /** Asked at a click: may it lock the mouse? A sign-in form is used with a free one. Left out = yes. */
  lockPointer?: () => boolean;
  keepKey?: (e: KeyboardEvent) => boolean;
  /** Is it the game's turn with the controllers? Left out = always. Otherwise they are at rest there, but stay plugged in. */
  pads?: () => boolean;
  /** Called on real player input, for the server-side idle timer. */
  onActivity?: () => void;
  /** Reflects pointer-lock state so the UI can prompt the player. */
  onPointerLockChange?: (locked: boolean) => void;
  /** Reflects gamepad presence for the HUD. */
  onGamepadChange?: (connected: boolean) => void;
  /** Surfaces an explicit rejected/expired attachment to the stream UI. */
  onGamepadError?: (message: string) => void;
}

type GamepadAttachmentPhase = "attaching" | "attached" | "rejected";

/** What the guest currently sees of one pad. */
interface GamepadSentState {
  buttons: boolean[];
  /** null until the first state was sent. */
  analog: GamepadAnalog | null;
  analogAt: number;
  /** The position from which the next movement is measured, for the idle timer. */
  restedAnalog: GamepadAnalog;
}

interface GamepadSlotState {
  slot: number;
  source: GamepadSourceClassValue;
  capabilities: number;
  attachSequence: number;
  nextSequence: number;
  generation: number;
  target: ControllerTargetProfileValue;
  lastKeepaliveSequence: number;
  analogSequence: number;
  lastAcknowledgedAt: number;
  lastKeepaliveSentAt: number;
  phase: GamepadAttachmentPhase;
  /** When to retry a transient rejection; 0 means the rejection is final. */
  retryAt: number;
  retries: number;
  /** What the game wants the motors to do. */
  rumble: { strong: number; weak: number; sequence: number; at: number };
  /** What the motors of the controller are doing. */
  vibration: {
    strong: number;
    weak: number;
    since: number;
    actuator?: GamepadHapticActuator | null;
  };
}

const GAMEPAD_KEEPALIVE_MS = 2_000;
const GAMEPAD_ACK_TIMEOUT_MS = 6_000;
/** A server without the fast attach answers after about 6 s. */
const GAMEPAD_ATTACH_TIMEOUT_MS = 10_000;
const GAMEPAD_LEASE_TICK_MS = 1_000;
const GAMEPAD_RETRY_BASE_MS = 2_000;
/** Chrome reads the controller every 4 ms; rAF would add up to a whole refresh. */
const GAMEPAD_POLL_MS = 4;
const GAMEPAD_IDLE_POLL_MS = 250;
/** Steady like a controller on its cable: the next state replaces a lost one. */
const GAMEPAD_ANALOG_MS = 8;
/** Without the state channel each control needs its own ordered message. */
const GAMEPAD_ANALOG_ORDERED_MS = 16;
const GAMEPAD_ANALOG_REST: GamepadAnalog = [0, 0, 0, 0, 0, 0];
/** For the idle timer only: a held or drifting stick is no sign of a player. */
const GAMEPAD_ACTIVE_TILT = 0.08;
const GAMEPAD_ACTIVE_MOVE = 0.02;
/** A running vibration is repeated every 100 ms; after this it must be gone. */
const GAMEPAD_RUMBLE_TIMEOUT_MS = 500;
/** No browser plays an effect longer than 5 s, so a longer one is restarted. */
const GAMEPAD_RUMBLE_EFFECT_MS = 5_000;
const GAMEPAD_RUMBLE_RENEW_MS = 4_500;
/** Chrome reads no input while it changes the motors: once per 60 Hz frame is enough. */
const GAMEPAD_RUMBLE_CHANGE_MS = 16;
const GAMEPAD_RUMBLE_OFF = { strong: 0, weak: 0, sequence: 0, at: 0 };

function sameGamepadAnalog(a: GamepadAnalog, b: GamepadAnalog | null): boolean {
  return b !== null && a.every((value, i) => value === b[i]);
}

function playVibration(
  actuator: GamepadHapticActuator | null | undefined,
  strong: number,
  weak: number,
): void {
  const ignore = () => undefined; // rejected when the controller is gone
  // Stop first: Chrome on a Mac would only scale the running effect down.
  actuator?.reset?.().catch(ignore);
  if (!strong && !weak) return;
  actuator?.playEffect?.("dual-rumble", {
    duration: GAMEPAD_RUMBLE_EFFECT_MS,
    strongMagnitude: strong / 255,
    weakMagnitude: weak / 255,
  }).catch(ignore);
}

const GAMEPAD_MAX_RETRIES = 5;

/** Where the picture is inside the element: `object-contain` leaves bars when the shapes differ. */
export function pictureRect(target: HTMLElement): { left: number; top: number; width: number; height: number } {
  const box = target.getBoundingClientRect();
  const { videoWidth = 0, videoHeight = 0 } = target as Partial<HTMLVideoElement>;
  if (!videoWidth || !videoHeight) return box;
  const scale = Math.min(box.width / videoWidth, box.height / videoHeight);
  const width = videoWidth * scale;
  const height = videoHeight * scale;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
}

function attachmentResultLabel(result: ControllerAttachmentResultValue): string {
  switch (result) {
    case ControllerAttachmentResult.REJECTED_POLICY:
      return "server policy does not permit this controller mapping";
    case ControllerAttachmentResult.REJECTED_PROVIDER_UNAVAILABLE:
      return "the VM could not create the requested virtual controller";
    case ControllerAttachmentResult.REJECTED_SLOT_IN_USE:
      return "the requested VM controller slot is already leased";
    case ControllerAttachmentResult.REJECTED_REATTACH_REQUIRED:
      return "detach before changing the controller profile";
    case ControllerAttachmentResult.REJECTED_CAPABILITIES:
      return "the server does not accept this controller capability set";
    case ControllerAttachmentResult.REJECTED_STALE_SEQUENCE:
      return "the controller lease expired or was replaced";
    default:
      return "the server rejected the controller attachment";
  }
}

/**
 * Captures keyboard, mouse and gamepad and streams them to the host.
 *
 * Gamepads are polled because the Gamepad API has no state-change event in most
 * browsers. Buttons are sent as they change, sticks and triggers at a steady
 * rate.
 */
export class InputCapture {
  private attached = false;
  private gamepadPollTimer: ReturnType<typeof setTimeout> | undefined;
  private gamepadLeaseTimer: number | null = null;
  private gamepadPollFaulted = false;
  private padsForGame = true;
  private readonly pressedKeys = new Set<string>();
  /** Server button ids the guest currently sees as held. */
  private readonly pressedMouseButtons = new Set<number>();
  private readonly gamepadState = new Map<number, GamepadSentState>();
  /** Browser Gamepad.index -> its negotiated guest slot lease. */
  private readonly gamepadSlots = new Map<number, GamepadSlotState>();
  /** Prevent an unsupported controller from logging on every poll. */
  private readonly rejectedGamepads = new Set<number>();
  private lastActivity = 0;

  constructor(private readonly opts: InputCaptureOptions) {}

  attach(): void {
    if (this.attached) return;
    this.attached = true;

    const { target } = this.opts;
    target.tabIndex = target.tabIndex >= 0 ? target.tabIndex : 0;

    target.addEventListener("mousedown", this.onMouseDown);
    // On window, so a release outside the video still reaches the guest.
    window.addEventListener("mouseup", this.onMouseUp);
    target.addEventListener("mousemove", this.onMouseMove);
    target.addEventListener("wheel", this.onWheel, { passive: false });
    target.addEventListener("contextmenu", this.onContextMenu);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("pointerlockchange", this.onPointerLockChange);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    window.addEventListener("gamepadconnected", this.onGamepadConnected);
    window.addEventListener("gamepaddisconnected", this.onGamepadDisconnected);

    // Browsers dispatch gamepadconnected only after the focused page receives
    // an activation gesture. A controller already connected before the stream
    // opened may therefore be visible to getGamepads() without ever delivering
    // a new event. Announce those pads now; the poll below sends their state.
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad) continue;
      this.registerGamepad(pad);
    }

    // Polling stops in background tabs and a browser-specific Gamepad object
    // can throw during it. Lease ownership must not depend on either.
    this.gamepadLeaseTimer = window.setInterval(
      this.maintainAllGamepadLeases,
      GAMEPAD_LEASE_TICK_MS,
    );
    this.pollGamepads();
  }

  detach(): void {
    if (!this.attached) return;
    this.attached = false;

    const { target } = this.opts;
    target.removeEventListener("mousedown", this.onMouseDown);
    window.removeEventListener("mouseup", this.onMouseUp);
    target.removeEventListener("mousemove", this.onMouseMove);
    target.removeEventListener("wheel", this.onWheel);
    target.removeEventListener("contextmenu", this.onContextMenu);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("pointerlockchange", this.onPointerLockChange);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    window.removeEventListener("gamepadconnected", this.onGamepadConnected);
    window.removeEventListener("gamepaddisconnected", this.onGamepadDisconnected);

    clearTimeout(this.gamepadPollTimer);
    if (this.gamepadLeaseTimer !== null) {
      window.clearInterval(this.gamepadLeaseTimer);
      this.gamepadLeaseTimer = null;
    }

    this.releaseAllKeys();
    this.releaseAllMouseButtons();
    for (const [index, state] of this.gamepadSlots) {
      this.detachGamepadLease(state);
      state.rumble = GAMEPAD_RUMBLE_OFF;
      this.updateVibration(index, state);
    }
    this.gamepadSlots.clear();
    this.gamepadState.clear();
    this.rejectedGamepads.clear();
    this.opts.onGamepadChange?.(false);
    if (document.pointerLockElement === target) document.exitPointerLock();
  }

  requestPointerLock(): void {
    // Raw/unaccelerated pointer deltas are the browser capability closest to a
    // physical gaming mouse. Older browsers can reject the option, in which
    // case fall back to ordinary Pointer Lock rather than losing input.
    try {
      const request = this.opts.target.requestPointerLock as
        | ((options?: { unadjustedMovement?: boolean }) => void | Promise<void>)
        | undefined;
      const result = request?.call(this.opts.target, { unadjustedMovement: true });
      if (result && typeof (result as Promise<void>).catch === "function") {
        void (result as Promise<void>).catch(() => this.opts.target.requestPointerLock?.());
      }
    } catch {
      this.opts.target.requestPointerLock?.();
    }
  }

  get isPointerLocked(): boolean {
    return document.pointerLockElement === this.opts.target;
  }

  /** Called by StreamClient for binary messages received on the HID channel. */
  handleInputResponse(data: ArrayBuffer): boolean {
    const response = parseGamepadAttachmentResponse(data);
    if (!response) return false;

    const entry = [...this.gamepadSlots.entries()]
      .find(([, state]) => state.slot === response.slot);
    if (!entry) return false;

    const [gamepadIndex, state] = entry;
    if (response.sequence === state.attachSequence) {
      // An attach can be retransmitted while its first acknowledgement is
      // already in flight. Once accepted, a later identical acknowledgement
      // must not rewind nextSequence and replay previously sent input.
      if (state.phase !== "attaching") return true;
      if (!isAcceptedGamepadAttachment(response.result)) {
        state.phase = "rejected";
        // A slot still held by a closing session, or a provider that is not
        // ready yet, recovers on its own. Other rejections are final.
        const transient =
          response.result === ControllerAttachmentResult.REJECTED_SLOT_IN_USE ||
          response.result === ControllerAttachmentResult.REJECTED_PROVIDER_UNAVAILABLE;
        if (transient && state.retries < GAMEPAD_MAX_RETRIES) {
          state.retryAt = Date.now() + GAMEPAD_RETRY_BASE_MS * 2 ** state.retries;
          state.retries += 1;
        } else {
          state.retryAt = 0;
        }
        this.gamepadState.delete(gamepadIndex);
        this.opts.onGamepadError?.(
          `Controller attachment was rejected (${attachmentResultLabel(response.result)}).`,
        );
        this.opts.onGamepadChange?.(this.hasAttachedGamepad());
        return true;
      }

      state.phase = "attached";
      state.retryAt = 0;
      state.retries = 0;
      state.generation = response.generation;
      state.target = response.target;
      state.nextSequence = response.sequence + 1;
      state.lastAcknowledgedAt = Date.now();
      state.lastKeepaliveSentAt = 0;
      state.lastKeepaliveSequence = 0;
      this.gamepadState.delete(gamepadIndex);
      this.rejectedGamepads.delete(gamepadIndex);
      // Chrome starts the motor driver of a Mac on first use, and reads no input
      // meanwhile. Do that now, not at the first shot.
      playVibration(navigator.getGamepads?.()[gamepadIndex]?.vibrationActuator, 0, 0);
      this.opts.onGamepadChange?.(true);
      return true;
    }

    if (state.phase === "attached" &&
        response.sequence === state.lastKeepaliveSequence) {
      if (isAcceptedGamepadAttachment(response.result) &&
          response.generation === state.generation &&
          response.target === state.target) {
        state.lastAcknowledgedAt = Date.now();
      } else {
        this.restartGamepadAttachment(state);
      }
      return true;
    }
    return false;
  }

  /** Called by StreamClient for messages received on the "hid-state" channel. */
  handleStateMessage(data: ArrayBuffer): void {
    const message = parseGamepadRumble(data);
    if (!message) return;
    for (const [index, state] of this.gamepadSlots) {
      // The channel is unordered, so an older message can still arrive.
      if (state.slot !== message.slot || state.phase !== "attached" ||
          state.generation !== message.generation ||
          message.sequence <= state.rumble.sequence) continue;
      const { strong, weak, sequence } = message;
      state.rumble = { strong, weak, sequence, at: performance.now() };
      this.updateVibration(index, state);
    }
  }

  /** Brings the motors in line with the last message. Every poll calls it too. */
  private updateVibration(index: number, state: GamepadSlotState): void {
    const now = performance.now();
    const { rumble, vibration } = state;
    const wanted = state.phase === "attached" && document.visibilityState === "visible" &&
      now - rumble.at < GAMEPAD_RUMBLE_TIMEOUT_MS;
    const strength = getControllerPreferences().vibration / 100;
    const strong = wanted ? Math.round(rumble.strong * strength) : 0;
    const weak = wanted ? Math.round(rumble.weak * strength) : 0;
    const off = !strong && !weak;
    const age = now - vibration.since;
    if (strong === vibration.strong && weak === vibration.weak) {
      if (off || age < GAMEPAD_RUMBLE_RENEW_MS) return;
    } else if (!off && age < GAMEPAD_RUMBLE_CHANGE_MS) {
      return; // the next poll does it
    }

    const actuator = off
      ? vibration.actuator
      : navigator.getGamepads?.()[index]?.vibrationActuator;
    state.vibration = { strong, weak, since: now, actuator };
    playVibration(actuator, strong, weak);
  }

  /** Throttled so a fast mouse does not generate an activity call per event. */
  private markActivity(): void {
    const now = Date.now();
    if (now - this.lastActivity < 1000) return;
    this.lastActivity = now;
    this.opts.onActivity?.();
  }

  private onMouseDown = (e: MouseEvent) => {
    e.preventDefault();
    // preventDefault also stops focus from moving here, and Space would press a focused toolbar button.
    this.opts.target.focus({ preventScroll: true });
    if (!this.isPointerLocked && (this.opts.lockPointer?.() ?? true)) this.requestPointerLock();
    const button = BROWSER_TO_SERVER_BUTTON[e.button];
    if (button === undefined) return;
    this.pressedMouseButtons.add(button);
    this.opts.send(encodeMouseButton(InputMsgType.MOUSE_BUTTON_DOWN, button));
    this.markActivity();
  };

  private onMouseUp = (e: MouseEvent) => {
    const button = BROWSER_TO_SERVER_BUTTON[e.button];
    // Ignore releases of presses that started elsewhere on the page.
    if (button === undefined || !this.pressedMouseButtons.delete(button)) return;
    e.preventDefault();
    this.opts.send(encodeMouseButton(InputMsgType.MOUSE_BUTTON_UP, button));
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.isPointerLocked) {
      // Relative deltas: what a game with a captured cursor expects.
      if (e.movementX === 0 && e.movementY === 0) return;
      this.opts.send(encodeMouseMove(InputMsgType.MOUSE_MOVE_REL, e.movementX, e.movementY));
    } else {
      // Not locked (desktop/menu use): send normalised absolute position so the
      // remote cursor tracks the local one across any resolution.
      const rect = pictureRect(this.opts.target);
      if (rect.width === 0 || rect.height === 0) return;
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      this.opts.send(encodeMouseMove(InputMsgType.MOUSE_MOVE_ABS, x, y));
    }
    this.markActivity();
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.opts.send(encodeMouseWheel(Math.sign(e.deltaX), -Math.sign(e.deltaY)));
    this.markActivity();
  };

  private onContextMenu = (e: MouseEvent) => {
    // Right-click belongs to the game, not the browser menu.
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.opts.keepKey?.(e)) return;

    e.preventDefault();
    const key = toKeyboardWireInfo(e.code, e.key);
    if (!key.virtualKey) return;

    const repeat = this.pressedKeys.has(e.code);
    this.pressedKeys.add(e.code);
    this.opts.send(encodeKey(
      repeat ? InputMsgType.KEY_REPEAT : InputMsgType.KEY_DOWN,
      key.virtualKey,
      key.scanCode,
      key.extended,
    ));
    this.markActivity();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    // The game never saw this key go down, so the page keeps its release too.
    if (!this.pressedKeys.delete(e.code)) return;
    e.preventDefault();
    const key = toKeyboardWireInfo(e.code, e.key);
    if (!key.virtualKey) return;
    this.opts.send(encodeKey(
      InputMsgType.KEY_UP,
      key.virtualKey,
      key.scanCode,
      key.extended,
    ));
  };

  /**
   * Release everything when focus leaves. Without this, alt-tabbing while
   * holding W leaves the character running forever — the key-up event is
   * delivered to the other window, never to us.
   */
  private onBlur = () => {
    this.releaseAllKeys();
    this.releaseAllMouseButtons();
  };

  /** The machine's mouse, moved by a controller: a place on its screen (0 to 1), the left button, the wheel. */
  point(x: number, y: number): void {
    this.opts.send(encodeMouseMove(InputMsgType.MOUSE_MOVE_ABS, x, y));
    this.markActivity();
  }

  press(down: boolean): void {
    const button = BROWSER_TO_SERVER_BUTTON[0];
    if (down) this.pressedMouseButtons.add(button);
    else if (!this.pressedMouseButtons.delete(button)) return;
    this.opts.send(encodeMouseButton(down ? InputMsgType.MOUSE_BUTTON_DOWN : InputMsgType.MOUSE_BUTTON_UP, button));
    this.markActivity();
  }

  wheel(by: number): void {
    this.opts.send(encodeMouseWheel(0, by));
    this.markActivity();
  }

  /** One key of a keyboard on the screen: down and up again, with Shift around it where a real one needs it. */
  tap(code: string, shift = false): void {
    const keys = [...(shift ? ["ShiftLeft"] : []), code].map((c) => toKeyboardWireInfo(c, ""));
    for (const k of keys) this.opts.send(encodeKey(InputMsgType.KEY_DOWN, k.virtualKey, k.scanCode, k.extended));
    for (const k of keys.reverse()) this.opts.send(encodeKey(InputMsgType.KEY_UP, k.virtualKey, k.scanCode, k.extended));
    this.markActivity();
  }

  /** Hands mouse and keyboard back to the page. Controllers stay plugged in. */
  release(): void {
    this.onBlur();
    if (this.isPointerLocked) document.exitPointerLock();
  }

  private releaseAllMouseButtons(): void {
    for (const button of this.pressedMouseButtons) {
      this.opts.send(encodeMouseButton(InputMsgType.MOUSE_BUTTON_UP, button));
    }
    this.pressedMouseButtons.clear();
  }

  private releaseAllKeys(): void {
    for (const code of this.pressedKeys) {
      const key = toKeyboardWireInfo(code, "");
      if (key.virtualKey) {
        this.opts.send(encodeKey(
          InputMsgType.KEY_UP,
          key.virtualKey,
          key.scanCode,
          key.extended,
        ));
      }
    }
    this.pressedKeys.clear();
  }

  private onPointerLockChange = () => {
    this.opts.onPointerLockChange?.(this.isPointerLocked);
  };

  private onGamepadConnected = (e: Event) => {
    const pad = (e as GamepadEvent).gamepad;
    this.registerGamepad(pad);
  };

  private onGamepadDisconnected = (e: Event) => {
    const pad = (e as GamepadEvent).gamepad;
    const state = this.gamepadSlots.get(pad.index);
    if (state) {
      this.detachGamepadLease(state);
      this.gamepadSlots.delete(pad.index);
    }
    this.gamepadState.delete(pad.index);
    this.rejectedGamepads.delete(pad.index);
    this.opts.onGamepadChange?.(this.hasAttachedGamepad());
  };

  private onVisibilityChange = () => {
    if (!this.attached) return;
    if (document.visibilityState !== "visible") {
      // Polling stops while hidden but the lease timer keeps running, so
      // whatever is held now would stay held until the player returns.
      this.neutralizeGamepads();
      return;
    }

    // Background tabs can be suspended long enough for the server's lease
    // timeout. Only then cross a detach/attach boundary: restarting a live
    // lease would unplug the guest's controller on every tab switch.
    const now = Date.now();
    for (const state of this.gamepadSlots.values()) {
      if (state.phase === "attached" &&
          now - state.lastAcknowledgedAt >= GAMEPAD_ACK_TIMEOUT_MS) {
        this.restartGamepadAttachment(state);
      }
    }
  };

  /** Release held gamepad state but keep the lease and the guest device. */
  private neutralizeGamepads(): void {
    for (const [index, lease] of this.gamepadSlots) {
      const sent = this.gamepadState.get(index);
      if (!sent || lease.phase !== "attached") continue;

      for (let i = 0; i < sent.buttons.length; i++) {
        if (sent.buttons[i]) this.sendGamepadButton(lease, sent, i, false);
      }
      if (!sameGamepadAnalog(GAMEPAD_ANALOG_REST, sent.analog)) {
        this.sendGamepadAnalog(lease, sent, GAMEPAD_ANALOG_REST);
      }
      this.updateVibration(index, lease);
    }
  }

  private sendGamepadButton(
    lease: GamepadSlotState,
    sent: GamepadSentState,
    button: number,
    pressed: boolean,
  ): void {
    const sequence = this.nextGamepadSequence(lease);
    if (!sequence) return;
    if (this.opts.send(encodeGamepadButton(
      lease.slot,
      button,
      pressed,
      pressed ? 1 : 0,
      { generation: lease.generation, sequence },
    ))) {
      sent.buttons[button] = pressed;
      if (pressed) this.markActivity();
    } else {
      this.returnGamepadSequence(lease, sequence);
    }
  }

  private sendGamepadAnalog(
    lease: GamepadSlotState,
    sent: GamepadSentState,
    analog: GamepadAnalog,
  ): void {
    const channel = this.opts.stateChannel?.();
    if (channel) {
      try {
        channel.send(encodeGamepadAnalog(lease.slot, analog, {
          generation: lease.generation,
          sequence: lease.analogSequence + 1,
        }));
      } catch {
        return; // closing
      }
      lease.analogSequence += 1;
    } else {
      for (let i = 0; i < analog.length; i++) {
        if (sent.analog && analog[i] === sent.analog[i]) continue;
        const sequence = this.nextGamepadSequence(lease);
        if (!sequence) return;
        const leased = { generation: lease.generation, sequence };
        if (!this.opts.send(i < 4
          ? encodeGamepadAxis(lease.slot, i, analog[i], leased)
          : encodeGamepadButton(lease.slot, i + 2, analog[i] > 0, analog[i], leased))) {
          this.returnGamepadSequence(lease, sequence);
          return;
        }
      }
    }
    sent.analog = analog;
    sent.analogAt = performance.now();
    const moved = analog.map((value, i) =>
      Math.abs(value - sent.restedAnalog[i]) > GAMEPAD_ACTIVE_MOVE);
    if (moved.includes(true)) {
      sent.restedAnalog = analog;
      if (analog.some((value, i) => moved[i] && Math.abs(value) >= GAMEPAD_ACTIVE_TILT)) {
        this.markActivity();
      }
    }
  }

  private registerGamepad(pad: Gamepad): GamepadSlotState | null {
    // W3C only guarantees button/axis ordering for the standard mapping.
    // Standard-mapped unfamiliar devices are deliberately accepted as GENERIC;
    // only layouts we cannot normalize are rejected locally.
    const capabilities = getGamepadCapabilities(pad);
    if (capabilities !== StandardGamepadCapabilities) {
      this.warnRejectedGamepad(pad, "Unsupported or incomplete gamepad mapping");
      return null;
    }

    const source = getGamepadSourceClass(pad);
    if (source === GamepadSourceClass.UNKNOWN) {
      this.warnRejectedGamepad(pad, "Unable to normalize gamepad mapping");
      return null;
    }

    const existing = this.gamepadSlots.get(pad.index);
    if (existing !== undefined) return existing;

    const usedSlots = new Set(
      [...this.gamepadSlots.values()].map((state) => state.slot),
    );
    let slot = -1;
    for (let candidate = 0; candidate < MaxGamepadSlots; candidate += 1) {
      if (!usedSlots.has(candidate)) {
        slot = candidate;
        break;
      }
    }
    if (slot < 0) {
      console.warn("Ignoring gamepad: all four guest controller slots are occupied.");
      return null;
    }

    this.rejectedGamepads.delete(pad.index);
    const state: GamepadSlotState = {
      slot,
      source,
      capabilities,
      attachSequence: 0,
      nextSequence: 1,
      generation: 0,
      target: ControllerTargetProfile.NONE,
      lastKeepaliveSequence: 0,
      analogSequence: 0,
      lastAcknowledgedAt: Date.now(),
      lastKeepaliveSentAt: 0,
      phase: "attaching",
      retryAt: 0,
      retries: 0,
      rumble: GAMEPAD_RUMBLE_OFF,
      vibration: { strong: 0, weak: 0, since: 0 },
    };
    this.gamepadSlots.set(pad.index, state);
    this.gamepadState.delete(pad.index);
    this.beginGamepadAttachment(state);
    return state;
  }

  private beginGamepadAttachment(state: GamepadSlotState): void {
    const sequence = this.nextGamepadSequence(state);
    if (!sequence) return;

    state.attachSequence = sequence;
    state.generation = 0;
    state.target = ControllerTargetProfile.NONE;
    state.lastKeepaliveSequence = 0;
    state.analogSequence = 0;
    state.rumble = GAMEPAD_RUMBLE_OFF;
    state.lastAcknowledgedAt = Date.now();
    state.lastKeepaliveSentAt = 0;
    state.phase = "attaching";
    if (!this.opts.send(encodeGamepadAttachment({
      slot: state.slot,
      source: state.source,
      capabilities: state.capabilities,
      sequence,
    }))) {
      this.opts.onGamepadError?.(
        "Controller attachment could not be sent because the input channel is closed.",
      );
    }
  }

  private restartGamepadAttachment(state: GamepadSlotState): void {
    if (state.phase === "rejected") return;
    this.detachGamepadLease(state);
    this.beginGamepadAttachment(state);
  }

  private detachGamepadLease(state: GamepadSlotState): void {
    if (state.phase === "attached") {
      const sequence = this.nextGamepadSequence(state);
      if (sequence) {
        this.opts.send(encodeGamepadDisconnect(state.slot, {
          generation: state.generation,
          sequence,
        }));
      }
    } else if (state.phase === "attaching" && state.attachSequence !== 0) {
      // Cancel only the unresolved attachment sequence. The server refuses a
      // generation-zero cancellation for a newer replacement lease.
      this.opts.send(encodeGamepadDisconnect(state.slot, {
        generation: 0,
        sequence: state.attachSequence,
      }));
    }
  }

  private nextGamepadSequence(state: GamepadSlotState): number {
    if (state.nextSequence >= 0xffff_ffff) {
      state.phase = "rejected";
      this.opts.onGamepadError?.(
        "Controller sequence limit reached; reconnect the controller.",
      );
      return 0;
    }
    const sequence = state.nextSequence;
    state.nextSequence += 1;
    return sequence;
  }

  private returnGamepadSequence(state: GamepadSlotState, sequence: number): void {
    // send() returns false only before a message is queued or after a
    // synchronous throw. Reusing this sequence prevents a gap that the
    // server's strict lease sequencing correctly rejects as stale.
    if (state.nextSequence === sequence + 1) state.nextSequence = sequence;
  }

  private hasAttachedGamepad(): boolean {
    return [...this.gamepadSlots.values()]
      .some((state) => state.phase === "attached");
  }

  private maintainGamepadLease(state: GamepadSlotState, now: number): void {
    if (state.phase === "rejected") {
      if (state.retryAt === 0 || now < state.retryAt) return;
      state.retryAt = 0;
      this.beginGamepadAttachment(state);
      return;
    }
    if (state.phase === "attaching") {
      if (now - state.lastAcknowledgedAt >= GAMEPAD_ATTACH_TIMEOUT_MS) {
        this.restartGamepadAttachment(state);
      }
      return;
    }
    if (now - state.lastAcknowledgedAt >= GAMEPAD_ACK_TIMEOUT_MS) {
      this.restartGamepadAttachment(state);
      return;
    }
    if (now - state.lastKeepaliveSentAt < GAMEPAD_KEEPALIVE_MS) return;

    const sequence = this.nextGamepadSequence(state);
    if (!sequence) return;
    const previousKeepaliveSequence = state.lastKeepaliveSequence;
    state.lastKeepaliveSequence = sequence;
    if (this.opts.send(encodeGamepadLeaseKeepalive(state.slot, {
      generation: state.generation,
      sequence,
    }))) {
      state.lastKeepaliveSentAt = now;
    } else {
      state.lastKeepaliveSequence = previousKeepaliveSequence;
      this.returnGamepadSequence(state, sequence);
    }
  }

  private warnRejectedGamepad(pad: Gamepad, reason: string): void {
    if (this.rejectedGamepads.has(pad.index)) return;
    this.rejectedGamepads.add(pad.index);
    // Gamepad.id is user-agent-defined device metadata. Keep it local even in
    // diagnostics; neither logs nor the wire protocol retain it.
    console.warn(`${reason}.`);
    this.opts.onGamepadError?.(
      `${reason}. This controller cannot be used.`,
    );
  }

  private maintainAllGamepadLeases = (): void => {
    if (!this.attached) return;
    const now = Date.now();
    for (const state of this.gamepadSlots.values()) {
      this.maintainGamepadLease(state, now);
    }
  };

  private pollGamepads = () => {
    if (!this.attached) return;

    try {
      for (const [index, state] of this.gamepadSlots) this.updateVibration(index, state);
      // A hidden page has released everything and must not press it again.
      const mine = this.opts.pads?.() ?? true;
      if (this.padsForGame && !mine) this.neutralizeGamepads();
      this.padsForGame = mine;
      const pads = mine && document.visibilityState === "visible" ? navigator.getGamepads?.() ?? [] : [];
      for (const pad of pads) {
        if (!pad) continue;
        const lease = this.registerGamepad(pad);
        if (!lease || lease.phase !== "attached") continue;

        let sent = this.gamepadState.get(pad.index);
        if (!sent) {
          sent = {
            // FrozenArray is specified as array-like; Array.from also handles
            // browser implementations that do not expose Array.prototype.map.
            buttons: Array.from(pad.buttons, () => false),
            analog: null,
            analogAt: 0,
            restedAnalog: GAMEPAD_ANALOG_REST,
          };
          this.gamepadState.set(pad.index, sent);
        }

        // exact values as long as the player sets no dead zone: games have their own, made for the raw stick
        const { buttons: held, analog } = applySettings(readPad(pad), getControllerPreferences());
        const steady = Boolean(this.opts.stateChannel?.());
        // An older server refuses the touchpad click and everything after it.
        const buttons = Math.min(pad.buttons.length, steady ? 18 : 17);
        for (let i = 0; i < buttons; i++) {
          if (i === 6 || i === 7) continue; // triggers, sent with the sticks
          const pressed = held[i];
          if (pressed !== sent.buttons[i]) this.sendGamepadButton(lease, sent, i, pressed);
        }

        const interval = steady ? GAMEPAD_ANALOG_MS : GAMEPAD_ANALOG_ORDERED_MS;
        // Timers can fire a little early.
        if (performance.now() - sent.analogAt >= interval - 1 &&
            (steady || !sameGamepadAnalog(analog, sent.analog))) {
          this.sendGamepadAnalog(lease, sent, analog);
        }
      }
      this.gamepadPollFaulted = false;
    } catch {
      if (!this.gamepadPollFaulted) {
        this.gamepadPollFaulted = true;
        this.opts.onGamepadError?.(
          "Controller polling encountered a browser error; retrying.",
        );
      }
    } finally {
      // Never strand an acknowledged lease because one malformed browser
      // Gamepad object interrupted a poll.
      if (this.attached) {
        this.gamepadPollTimer = setTimeout(
          this.pollGamepads,
          this.gamepadSlots.size ? GAMEPAD_POLL_MS : GAMEPAD_IDLE_POLL_MS,
        );
      }
    }
  };
}
