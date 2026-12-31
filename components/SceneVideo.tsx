"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const fill = "absolute inset-0 size-full object-cover transition-[transform,opacity] duration-[1200ms] ease-snap group-hover:scale-105";

/** A silent video behind text. The picture is there first, at the size of the screen; the video is only loaded where it can be seen. */
export function SceneVideo({ src, still }: { src: string; still: string }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [plays, setPlays] = useState(false);
  useEffect(() => {
    if (!box.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setNear(true);
        // out of sight it costs battery for nothing
        if (e.isIntersecting) void video.current?.play().catch(() => {});
        else video.current?.pause();
      },
      { rootMargin: "200px" },
    );
    seen.observe(box.current);
    return () => seen.disconnect();
  }, []);
  return (
    <div ref={box} className="absolute inset-0">
      <Image src={still} alt="" fill sizes="(min-width: 1653px) 1577px, 100vw" className={fill} />
      {near && <video ref={video} src={src} autoPlay muted loop playsInline preload="metadata" onPlaying={() => setPlays(true)} className={`${fill} ${plays ? "opacity-100" : "opacity-0"}`} />}
    </div>
  );
}
