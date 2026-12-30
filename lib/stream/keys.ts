/** A key of the machine's keyboard (US layout, as Windows has it there), by the name browsers give the real one. */
export type MachineKey = { code: string; shift: boolean };

const plain: Record<string, string> = { " ": "Space", "-": "Minus", "=": "Equal", "[": "BracketLeft", "]": "BracketRight", "\\": "Backslash", ";": "Semicolon", "'": "Quote", ",": "Comma", ".": "Period", "/": "Slash", "`": "Backquote" };
const shifted: Record<string, string> = { "!": "Digit1", "@": "Digit2", "#": "Digit3", $: "Digit4", "%": "Digit5", "^": "Digit6", "&": "Digit7", "*": "Digit8", "(": "Digit9", ")": "Digit0", _: "Minus", "+": "Equal", "{": "BracketLeft", "}": "BracketRight", "|": "Backslash", ":": "Semicolon", '"': "Quote", "<": "Comma", ">": "Period", "?": "Slash", "~": "Backquote" };

/** The key that types this letter there. Null = the machine's keyboard has none for it. */
export function keyFor(letter: string): MachineKey | null {
  if (/^[a-z]$/.test(letter)) return { code: `Key${letter.toUpperCase()}`, shift: false };
  if (/^[A-Z]$/.test(letter)) return { code: `Key${letter}`, shift: true };
  if (/^[0-9]$/.test(letter)) return { code: `Digit${letter}`, shift: false };
  if (Object.hasOwn(plain, letter)) return { code: plain[letter], shift: false };
  if (Object.hasOwn(shifted, letter)) return { code: shifted[letter], shift: true };
  return null;
}
