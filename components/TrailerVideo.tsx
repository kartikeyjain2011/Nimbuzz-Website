"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, type VideoHTMLAttributes } from "react";

type Props = Omit<VideoHTMLAttributes<HTMLVideoElement>, "src"> & { src?: string };

/** <video> that also plays Steam's HLS (.m3u8) trailers in browsers without native HLS (Chrome, Firefox, Edge). */
export const TrailerVideo = forwardRef<HTMLVideoElement, Props>(function TrailerVideo({ src, ...props }, ref) {
  const video = useRef<HTMLVideoElement>(null);
  useImperativeHandle(ref, () => video.current!);

  useEffect(() => {
    const el = video.current;
    if (!el || !src) return;
    const isHls = src.includes(".m3u8");
    if (!isHls || el.canPlayType("application/vnd.apple.mpegurl")) {
      el.src = src;
      return;
    }

    let destroyed = false;
    let hls: { destroy: () => void } | undefined;
    void import("hls.js").then(({ default: Hls }) => {
      if (destroyed || !Hls.isSupported()) return;
      const h = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 10 });
      h.loadSource(src);
      h.attachMedia(el);
      hls = h;
    });
    return () => {
      destroyed = true;
      hls?.destroy();
      el.removeAttribute("src");
    };
  }, [src]);

  return <video ref={video} {...props} />;
});
