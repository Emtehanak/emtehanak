// ============================================================================
// تحضير صورة الحساب من المعرض — gallery photo → small JPEG, in the
// browser, whatever the original format or size.
//
// WHY THIS EXISTS: the old inline flow decoded the picked file with
// a plain <img> element and rejected anything whose MIME type did
// not start with "image/". Real gallery picks break that in several
// ways, and every break surfaced as the same «الصورة دي متنفعش»
// message:
//   • large phone photos (24–108 MP) can fail or stall a plain
//     <img> decode on low-memory phones — createImageBitmap decodes
//     off the main path and applies the EXIF orientation itself;
//   • HEIC/HEIF photos (iPhone galleries, some Android galleries)
//     cannot be decoded by Chrome at all — they are converted with
//     the lazily-loaded heic2any decoder (libheif) only when a file
//     actually needs it, so normal picks never pay its weight;
//   • some pickers hand back an empty or generic MIME type even for
//     a real photo — the format is therefore sniffed from the
//     file's own magic bytes, never trusted from the type alone;
//   • WebP/PNG picks are re-encoded to the small JPEG the upload
//     contract expects, and an oversized result is re-encoded
//     smaller/coarser until it fits the server's cap.
// The result is a base64 JPEG, at most 512px on the long edge.
// ============================================================================

import { bytesToBase64 } from "@hatch/space-sdk/client";

const MAX_EDGE = 512;
const FALLBACK_EDGE = 384;
/** The upload action accepts ≤1,000,000 base64 chars (~750 KB). */
const MAX_B64_LEN = 900_000;

const HEIC_BRANDS = ["heic", "heix", "hevc", "hevx", "mif1", "mif2", "msf1", "heim", "heis"];

/** True when the file's own header says HEIC/HEIF (or its type/name
 *  does) — the formats Chrome cannot decode natively. */
async function looksHeic(file: File): Promise<boolean> {
  const type = (file.type || "").toLowerCase();
  if (type.includes("heic") || type.includes("heif")) return true;
  const name = (file.name || "").toLowerCase();
  if (name.endsWith(".heic") || name.endsWith(".heif")) return true;
  try {
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (head.length < 12) return false;
    const box = String.fromCharCode(head[4]!, head[5]!, head[6]!, head[7]!);
    if (box !== "ftyp") return false;
    const brand = String.fromCharCode(head[8]!, head[9]!, head[10]!, head[11]!).toLowerCase();
    return HEIC_BRANDS.includes(brand);
  } catch {
    return false;
  }
}

/** Decodes a blob to a drawable image, preferring createImageBitmap
 *  (async decode, EXIF orientation applied) and falling back to an
 *  <img> element for browsers/paths where the bitmap route fails. */
async function decodeImage(blob: Blob): Promise<{ draw: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
      return { draw: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall through to the <img> route */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode_failed"));
      el.src = url;
    });
    return { draw: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("encode_failed"));
    }, "image/jpeg", quality);
  });
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  return bytesToBase64(buf);
}

/**
 * Converts a gallery pick into the base64 JPEG the avatar upload
 * expects. Throws when the file genuinely cannot be read as an
 * image on this device (the caller shows the error message then).
 */
export async function fileToAvatarJpegBase64(file: File): Promise<string> {
  let source: Blob = file;
  let decoded: Awaited<ReturnType<typeof decodeImage>> | null = null;
  try {
    decoded = await decodeImage(source);
  } catch {
    decoded = null;
  }
  if (!decoded && (await looksHeic(file))) {
    // HEIC/HEIF: convert with the lazily-loaded decoder, then decode
    // the converted JPEG like any other photo.
    const { default: heic2any } = await import("heic2any");
    const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.9 });
    source = Array.isArray(converted) ? converted[0]! : converted;
    decoded = await decodeImage(source);
  }
  if (!decoded) throw new Error("decode_failed");
  try {
    if (decoded.width === 0 || decoded.height === 0) throw new Error("decode_failed");
    // Two encode passes at most: full 512px/q0.85 first; if that is
    // somehow still over the upload cap, 384px/q0.72.
    for (const [edge, quality] of [[MAX_EDGE, 0.85], [FALLBACK_EDGE, 0.72]] as const) {
      const scale = Math.min(1, edge / Math.max(decoded.width, decoded.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(decoded.width * scale));
      canvas.height = Math.max(1, Math.round(decoded.height * scale));
      const cx = canvas.getContext("2d");
      if (!cx) throw new Error("encode_failed");
      cx.drawImage(decoded.draw, 0, 0, canvas.width, canvas.height);
      const jpeg = await canvasToJpegBlob(canvas, quality);
      const b64 = await blobToBase64(jpeg);
      if (b64.length <= MAX_B64_LEN) return b64;
    }
    throw new Error("too_large");
  } finally {
    decoded.close();
  }
}
