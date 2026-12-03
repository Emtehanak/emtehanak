// تصوير السؤال — preparing a question photo for the assistant.
//
// The picked file (camera or gallery) is drawn onto a canvas,
// downscaled to at most 1600px on its long edge and re-encoded as
// JPEG — the vision input accepts JPEG/PNG only, phone photos can be
// HEIC/WebP and several megabytes, and a downscaled JPEG keeps the
// question text sharp while the upload stays small. The original
// File's object URL serves as the chat preview thumbnail.

export interface PreparedPhoto {
  dataBase64: string;
  mimeType: "image/jpeg";
  previewUrl: string;
}

export async function prepareQuestionPhoto(file: File): Promise<PreparedPhoto> {
  const previewUrl = URL.createObjectURL(file);
  const bitmap = await loadBitmap(file);
  const maxEdge = 1600;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const cx = canvas.getContext("2d");
  if (!cx) throw new Error("canvas_unavailable");
  cx.fillStyle = "#ffffff";
  cx.fillRect(0, 0, w, h);
  cx.drawImage(bitmap.source, 0, 0, w, h);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  const dataBase64 = dataUrl.replace(/^data:image\/jpeg;base64,/, "");
  if (!dataBase64 || dataBase64 === dataUrl) throw new Error("encode_failed");
  return { dataBase64, mimeType: "image/jpeg", previewUrl };
}

async function loadBitmap(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch { /* fall through to the <img> path */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image_load_failed"));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}
