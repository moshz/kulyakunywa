import React from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { QRCodeSVG } from "qrcode.react";

/** Escape text for safe interpolation into print HTML. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Renders a QR (SVG) synchronously, then rasterizes to PNG data URL for print windows.
 * `QRCodeSVG` does not fire `onLoad` for path-only SVGs — do not rely on that callback.
 */
export async function rasterizeQrValueToPngDataUrl(
  value: string,
  pixelSize: number
): Promise<string> {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:fixed;left:-10000px;top:0;overflow:hidden;width:0;height:0;";
  document.body.appendChild(host);
  const root: Root = createRoot(host);
  try {
    flushSync(() => {
      root.render(
        React.createElement(QRCodeSVG, {
          value,
          size: pixelSize,
          level: "M" as const,
          marginSize: 2,
        })
      );
    });

    const svg = host.querySelector("svg");
    if (!svg) {
      throw new Error("QR render produced no SVG");
    }

    const svgString = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);

    return await new Promise<string>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = pixelSize;
          canvas.height = pixelSize;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            URL.revokeObjectURL(blobUrl);
            reject(new Error("Canvas not available"));
            return;
          }
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, pixelSize, pixelSize);
          ctx.drawImage(img, 0, 0, pixelSize, pixelSize);
          URL.revokeObjectURL(blobUrl);
          resolve(canvas.toDataURL("image/png"));
        } catch (e) {
          URL.revokeObjectURL(blobUrl);
          reject(e instanceof Error ? e : new Error(String(e)));
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(blobUrl);
        reject(new Error("Failed to rasterize QR SVG"));
      };
      img.src = blobUrl;
    });
  } finally {
    root.unmount();
    host.remove();
  }
}

export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    out.push(items.slice(i, i + chunkSize));
  }
  return out;
}
