import type { StoreLink } from "./api";

type Api = <T>(path: string, init?: { method?: string; body?: unknown }) => Promise<T>;
const BACK = "nimbuz-steam-back";
/** Set while Steam's page is open in its own small window, so the page it comes back to knows that it is that window. */
const SMALL = "nimbuz-steam-window";
const SMALL_MS = 15 * 60_000;
const NEWS = "nimbuz-steam";

async function steamPage(api: Api) {
  const { url } = await api<{ url: string }>("/stores/steam/link", { method: "POST" });
  if (new URL(url).origin !== "https://steamcommunity.com") throw new Error("That isn't Steam's page.");
  return url;
}

/** Off to Steam's own sign-in page. We never see the password; Steam sends the player back to /dashboard/settings/steam (without a plan: on to /account/steam). */
export async function goToSteam(api: Api) {
  const url = await steamPage(api);
  localStorage.removeItem(SMALL); // this time it is the whole page
  sessionStorage.setItem(BACK, location.pathname + location.search);
  location.assign(url);
}

/**
 * The same in a small window, so the player stays where they are; `onLinked` is called once Steam has said who they are.
 * Has to be called straight from a click, or the browser blocks the window; then the whole page goes to Steam instead.
 * Resolves as soon as Steam's page is open, with a way to stop listening.
 */
export async function openSteam(api: Api, onLinked: () => void): Promise<() => void> {
  const [width, height] = [520, Math.min(780, screen.availHeight - 80)];
  const small = window.open("about:blank", "_blank", `popup,width=${width},height=${height},left=${Math.round(screenX + (outerWidth - width) / 2)},top=${Math.round(screenY + (outerHeight - height) / 2)}`);
  if (!small) {
    await goToSteam(api);
    return () => {};
  }
  try {
    const url = await steamPage(api);
    localStorage.setItem(SMALL, String(Date.now()));
    small.location.href = url;
  } catch (e) {
    small.close();
    throw e;
  }
  const news = new BroadcastChannel(NEWS);
  news.onmessage = () => {
    news.close();
    onLinked();
  };
  return () => news.close();
}

/** Is this the small window? Then it tells the page that opened it, and closes. */
export function smallWindowDone() {
  const at = Number(localStorage.getItem(SMALL));
  if (!at || Date.now() - at > SMALL_MS) return false;
  const news = new BroadcastChannel(NEWS);
  news.postMessage("linked");
  news.close();
  localStorage.removeItem(SMALL);
  setTimeout(() => window.close(), 50);
  return true;
}

/** Where they came from; only ever a page of this site. Not known: `settings`. */
export function comeBack(settings: string) {
  const to = sessionStorage.getItem(BACK) ?? "";
  sessionStorage.removeItem(BACK);
  return /^\/(?!\/)[^\\]*$/.test(to) ? to : settings;
}

export const finishSteam = (api: Api, search: string) =>
  api<StoreLink[]>("/stores/steam/finish", { method: "POST", body: { answer: Object.fromEntries([...new URLSearchParams(search)].filter(([k]) => k.startsWith("openid."))) } });
