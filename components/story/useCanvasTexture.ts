"use client";

// A texture drawn in code on a hidden <canvas>: signboards, the services frame, monitor screens. `draw` paints
// the whole picture. It runs once straight away, and again once the web fonts it uses have arrived (until then
// the browser draws with a stand-in font). `fonts` lists each font with the text written in it, so the browser
// fetches the parts of the font those letters need (Telugu letters live in their own part).
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";

// Writes `text` at (x, y) in the current alignment, making the font smaller until it fits within maxWidth.
// `font` turns a pixel size into a CSS font, e.g. (px) => `600 ${px}px Manrope`.
export function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  font: (px: number) => string,
) {
  let px = size;
  ctx.font = font(px);
  while (ctx.measureText(text).width > maxWidth && px > 12) {
    px -= 2;
    ctx.font = font(px);
  }
  ctx.fillText(text, x, y);
}

export function useCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  fonts: [font: string, text: string][] = [],
) {
  // Made once per component: `draw` and `fonts` are fixed for each use, so they're left out of the dependencies
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext("2d")!);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (fonts.length === 0) return;
    let live = true;
    Promise.all(fonts.map(([font, text]) => document.fonts.load(font, text)))
      .catch(() => undefined) // offline or blocked: keep the stand-in fonts
      .then(() => {
        if (!live) return;
        draw((texture.image as HTMLCanvasElement).getContext("2d")!);
        texture.needsUpdate = true; // send the new picture to the graphics card
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texture]);

  return texture;
}
