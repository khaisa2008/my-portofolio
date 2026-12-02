"use client";

import { useEffect, useState } from "react";
import { getImageProps } from "next/image";

/* Aset above-the-fold yang harus siap + ter-decode sebelum tombol Enter muncul.
 * Gambar project yang besar tetap lazy-load dan tidak ikut ditahan di sini. */
type NextAsset = { kind: "next"; src: string; width: number; height: number };
type RawAsset = { kind: "raw"; src: string };
type CriticalAsset = NextAsset | RawAsset;

const CRITICAL_ASSETS: CriticalAsset[] = [
  { kind: "next", src: "/pro.avif", width: 450, height: 700 },
  { kind: "raw", src: "/element/laravel.avif" },
  { kind: "raw", src: "/element/react.avif" },
  { kind: "raw", src: "/element/js.avif" },
  { kind: "raw", src: "/element/css.avif" },
  { kind: "raw", src: "/element/html.avif" },
  { kind: "next", src: "/element/hex.avif", width: 170, height: 170 },
  { kind: "next", src: "/element/polcadot.avif", width: 100, height: 100 },
  { kind: "raw", src: "/element/code.avif" },
  { kind: "next", src: "/element/source_code.avif", width: 280, height: 190 },
];

/* Satu task per aset + satu task untuk font. */
export const PRELOAD_TOTAL = CRITICAL_ASSETS.length + 1;

/* Jangan tahan splash selamanya kalau ada aset yang gagal/lemot. */
const MAX_WAIT_MS = 8000;

function preloadImage(asset: CriticalAsset | null): Promise<void> {
  return new Promise((resolve) => {
    /* null = task font. */
    if (asset === null) {
      if (typeof document !== "undefined" && document.fonts) {
        void document.fonts.ready.then(
          () => resolve(),
          () => resolve(),
        );
      } else {
        resolve();
      }
      return;
    }

    const img = new window.Image();
    let settled = false;

    const done = async () => {
      if (settled) return;
      settled = true;

      try {
        await img.decode();
      } catch {
        /* Decode gagal bukan alasan menahan splash. */
      }

      resolve();
    };

    img.onload = () => void done();
    img.onerror = done;

    try {
      if (asset.kind === "next") {
        /* getImageProps menghasilkan URL /_next/image?... yang sama dengan
         * yang nanti dipakai <Image>, bukan sekadar file mentah di /public. */
        const { props } = getImageProps({
          src: asset.src,
          alt: "",
          width: asset.width,
          height: asset.height,
        });

        if (typeof props.srcSet === "string") img.srcset = props.srcSet;
        if (typeof props.sizes === "string") img.sizes = props.sizes;
        img.src = typeof props.src === "string" ? props.src : asset.src;
      } else {
        img.src = asset.src;
      }
    } catch {
      img.src = asset.src;
    }

    /* Kalau sudah ada di cache, onload bisa tidak pernah terpanggil. */
    if (img.complete) void done();
  });
}

export function UseAssetPreloader() {
  const [loaded, setLoaded] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let settled = 0;

    const complete = () => {
      if (cancelled || settled >= PRELOAD_TOTAL) return;

      settled += 1;
      setLoaded(settled);

      if (settled >= PRELOAD_TOTAL) setReady(true);
    };

    const tasks: Array<CriticalAsset | null> = [...CRITICAL_ASSETS, null];

    tasks.forEach((task) => {
      void preloadImage(task).then(complete, complete);
    });

    const forceReady = window.setTimeout(() => {
      if (cancelled) return;

      settled = PRELOAD_TOTAL;
      setLoaded(PRELOAD_TOTAL);
      setReady(true);
    }, MAX_WAIT_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(forceReady);
    };
  }, []);

  return {
    loaded,
    total: PRELOAD_TOTAL,
    progress: Math.round((loaded / PRELOAD_TOTAL) * 100),
    ready,
  };
}
