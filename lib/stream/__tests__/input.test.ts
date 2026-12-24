/* eslint-disable @typescript-eslint/no-explicit-any -- the tests reach into private state */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ControllerAttachmentProtocolVersion,
  ControllerAttachmentResult,
  ControllerCapabilitySchemaVersion,
  ControllerTargetProfile,
  GamepadCapability,
  GamepadPhysicalFamily,
  GamepadSourceClass,
  InputCapture,
  InputMsgType,
  StandardGamepadCapabilities,
  encodeGamepadAnalog,
  encodeGamepadAttachment,
  encodeGamepadAxis,
  encodeGamepadButton,
  encodeGamepadDisconnect,
  encodeGamepadLeaseKeepalive,
  encodeGamepadPresence,
  encodeKey,
  encodeMouseButton,
  encodeMouseMove,
  encodeMouseWheel,
  getGamepadCapabilities,
  getGamepadPhysicalFamily,
  getGamepadSourceClass,
  parseGamepadAttachmentResponse,
  parseGamepadRumble,
  toKeyboardWireInfo,
  toVirtualKey,
} from "../input";

describe("stream input wire protocol", () => {
  it("encodes keyboard messages as type + little-endian uint16 VK", () => {
    const view = new DataView(encodeKey(InputMsgType.KEY_DOWN, 0x1234));
    expect(view.byteLength).toBe(3);
    expect(view.getUint8(0)).toBe(InputMsgType.KEY_DOWN);
    expect(view.getUint16(1, true)).toBe(0x1234);
  });

  it("encodes relative mouse movement as two little-endian floats", () => {
    const view = new DataView(encodeMouseMove(InputMsgType.MOUSE_MOVE_REL, 12.5, -3.25));
    expect(view.byteLength).toBe(9);
    expect(view.getUint8(0)).toBe(InputMsgType.MOUSE_MOVE_REL);
    expect(view.getFloat32(1, true)).toBeCloseTo(12.5);
    expect(view.getFloat32(5, true)).toBeCloseTo(-3.25);
  });

  it("encodes mouse buttons in the two-byte server layout", () => {
    const view = new DataView(encodeMouseButton(InputMsgType.MOUSE_BUTTON_DOWN, 2));
    expect([...new Uint8Array(view.buffer)]).toEqual([InputMsgType.MOUSE_BUTTON_DOWN, 2]);
  });

  it("encodes wheel deltas in server order dx then dy", () => {
    const view = new DataView(encodeMouseWheel(-1, 1));
    expect(view.getUint8(0)).toBe(InputMsgType.MOUSE_WHEEL);
    expect(view.getFloat32(1, true)).toBe(-1);
    expect(view.getFloat32(5, true)).toBe(1);
  });

  it("encodes gamepad buttons with analog trigger travel", () => {
    const view = new DataView(encodeGamepadButton(1, 6, true, 0.42));
    expect(view.byteLength).toBe(8);
    expect([...new Uint8Array(view.buffer.slice(0, 4))]).toEqual([
      InputMsgType.GAMEPAD_BUTTON,
      1,
      6,
      1,
    ]);
    expect(view.getFloat32(4, true)).toBeCloseTo(0.42);
  });

  it("encodes gamepad axes with a little-endian float", () => {
    const view = new DataView(encodeGamepadAxis(0, 3, -0.75));
    expect(view.byteLength).toBe(7);
    expect(view.getUint8(0)).toBe(InputMsgType.GAMEPAD_AXIS);
    expect(view.getUint8(1)).toBe(0);
    expect(view.getUint8(2)).toBe(3);
    expect(view.getFloat32(3, true)).toBeCloseTo(-0.75);
  });

  it("encodes all sticks and triggers of one pad in one message", () => {
    const view = new DataView(encodeGamepadAnalog(
      1, [-1, 0.03, 0, 1, 0.5, 1], { generation: 7, sequence: 9 },
    ));
    expect(view.byteLength).toBe(22);
    expect(view.getUint8(0)).toBe(InputMsgType.GAMEPAD_ANALOG);
    expect(view.getUint8(1)).toBe(1);
    expect(view.getUint32(2, true)).toBe(7);
    expect(view.getUint32(6, true)).toBe(9);
    expect([10, 12, 14, 16].map((offset) => view.getInt16(offset, true)))
      .toEqual([-32767, 983, 0, 32767]);
    expect([18, 20].map((offset) => view.getUint16(offset, true))).toEqual([32768, 65535]);
  });

  it("appends a backwards-compatible physical family to gamepad connects", () => {
    expect([...new Uint8Array(
      encodeGamepadPresence(true, 2, GamepadPhysicalFamily.DUALSENSE),
    )]).toEqual([
      InputMsgType.GAMEPAD_CONNECT,
      2,
      GamepadPhysicalFamily.DUALSENSE,
    ]);
    expect([...new Uint8Array(encodeGamepadPresence(false, 2))]).toEqual([
      InputMsgType.GAMEPAD_DISCONNECT,
      2,
    ]);
  });

  it("serializes the versioned attachment without browser device metadata", () => {
    const view = new DataView(encodeGamepadAttachment({
      slot: 2,
      source: GamepadSourceClass.PS5_DUALSENSE,
      capabilities: StandardGamepadCapabilities,
      sequence: 41,
    }));
    expect(view.byteLength).toBe(13);
    expect(view.getUint8(0)).toBe(InputMsgType.GAMEPAD_ATTACH);
    expect(view.getUint8(1)).toBe(ControllerAttachmentProtocolVersion);
    expect(view.getUint8(2)).toBe(2);
    expect(view.getUint8(3)).toBe(GamepadSourceClass.PS5_DUALSENSE);
    expect(view.getUint8(4)).toBe(ControllerCapabilitySchemaVersion);
    expect(view.getUint32(5, true)).toBe(StandardGamepadCapabilities);
    expect(view.getUint32(9, true)).toBe(41);
  });

  it("parses only a valid accepted attachment acknowledgement", () => {
    const wire = new ArrayBuffer(13);
    const view = new DataView(wire);
    view.setUint8(0, InputMsgType.GAMEPAD_ATTACH_RESULT);
    view.setUint8(1, ControllerAttachmentProtocolVersion);
    view.setUint8(2, 1);
    view.setUint8(3, ControllerAttachmentResult.DS4_COMPATIBILITY);
    view.setUint8(4, ControllerTargetProfile.DUALSHOCK4);
    view.setUint32(5, 7, true);
    view.setUint32(9, 9, true);

    expect(parseGamepadAttachmentResponse(wire)).toEqual({
      slot: 1,
      result: ControllerAttachmentResult.DS4_COMPATIBILITY,
      target: ControllerTargetProfile.DUALSHOCK4,
      generation: 7,
      sequence: 9,
    });
    view.setUint32(5, 0, true);
    expect(parseGamepadAttachmentResponse(wire)).toBeNull();
  });

  it("accepts a native DualSense acknowledgement", () => {
    const wire = new ArrayBuffer(13);
    const view = new DataView(wire);
    view.setUint8(0, InputMsgType.GAMEPAD_ATTACH_RESULT);
    view.setUint8(1, ControllerAttachmentProtocolVersion);
    view.setUint8(2, 0);
    view.setUint8(3, ControllerAttachmentResult.ACCEPTED_DUALSENSE);
    view.setUint8(4, ControllerTargetProfile.DUALSENSE);
    view.setUint32(5, 3, true);
    view.setUint32(9, 1, true);

    expect(parseGamepadAttachmentResponse(wire)).toEqual({
      slot: 0,
      result: ControllerAttachmentResult.ACCEPTED_DUALSENSE,
      target: ControllerTargetProfile.DUALSENSE,
      generation: 3,
      sequence: 1,
    });
  });

  it("honors a generic HID acknowledgement and still drops unknown codes", () => {
    const wire = new ArrayBuffer(13);
    const view = new DataView(wire);
    view.setUint8(0, InputMsgType.GAMEPAD_ATTACH_RESULT);
    view.setUint8(1, ControllerAttachmentProtocolVersion);
    view.setUint8(2, 3);
    view.setUint8(3, ControllerAttachmentResult.DUALSENSE_GENERIC_HID_COMPATIBILITY);
    view.setUint8(4, ControllerTargetProfile.GENERIC_HID);
    view.setUint32(5, 4, true);
    view.setUint32(9, 5, true);

    expect(parseGamepadAttachmentResponse(wire)).toEqual({
      slot: 3,
      result: ControllerAttachmentResult.DUALSENSE_GENERIC_HID_COMPATIBILITY,
      target: ControllerTargetProfile.GENERIC_HID,
      generation: 4,
      sequence: 5,
    });

    view.setUint8(3, 50);
    expect(parseGamepadAttachmentResponse(wire)).toBeNull();
    view.setUint8(3, ControllerAttachmentResult.ACCEPTED_GENERIC_HID);
    view.setUint8(4, 5);
    expect(parseGamepadAttachmentResponse(wire)).toBeNull();
  });

  it("binds negotiated input, keepalive, and detach to the lease generation", () => {
    const button = new DataView(encodeGamepadButton(1, 6, true, 0.42, {
      generation: 17,
      sequence: 18,
    }));
    expect(button.byteLength).toBe(16);
    expect(button.getUint32(8, true)).toBe(17);
    expect(button.getUint32(12, true)).toBe(18);

    const axis = new DataView(encodeGamepadAxis(1, 3, -0.5, {
      generation: 17,
      sequence: 19,
    }));
    expect(axis.byteLength).toBe(15);
    expect(axis.getUint32(7, true)).toBe(17);
    expect(axis.getUint32(11, true)).toBe(19);

    const keepalive = new DataView(encodeGamepadLeaseKeepalive(1, {
      generation: 17,
      sequence: 20,
    }));
    expect(keepalive.getUint8(0)).toBe(InputMsgType.GAMEPAD_KEEPALIVE);
    expect(keepalive.getUint32(2, true)).toBe(17);
    expect(keepalive.getUint32(6, true)).toBe(20);

    const cancel = new DataView(encodeGamepadDisconnect(1, {
      generation: 0,
      sequence: 18,
    }));
    expect(cancel.getUint8(0)).toBe(InputMsgType.GAMEPAD_DISCONNECT);
    expect(cancel.getUint32(2, true)).toBe(0);
    expect(cancel.getUint32(6, true)).toBe(18);
  });

  it("does not emit gamepad state until the server accepts its attachment", () => {
    const sent: ArrayBuffer[] = [];
    const changes: boolean[] = [];
    const capture = new InputCapture({
      target: {} as HTMLElement,
      send: (message) => {
        sent.push(message);
        return true;
      },
      onGamepadChange: (connected) => changes.push(connected),
    });
    const gamepad = {
      ...gamepadMetadata("DualSense Wireless Controller (Vendor: 054c Product: 0ce6)"),
      index: 0,
    } as Gamepad;

    (capture as any).registerGamepad(gamepad);
    expect(sent).toHaveLength(1);
    const attach = new DataView(sent[0]);
    expect(attach.getUint8(0)).toBe(InputMsgType.GAMEPAD_ATTACH);

    const accepted = new ArrayBuffer(13);
    const view = new DataView(accepted);
    view.setUint8(0, InputMsgType.GAMEPAD_ATTACH_RESULT);
    view.setUint8(1, ControllerAttachmentProtocolVersion);
    view.setUint8(2, 0);
    view.setUint8(3, ControllerAttachmentResult.DS4_COMPATIBILITY);
    view.setUint8(4, ControllerTargetProfile.DUALSHOCK4);
    view.setUint32(5, 17, true);
    view.setUint32(9, attach.getUint32(9, true), true);
    expect(capture.handleInputResponse(accepted)).toBe(true);
    expect(changes).toEqual([true]);
    expect(sent).toHaveLength(1);
  });

  it("does not rewind a lease after a duplicate attach acknowledgement", () => {
    const sent: ArrayBuffer[] = [];
    const changes: boolean[] = [];
    const capture = new InputCapture({
      target: {} as HTMLElement,
      send: (message) => {
        sent.push(message);
        return true;
      },
      onGamepadChange: (connected) => changes.push(connected),
    });
    const gamepad = {
      ...gamepadMetadata("DualSense Wireless Controller (Vendor: 054c Product: 0ce6)"),
      index: 0,
    } as Gamepad;

    (capture as any).registerGamepad(gamepad);
    const attach = new DataView(sent[0]);
    const accepted = new ArrayBuffer(13);
    const view = new DataView(accepted);
    view.setUint8(0, InputMsgType.GAMEPAD_ATTACH_RESULT);
    view.setUint8(1, ControllerAttachmentProtocolVersion);
    view.setUint8(2, 0);
    view.setUint8(3, ControllerAttachmentResult.DS4_COMPATIBILITY);
    view.setUint8(4, ControllerTargetProfile.DUALSHOCK4);
    view.setUint32(5, 17, true);
    view.setUint32(9, attach.getUint32(9, true), true);

    expect(capture.handleInputResponse(accepted)).toBe(true);
    const state = (capture as any).gamepadSlots.get(0);
    expect(state.nextSequence).toBe(attach.getUint32(9, true) + 1);
    expect(capture.handleInputResponse(accepted)).toBe(true);
    expect(state.phase).toBe("attached");
    expect(state.nextSequence).toBe(attach.getUint32(9, true) + 1);
    expect(changes).toEqual([true]);
  });

  it("renews an accepted native DualSense lease with its next sequence", () => {
    const sent: ArrayBuffer[] = [];
    const capture = new InputCapture({
      target: {} as HTMLElement,
      send: (message) => {
        sent.push(message);
        return true;
      },
    });
    const gamepad = {
      ...gamepadMetadata("DualSense Wireless Controller (Vendor: 054c Product: 0ce6)"),
      index: 0,
    } as Gamepad;

    (capture as any).registerGamepad(gamepad);
    const attach = new DataView(sent[0]);
    const accepted = new ArrayBuffer(13);
    const view = new DataView(accepted);
    view.setUint8(0, InputMsgType.GAMEPAD_ATTACH_RESULT);
    view.setUint8(1, ControllerAttachmentProtocolVersion);
    view.setUint8(2, 0);
    view.setUint8(3, ControllerAttachmentResult.ACCEPTED_DUALSENSE);
    view.setUint8(4, ControllerTargetProfile.DUALSENSE);
    view.setUint32(5, 17, true);
    view.setUint32(9, attach.getUint32(9, true), true);

    expect(capture.handleInputResponse(accepted)).toBe(true);
    const state = (capture as any).gamepadSlots.get(0);
    (capture as any).maintainGamepadLease(state, Date.now());

    expect(sent).toHaveLength(2);
    const keepalive = new DataView(sent[1]);
    expect(keepalive.getUint8(0)).toBe(InputMsgType.GAMEPAD_KEEPALIVE);
    expect(keepalive.getUint32(2, true)).toBe(17);
    expect(keepalive.getUint32(6, true)).toBe(
      attach.getUint32(9, true) + 1,
    );
  });

  it("keeps a rejected generic controller from emitting state", () => {
    const sent: ArrayBuffer[] = [];
    const errors: string[] = [];
    const capture = new InputCapture({
      target: {} as HTMLElement,
      send: (message) => {
        sent.push(message);
        return true;
      },
      onGamepadError: (message) => errors.push(message),
    });
    const gamepad = {
      ...gamepadMetadata("An unfamiliar standard gamepad"),
      index: 1,
    } as Gamepad;

    (capture as any).registerGamepad(gamepad);
    const attach = new DataView(sent[0]);
    expect(attach.getUint8(3)).toBe(GamepadSourceClass.GENERIC);
    const rejected = new ArrayBuffer(13);
    const view = new DataView(rejected);
    view.setUint8(0, InputMsgType.GAMEPAD_ATTACH_RESULT);
    view.setUint8(1, ControllerAttachmentProtocolVersion);
    view.setUint8(2, 0);
    view.setUint8(3, ControllerAttachmentResult.REJECTED_POLICY);
    view.setUint8(4, ControllerTargetProfile.NONE);
    view.setUint32(9, attach.getUint32(9, true), true);

    expect(capture.handleInputResponse(rejected)).toBe(true);
    expect(errors[0]).toContain("server policy");
    expect(sent).toHaveLength(1);
  });
});

const gamepadMetadata = (
  id: string,
  mapping = "standard",
  buttonCount = 17,
  axisCount = 4,
) => ({
  id,
  mapping,
  buttons: Array.from({ length: buttonCount }),
  axes: Array.from({ length: axisCount }),
}) as Pick<Gamepad, "id" | "mapping" | "buttons" | "axes">;

describe("gamepad lease lifecycle", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const XBOX_ID = "Xbox 360 Controller (XInput STANDARD GAMEPAD)";

  const livePad = (index: number, id = XBOX_ID) => ({
    index,
    id,
    mapping: "standard",
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    axes: [0, 0, 0, 0],
  });

  const setup = ({ stateChannel = false } = {}) => {
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const page = { visibilityState: "visible" };
    const pads: ReturnType<typeof livePad>[] = [];
    vi.stubGlobal("document", page);
    vi.stubGlobal("navigator", { getGamepads: () => pads });
    vi.stubGlobal("setTimeout", () => 1);

    const sent: DataView[] = [];
    const states: DataView[] = [];
    const errors: string[] = [];
    const onActivity = vi.fn();
    const channel = {
      send: (message: ArrayBuffer) => { states.push(new DataView(message)); },
    } as unknown as RTCDataChannel;
    const capture = new InputCapture({
      target: {} as HTMLElement,
      send: (message) => {
        sent.push(new DataView(message));
        return true;
      },
      stateChannel: () => (stateChannel ? channel : null),
      onActivity,
      onGamepadError: (message) => errors.push(message),
    }) as any;
    capture.attached = true;

    const reply = (slot: number, result: number, target: number, generation: number, sequence: number) => {
      const view = new DataView(new ArrayBuffer(13));
      view.setUint8(0, InputMsgType.GAMEPAD_ATTACH_RESULT);
      view.setUint8(1, ControllerAttachmentProtocolVersion);
      view.setUint8(2, slot);
      view.setUint8(3, result);
      view.setUint8(4, target);
      view.setUint32(5, generation, true);
      view.setUint32(9, sequence, true);
      capture.handleInputResponse(view.buffer);
    };
    const accept = (slot: number) =>
      reply(slot, ControllerAttachmentResult.ACCEPTED_X360, ControllerTargetProfile.XBOX360, 5, 1);
    const types = () => sent.map((message) => message.getUint8(0));
    const advance = (ms: number) => { now += ms; };
    return { capture, page, pads, sent, states, errors, onActivity, reply, accept, types, advance };
  };

  it("releases held state on hide and keeps the lease on return", () => {
    const { capture, page, pads, sent, accept, types, advance } = setup();
    pads.push(livePad(0));
    capture.pollGamepads();
    accept(0);
    capture.pollGamepads();
    advance(16);
    pads[0].buttons[0] = { pressed: true, value: 1 };
    pads[0].buttons[7] = { pressed: true, value: 1 };
    pads[0].axes = [0, -1, 0, 0];
    capture.pollGamepads();

    sent.length = 0;
    page.visibilityState = "hidden";
    capture.onVisibilityChange();
    // Buttons, then sticks, then triggers.
    expect(types()).toEqual([
      InputMsgType.GAMEPAD_BUTTON,
      InputMsgType.GAMEPAD_AXIS,
      InputMsgType.GAMEPAD_BUTTON,
    ]);
    expect(sent[0].getUint8(3)).toBe(0);
    expect(sent[1].getFloat32(3, true)).toBe(0);
    expect(sent[2].getUint8(2)).toBe(7);
    expect(sent[2].getFloat32(4, true)).toBe(0);

    // Still held on the controller, but nothing may be pressed while hidden.
    sent.length = 0;
    advance(100);
    capture.pollGamepads();
    expect(sent).toHaveLength(0);

    page.visibilityState = "visible";
    capture.onVisibilityChange();
    expect(sent).toHaveLength(0);
    capture.pollGamepads();
    expect(types()).toEqual([
      InputMsgType.GAMEPAD_BUTTON,
      InputMsgType.GAMEPAD_AXIS,
      InputMsgType.GAMEPAD_BUTTON,
    ]);
  });

  it("streams exact sticks and triggers at a steady rate on the state channel", () => {
    const { capture, pads, sent, states, accept, advance } = setup({ stateChannel: true });
    pads.push(livePad(0));
    capture.pollGamepads();
    accept(0);
    sent.length = 0;
    pads[0].axes = [0.03, -0.05, 0, 0];
    pads[0].buttons[6] = { pressed: true, value: 0.25 };
    for (let i = 0; i < 6; i++) {
      capture.pollGamepads();
      advance(4);
    }
    // Every 8 ms, changed or not, and nothing on the ordered channel.
    expect(sent).toHaveLength(0);
    expect(states.map((message) => message.getUint32(6, true))).toEqual([1, 2, 3]);
    expect(states[2].getInt16(10, true)).toBe(Math.round(0.03 * 32767));
    expect(states[2].getInt16(12, true)).toBe(Math.round(-0.05 * 32767));
    expect(states[2].getUint16(18, true)).toBe(Math.round(0.25 * 65535));

    // A new lease starts counting again.
    capture.restartGamepadAttachment(capture.gamepadSlots.get(0));
    expect(capture.gamepadSlots.get(0).analogSequence).toBe(0);
  });

  it("sends the touchpad click only to servers that know it", () => {
    for (const stateChannel of [true, false]) {
      const { capture, pads, sent, accept } = setup({ stateChannel });
      pads.push(livePad(0));
      pads[0].buttons.push({ pressed: false, value: 0 });
      capture.pollGamepads();
      accept(0);
      capture.pollGamepads();
      sent.length = 0;
      pads[0].buttons[17] = { pressed: true, value: 1 };
      capture.pollGamepads();
      expect(sent.map((message) => message.getUint8(2))).toEqual(stateChannel ? [17] : []);
    }
  });

  it("counts a moving stick as player activity, a held or drifting one not", () => {
    const { capture, pads, accept, advance, onActivity } = setup({ stateChannel: true });
    pads.push(livePad(0));
    capture.pollGamepads();
    accept(0);
    const hold = (x: number, ms: number) => {
      pads[0].axes = [x, 0, 0, 0];
      for (let t = 0; t < ms; t += 8) {
        capture.pollGamepads();
        advance(8);
      }
      const calls = onActivity.mock.calls.length;
      onActivity.mockClear();
      return calls;
    };
    expect(hold(0.05, 3_000)).toBe(0);
    expect(hold(1, 3_000)).toBe(1);
    expect(hold(0.99, 3_000)).toBe(0);
    expect(hold(0, 3_000)).toBe(0);
    expect(hold(0.99, 3_000)).toBe(1);
  });

  const vibrating = () => {
    const test = setup({ stateChannel: true });
    const { capture, page, pads, accept, advance } = test;
    const motors: (string | number[])[] = [];
    const actuator = {
      // Chrome rejects when the controller is gone; that must not surface.
      reset: () => { motors.push("off"); return Promise.reject(new Error("gone")); },
      playEffect: (type: string, effect: GamepadEffectParameters) => {
        expect(type).toBe("dual-rumble");
        expect(effect.duration).toBeLessThanOrEqual(5_000);
        motors.push([effect.strongMagnitude! * 255, effect.weakMagnitude! * 255].map(Math.round));
        return Promise.reject(new Error("gone"));
      },
    };
    pads.push({ ...livePad(0), vibrationActuator: actuator } as ReturnType<typeof livePad>);
    capture.pollGamepads();
    accept(0);
    const game = (sequence: number, strong: number, weak: number, generation = 5, slot = 0) => {
      const view = new DataView(new ArrayBuffer(12));
      view.setUint8(0, InputMsgType.GAMEPAD_RUMBLE);
      view.setUint8(1, slot);
      view.setUint32(2, generation, true);
      view.setUint32(6, sequence, true);
      view.setUint8(10, strong);
      view.setUint8(11, weak);
      capture.handleStateMessage(view.buffer);
    };
    const poll = (ms: number) => {
      for (let t = 0; t < ms; t += 4) {
        advance(4);
        capture.pollGamepads();
      }
    };
    const took = () => motors.splice(0);
    return { capture, page, game, poll, took };
  };

  it("vibrates as strongly as the game asks", () => {
    const { game, poll, took } = vibrating();
    expect(took()).toEqual(["off"]); // starts the driver before it is needed

    poll(100);
    game(1, 200, 100);
    expect(took()).toEqual(["off", [200, 100]]);
    // The server repeats a running vibration. It plays on without a gap, and is
    // restarted before the browser's limit of 5 s ends it.
    for (let i = 0; i < 44; i++) {
      poll(100);
      game(2 + i, 200, 100);
    }
    expect(took()).toEqual([]);
    poll(100);
    expect(took()).toEqual(["off", [200, 100]]);

    // Faster changes than motors can follow are merged; the last one counts.
    game(50, 90, 0);
    game(51, 80, 0);
    expect(took()).toEqual([]);
    poll(16);
    expect(took()).toEqual(["off", [80, 0]]);

    // A stop is never held back.
    game(52, 0, 0);
    game(53, 0, 0);
    poll(1_000);
    expect(took()).toEqual(["off"]);
  });

  it("ignores vibration that is late or for another controller", () => {
    const { game, poll, took } = vibrating();
    poll(100);
    game(7, 200, 0);
    poll(100);
    took();
    game(6, 10, 10);
    game(7, 10, 10);
    game(8, 10, 10, 4);
    game(9, 10, 10, 5, 1);
    poll(100);
    expect(took()).toEqual([]);
    expect(parseGamepadRumble(new ArrayBuffer(12))).toBeNull();
    expect(parseGamepadRumble(new ArrayBuffer(13))).toBeNull();
  });

  it("stops the motors when nobody else will", () => {
    const { capture, page, game, poll, took } = vibrating();
    poll(100);
    took();

    // The connection died in the middle of a vibration.
    game(1, 200, 0);
    poll(496);
    expect(took()).toEqual(["off", [200, 0]]);
    poll(8);
    expect(took()).toEqual(["off"]);

    // The player looks at another tab. Chrome lets the motors run there.
    poll(16);
    game(2, 200, 0);
    expect(took()).toEqual(["off", [200, 0]]);
    page.visibilityState = "hidden";
    capture.onVisibilityChange();
    game(3, 200, 0);
    poll(100);
    expect(took()).toEqual(["off"]);
    page.visibilityState = "visible";
    game(4, 200, 0);
    expect(took()).toEqual(["off", [200, 0]]);

    // The controller has to attach again.
    capture.restartGamepadAttachment(capture.gamepadSlots.get(0));
    poll(4);
    expect(took()).toEqual(["off"]);
  });

  it("stops the motors when the stream ends", () => {
    const { capture, page, game, poll, took } = vibrating();
    poll(100);
    game(1, 0, 255);
    took();
    vi.stubGlobal("window", { removeEventListener: () => {} });
    Object.assign(page, { removeEventListener: () => {} });
    capture.opts.target.removeEventListener = () => {};
    capture.detach();
    expect(took()).toEqual(["off"]);
  });

  it("reattaches on return only after acknowledgements stopped", () => {
    const { capture, pads, sent, accept, types, advance } = setup();
    pads.push(livePad(0));
    capture.pollGamepads();
    accept(0);
    sent.length = 0;
    advance(6_000);
    capture.onVisibilityChange();
    expect(types()).toEqual([InputMsgType.GAMEPAD_DISCONNECT, InputMsgType.GAMEPAD_ATTACH]);
  });

  it("keeps other leases alive while one controller is rejected", () => {
    const { capture, pads, sent, reply, accept, types, advance } = setup();
    pads.push(livePad(0, "Pro Controller (STANDARD GAMEPAD)"), livePad(1));
    capture.pollGamepads();
    reply(0, ControllerAttachmentResult.REJECTED_POLICY, ControllerTargetProfile.NONE, 0, 1);
    accept(1);
    sent.length = 0;
    advance(1_000);
    capture.maintainAllGamepadLeases();
    expect(types()).toEqual([InputMsgType.GAMEPAD_KEEPALIVE]);
    expect(sent[0].getUint8(1)).toBe(1);
  });

  it("retries a transient rejection but not a policy rejection", () => {
    const attempts = (result: number) => {
      const { capture, pads, sent, reply, types, advance } = setup();
      pads.push(livePad(0));
      capture.pollGamepads();
      for (let i = 0; i < 200; i++) {
        const last = sent[sent.length - 1];
        if (last?.getUint8(0) === InputMsgType.GAMEPAD_ATTACH &&
            capture.gamepadSlots.get(0).phase === "attaching") {
          reply(0, result, ControllerTargetProfile.NONE, 0, last.getUint32(9, true));
        }
        advance(1_000);
        capture.maintainAllGamepadLeases();
      }
      return types().filter((type) => type === InputMsgType.GAMEPAD_ATTACH).length;
    };
    expect(attempts(ControllerAttachmentResult.REJECTED_PROVIDER_UNAVAILABLE)).toBe(6);
    expect(attempts(ControllerAttachmentResult.REJECTED_POLICY)).toBe(1);
  });

  it("clamps out-of-range axes without a sequence gap and sends full deflection", () => {
    const { capture, pads, sent, errors, accept, advance } = setup();
    pads.push(livePad(0));
    capture.pollGamepads();
    accept(0);
    capture.pollGamepads();
    advance(16);
    const lease = capture.gamepadSlots.get(0);
    sent.length = 0;
    const before = lease.nextSequence;
    pads[0].axes = [-1.0000305, 0.985, 0, 0];
    capture.pollGamepads();
    expect(errors).toHaveLength(0);
    expect(sent).toHaveLength(2);
    expect(sent[0].getFloat32(3, true)).toBe(-1);
    expect(lease.nextSequence).toBe(before + 2);

    pads[0].axes = [-1, 1, 0, 0];
    capture.pollGamepads();
    expect(sent).toHaveLength(2); // at most every 16 ms on the ordered channel
    advance(16);
    capture.pollGamepads();
    expect(sent).toHaveLength(3);
    expect(sent[2].getFloat32(3, true)).toBe(1);
  });

  it("tells the player once about a controller it cannot map", () => {
    const { capture, pads, errors } = setup();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    pads.push({ ...livePad(0), mapping: "" });
    capture.pollGamepads();
    capture.pollGamepads();
    expect(errors).toHaveLength(1);
  });

  it("releases only mouse buttons and keys that were pressed in the stream", () => {
    const { capture, sent, types } = setup();
    const event = (extra: object) => ({ preventDefault: () => undefined, ...extra });
    capture.requestPointerLock = () => undefined;
    capture.opts.target.focus = () => undefined;
    capture.onMouseUp(event({ button: 0 }));
    capture.onKeyUp(event({ code: "Escape", key: "Escape" }));
    expect(sent).toHaveLength(0);

    capture.onMouseDown(event({ button: 2 }));
    capture.onBlur();
    capture.onMouseUp(event({ button: 2 }));
    expect(types()).toEqual([InputMsgType.MOUSE_BUTTON_DOWN, InputMsgType.MOUSE_BUTTON_UP]);
  });

  it("leaves the page its own keys, pressed and released", () => {
    const { capture, sent } = setup();
    const kept: string[] = [];
    const event = (code: string) => ({ code, key: code, preventDefault: () => kept.push(code) });
    capture.opts.keepKey = (e: { code: string }) => e.code === "Escape";
    capture.onKeyDown(event("Escape"));
    capture.onKeyUp(event("Escape"));
    expect([sent.length, kept]).toEqual([0, []]);
    capture.onKeyDown(event("KeyW"));
    capture.onKeyUp(event("KeyW"));
    expect([sent.length, kept]).toEqual([2, ["KeyW", "KeyW"]]);
  });
});

describe("gamepad physical-family classification", () => {
  it.each([
    "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 05c4)",
    "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)",
    "054C-09CC-Wireless Controller",
    "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ba0)",
    "DS4 Wireless Controller",
  ])("classifies known standard-mapped DualShock 4 IDs: %s", (id) => {
    expect(getGamepadPhysicalFamily(gamepadMetadata(id)))
      .toBe(GamepadPhysicalFamily.DUALSHOCK4);
  });

  it.each([
    "DualSense Wireless Controller (Vendor: 054c Product: 0ce6)",
    "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)",
    "054c:0df2-DualSense Edge Wireless Controller",
  ])("classifies known standard-mapped DualSense IDs: %s", (id) => {
    expect(getGamepadPhysicalFamily(gamepadMetadata(id)))
      .toBe(GamepadPhysicalFamily.DUALSENSE);
  });

  it("accepts standard-mapped unfamiliar controllers as generic", () => {
    const generic = gamepadMetadata("Controller supplied by an unfamiliar browser");
    expect(getGamepadCapabilities(generic)).toBe(
      GamepadCapability.STANDARD_MAPPING |
      GamepadCapability.FOUR_AXES |
      GamepadCapability.SEVENTEEN_BUTTONS |
      GamepadCapability.ANALOG_TRIGGERS |
      GamepadCapability.GUIDE_BUTTON,
    );
    expect(getGamepadSourceClass(generic)).toBe(GamepadSourceClass.GENERIC);
    expect(getGamepadPhysicalFamily(generic)).toBe(GamepadPhysicalFamily.GENERIC);
  });

  it("classifies known Xbox-family IDs", () => {
    expect(getGamepadPhysicalFamily(gamepadMetadata("Xbox Wireless Controller (STANDARD GAMEPAD)")))
      .toBe(GamepadPhysicalFamily.XBOX);
    expect(getGamepadPhysicalFamily(gamepadMetadata("Controller (Vendor: 045e Product: 02fd)")))
      .toBe(GamepadPhysicalFamily.XBOX);
    expect(getGamepadPhysicalFamily(gamepadMetadata("Controller (X-Box 360 For Windows)")))
      .toBe(GamepadPhysicalFamily.XBOX);
    expect(getGamepadPhysicalFamily(gamepadMetadata("Xbox 360 Controller (STANDARD GAMEPAD)")))
      .toBe(GamepadPhysicalFamily.XBOX);
  });

  it("rejects nonstandard and incomplete controllers without turning them into Xbox", () => {
    expect(getGamepadPhysicalFamily(gamepadMetadata("Generic USB Gamepad")))
      .toBe(GamepadPhysicalFamily.GENERIC);
    expect(getGamepadPhysicalFamily(gamepadMetadata(
      "Wireless Controller (Vendor: 054c Product: 0ce6)",
      "",
    ))).toBe(GamepadPhysicalFamily.UNKNOWN);
    expect(getGamepadPhysicalFamily(gamepadMetadata(
      "Xbox Wireless Controller",
      "standard",
      15,
    ))).toBe(GamepadPhysicalFamily.UNKNOWN);
  });

  it("accepts a standard controller that has no guide button", () => {
    const pad = gamepadMetadata("Xbox Wireless Controller", "standard", 16);
    expect(getGamepadCapabilities(pad)).toBe(StandardGamepadCapabilities);
    expect(getGamepadSourceClass(pad)).toBe(GamepadSourceClass.XBOX);
  });
});

describe("keyboard mapping", () => {
  it("maps physical letter and digit codes to Windows virtual keys", () => {
    expect(toVirtualKey("KeyW", "w")).toBe(0x57);
    expect(toVirtualKey("Digit7", "7")).toBe(0x37);
  });

  it("maps modifier sides independently", () => {
    expect(toVirtualKey("ShiftLeft", "Shift")).toBe(0xa0);
    expect(toVirtualKey("ShiftRight", "Shift")).toBe(0xa1);
    expect(toVirtualKey("ControlLeft", "Control")).toBe(0xa2);
    expect(toVirtualKey("ControlRight", "Control")).toBe(0xa3);
  });

  it("maps function and navigation keys", () => {
    expect(toVirtualKey("F1", "F1")).toBe(0x70);
    expect(toVirtualKey("F12", "F12")).toBe(0x7b);
    expect(toVirtualKey("ArrowLeft", "ArrowLeft")).toBe(0x25);
  });

  it("preserves physical scan-code distinctions required by games", () => {
    expect(toKeyboardWireInfo("Enter", "Enter")).toMatchObject({
      virtualKey: 0x0d,
      scanCode: 0x1c,
      extended: false,
    });
    expect(toKeyboardWireInfo("NumpadEnter", "Enter")).toMatchObject({
      virtualKey: 0x0d,
      scanCode: 0x1c,
      extended: true,
    });
    expect(toKeyboardWireInfo("ArrowLeft", "ArrowLeft")).toMatchObject({
      virtualKey: 0x25,
      scanCode: 0x4b,
      extended: true,
    });
  });

  it("does not send Pause as NumLock or punctuation as system keys", () => {
    expect(toKeyboardWireInfo("Pause", "Pause")).toMatchObject({ virtualKey: 0x13, scanCode: 0 });
    expect(toKeyboardWireInfo("IntlRo", "_").scanCode).toBe(0x73);
    expect(toKeyboardWireInfo("IntlYen", "\\").scanCode).toBe(0x7d);
    expect(toVirtualKey("UnknownKey", "_")).toBe(0);
    expect(toVirtualKey("UnknownKey", "a")).toBe(0x41);
  });

  it("returns zero for an unrecognised non-character key", () => {
    expect(toVirtualKey("UnknownKey", "Unidentified")).toBe(0);
  });
});
