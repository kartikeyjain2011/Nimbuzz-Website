/**
 * Differences between browsers in how a connection is agreed on. Found with Firefox 162 on 2 January 2027: every one of its
 * sessions stayed without a picture, for two reasons that Chrome doesn't mind.
 */

export type Codec = { mimeType: string; sdpFmtpLine?: string };

/** The kind of H.264 a `profile-level-id` stands for. Its last two digits are only the size (RFC 6184). */
function kindOf(id: string) {
  const profile = id.slice(0, 2).toLowerCase();
  const limits = parseInt(id.slice(2, 4), 16);
  if (profile === "42") return limits & 0x40 ? "simple" : "baseline";
  if (profile === "4d") return limits & 0x80 ? "simple" : "main";
  if (profile === "64") return limits === 0x0c ? "high, simple" : "high";
  return profile;
}

/** What stands in for a kind the browser doesn't list. The nearest first. */
const nearest = ["main", "high", "high, simple", "simple", "baseline"];
/** Every browser has to have this one (RFC 7742). */
const everywhere = "42e01f";
const ID = /profile-level-id=([0-9a-f]{6})/i;

function standIn(id: string, listed: readonly Codec[]) {
  const ids = listed.filter((c) => /h264/i.test(c.mimeType) && /packetization-mode=1/.test(c.sdpFmtpLine ?? "")).flatMap((c) => ID.exec(c.sdpFmtpLine ?? "")?.[1] ?? []);
  if (!ids.length) return everywhere;
  if (ids.some((x) => kindOf(x) === kindOf(id))) return id;
  return nearest.map((kind) => ids.find((x) => kindOf(x) === kind)).find(Boolean) ?? ids[0];
}

/**
 * The PC has one picture format, H.264 "Main". Firefox decodes it but doesn't list it, so it refuses the picture, and because
 * sound and input travel with the picture, all of the connection. It hears the name of a format it lists instead; the PC gets
 * its own name back in the answer and goes on as it is.
 */
export function inWordsOf(offer: string, listed: readonly Codec[]): { offer: string; answer: (sdp: string) => string } {
  const own = new Map<string, string>();
  const said = offer.replace(/^(a=fmtp:(\d+) .*?profile-level-id=)([0-9a-f]{6})/gim, (line, head: string, pt: string, id: string) => {
    const other = standIn(id, listed);
    if (other === id) return line;
    own.set(pt, id);
    return head + other;
  });
  return {
    offer: said,
    answer: (sdp) => sdp.replace(/^(a=fmtp:(\d+) .*?profile-level-id=)([0-9a-f]{6})/gim, (line, head: string, pt: string) => (own.has(pt) ? head + own.get(pt) : line)),
  };
}

/**
 * Through the media relay a PC is only reached at its own address inside. For any other one, like the address the PC has on
 * the internet, the relay says no, and Firefox gives up the whole relay over a single no. So those are never tried.
 */
export const reachedByRelay = (candidate: string) => !candidate || / typ host(\s|$)/.test(candidate);
