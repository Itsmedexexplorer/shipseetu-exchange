function describe(source: string, signal?: AbortSignal): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    const finish = (result?: Float32Array) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      image.onload = image.onerror = null;
      if (result) resolve(result);
      else {
        image.src = "";
        reject(new Error("Image unavailable"));
      }
    };
    const cancel = () => finish();
    const timer = setTimeout(cancel, 3500);
    signal?.addEventListener("abort", cancel, { once: true });
    if (signal?.aborted) return cancel();
    image.onerror = cancel;
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 32;
        const context = canvas.getContext("2d");
        if (!context) return cancel();
        const side = Math.min(image.naturalHeight, image.naturalWidth);
        context.drawImage(
          image,
          (image.naturalWidth - side) / 2,
          (image.naturalHeight - side) / 2,
          side,
          side,
          0,
          0,
          32,
          32,
        );
        const { data } = context.getImageData(0, 0, 32, 32);
        const features = new Float32Array(4 * 64);
        for (let i = 0; i < 1024; i++) {
          const x = i % 32;
          const y = Math.floor(i / 32);
          const cell = (x >= 16 ? 1 : 0) + (y >= 16 ? 2 : 0);
          const offset = i * 4;
          if (data[offset + 3]! < 128) continue;
          const colour =
            (data[offset]! >> 6) * 16 + (data[offset + 1]! >> 6) * 4 + (data[offset + 2]! >> 6);
          const bin = cell * 64 + colour;
          features[bin] = (features[bin] ?? 0) + 1 / 256;
        }
        finish(features);
      } catch {
        cancel();
      }
    };
    image.src = source;
  });
}

export async function rankByPhoto(
  file: File,
  items: { id: string; image: string }[],
  signal?: AbortSignal,
) {
  const localUrl = URL.createObjectURL(file);
  try {
    const query = await describe(localUrl, signal);
    const candidates = items.filter(({ image }) => Boolean(image)).slice(0, 80);
    const scores = new Map<string, number>();
    let next = 0;
    await Promise.all(
      Array.from({ length: Math.min(6, candidates.length) }, async () => {
        while (!signal?.aborted && next < candidates.length) {
          const item = candidates[next++]!;
          try {
            const features = await describe(item.image, signal);
            const distance = query.reduce(
              (sum, value, index) => sum + Math.abs(value - features[index]!),
              0,
            );
            scores.set(item.id, distance);
          } catch {
            /* A missing or cross-origin image can be skipped. */
          }
        }
      }),
    );
    return scores;
  } finally {
    URL.revokeObjectURL(localUrl);
  }
}
