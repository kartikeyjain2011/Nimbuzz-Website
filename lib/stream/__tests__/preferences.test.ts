import { describe, expect, it } from "vitest";
import { defaults, readPreferences } from "../preferences";
import { withStereo } from "../player";
import { pictureRect } from "../input";

describe("readPreferences", () => {
  it("keeps valid choices", () => expect(readPreferences('{"size":"3440x1440","fps":144,"bitrateKbps":25000,"region":"dubai"}')).toEqual({ size: "3440x1440", fps: 144, bitrateKbps: 25_000, region: "dubai" }));
  it("falls back per field, whatever was stored", () => {
    expect(readPreferences('{"size":"screen","fps":"fast","bitrateKbps":-1}')).toEqual({ ...defaults, size: "screen" });
    for (const broken of [null, "", "null", "[]", "{", "7"]) expect(readPreferences(broken)).toEqual(defaults);
  });
});

describe("withStereo", () => {
  it("adds stereo to an existing or missing fmtp line, once", () => {
    const rtpmap = "a=rtpmap:96 opus/48000/2\r\n";
    expect(withStereo(`${rtpmap}a=fmtp:96 useinbandfec=1\r\n`)).toBe(`${rtpmap}a=fmtp:96 useinbandfec=1;stereo=1\r\n`);
    expect(withStereo(rtpmap)).toBe(`${rtpmap.trimEnd()}\r\na=fmtp:96 stereo=1\r\n`);
    const done = `${rtpmap}a=fmtp:96 stereo=1\r\n`;
    expect(withStereo(done)).toBe(done);
    expect(withStereo("v=0\r\n")).toBe("v=0\r\n");
  });
});

describe("pictureRect", () => {
  const video = (videoWidth: number, videoHeight: number) => ({ videoWidth, videoHeight, getBoundingClientRect: () => ({ left: 10, top: 20, width: 1600, height: 900 }) }) as unknown as HTMLElement;
  it("leaves out the bars around a picture with another shape", () => {
    expect(pictureRect(video(1920, 1080))).toEqual({ left: 10, top: 20, width: 1600, height: 900 });
    expect(pictureRect(video(1200, 900))).toEqual({ left: 210, top: 20, width: 1200, height: 900 });
    expect(pictureRect(video(3200, 900))).toEqual({ left: 10, top: 245, width: 1600, height: 450 });
  });
});
