import { describe, expect, it } from "vitest";
import { inWordsOf, reachedByRelay, type Codec } from "../compat";

const h264 = (...ids: string[]): Codec[] => ids.map((id) => ({ mimeType: "video/H264", sdpFmtpLine: `level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=${id}` }));
const chrome = h264("42001f", "42e01f", "4d001f", "f4001f", "64001f");
const firefox = h264("42e01f", "42001f");
const safari = h264("640c1f", "42e01f");
const offer = ["v=0", "a=group:BUNDLE video0 audio1", "m=video 9 UDP/TLS/RTP/SAVPF 96 97", "a=rtpmap:96 H264/90000", "a=fmtp:96 packetization-mode=1;profile-level-id=4d4033", "a=rtpmap:97 rtx/90000", "a=fmtp:97 apt=96", "m=audio 0 UDP/TLS/RTP/SAVPF 111", "a=fmtp:111 sprop-stereo=1", ""].join("\r\n");

describe("a browser that doesn't list the PC's picture format", () => {
  it("changes nothing for one that does", () => {
    const said = inWordsOf(offer, chrome);
    expect(said.offer).toBe(offer);
    expect(said.answer("a=fmtp:96 profile-level-id=4d001f\r\n")).toBe("a=fmtp:96 profile-level-id=4d001f\r\n");
  });

  it("tells Firefox a format it lists, and the PC its own again", () => {
    const said = inWordsOf(offer, firefox);
    expect(said.offer).toBe(offer.replace("4d4033", "42e01f"));
    expect(said.answer("a=fmtp:96 profile-level-id=42e01f;level-asymmetry-allowed=1;packetization-mode=1\r\na=fmtp:111 stereo=1\r\n")).toBe("a=fmtp:96 profile-level-id=4d4033;level-asymmetry-allowed=1;packetization-mode=1\r\na=fmtp:111 stereo=1\r\n");
  });

  it("takes the nearest one there is", () => {
    expect(inWordsOf(offer, safari).offer).toContain("profile-level-id=640c1f");
    expect(inWordsOf(offer.replace("4d4033", "640033"), h264("4d001f", "42e01f")).offer).toContain("profile-level-id=4d001f");
  });

  it("uses the one every browser must have when the browser doesn't say", () => {
    expect(inWordsOf(offer, []).offer).toContain("profile-level-id=42e01f");
    expect(inWordsOf(offer, [{ mimeType: "video/VP8" }, { mimeType: "video/H264", sdpFmtpLine: "profile-level-id=42e01f" }]).offer).toContain("profile-level-id=42e01f");
  });

  it("leaves everything else in the offer as it is", () => {
    const lines = offer.split("\r\n");
    inWordsOf(offer, firefox).offer.split("\r\n").forEach((line, i) => expect(line === lines[i] || line.startsWith("a=fmtp:96 ")).toBe(true));
  });
});

describe("addresses of the PC that the relay refuses", () => {
  it("only tries the PC's own one", () => {
    expect(reachedByRelay("candidate:1 1 UDP 2015363327 10.244.1.2 48020 typ host")).toBe(true);
    expect(reachedByRelay("candidate:7 1 UDP 1679819007 203.0.113.9 46758 typ srflx raddr 10.0.2.2 rport 48020")).toBe(false);
    expect(reachedByRelay("candidate:9 1 UDP 1 203.0.113.9 46758 typ relay raddr 10.0.2.2 rport 48020")).toBe(false);
  });

  it("passes the end of the list on", () => expect(reachedByRelay("")).toBe(true));
});
