/** Read an image file and return a square, downscaled data URL (keeps storage small). */
export function fileToAvatar(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image"));
    reader.onload = () => {
      const src = String(reader.result ?? "");
      const img = new Image();
      img.onerror = () => resolve(src);
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (!ctx) return resolve(src);
          const side = Math.min(img.width, img.height);
          ctx.drawImage(
            img,
            (img.width - side) / 2,
            (img.height - side) / 2,
            side,
            side,
            0,
            0,
            size,
            size,
          );
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        } catch {
          resolve(src);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
/** Downsize and strip metadata before sending a listing photo. */
export function listingPhotoJpeg(
  source: HTMLImageElement | HTMLVideoElement,
  cameraZoom?: number,
  cameraAspect = 4 / 3,
): string {
  const width = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const height = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (!width || !height) throw new Error("Couldn’t read that photo.");
  const frameWidth =
    cameraZoom === undefined ? width : Math.min(width, height * cameraAspect) / cameraZoom;
  const frameHeight = cameraZoom === undefined ? height : frameWidth / cameraAspect;
  const scale = Math.min(1, 1440 / Math.max(frameWidth, frameHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(frameWidth * scale));
  canvas.height = Math.max(1, Math.round(frameHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Couldn’t read that photo.");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(
    source,
    (width - frameWidth) / 2,
    (height - frameHeight) / 2,
    frameWidth,
    frameHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return canvas.toDataURL("image/jpeg", 0.86);
}

export async function listingPhotoFromFile(file: File) {
  if (file.size > 25_000_000) throw new Error("Choose a photo smaller than 25 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error("Choose a photo your browser can read, such as JPEG or PNG.");
    });
    return listingPhotoJpeg(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}
