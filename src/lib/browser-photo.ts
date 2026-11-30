import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";
import wasmLoader from "../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url";
import wasmBinary from "../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url";

env.wasm.numThreads = 1;
env.wasm.wasmPaths = {
  mjs: new URL(wasmLoader, location.href).href,
  wasm: new URL(wasmBinary, location.href).href,
};

let session: Promise<InferenceSession> | undefined;

function canvas(width: number, height: number) {
  const image = document.createElement("canvas");
  image.width = width;
  image.height = height;
  const context = image.getContext("2d");
  if (!context) throw new Error("The photo canvas is unavailable.");
  return { image, context };
}

export async function cutoutPhoto(source: string) {
  session ??= InferenceSession.create("/studio-cutout.onnx", {
    executionProviders: ["wasm"],
  }).catch((error: unknown) => {
    session = undefined;
    throw error;
  });
  const photo = new Image();
  photo.src = source;
  const [model] = await Promise.all([session, photo.decode()]);
  const size = 320;
  const pixels = size * size;
  const maskCanvas = canvas(size, size);
  maskCanvas.context.drawImage(photo, 0, 0, size, size);
  const rgba = maskCanvas.context.getImageData(0, 0, size, size);
  const input = new Float32Array(pixels * 3);
  const mean = [0.485, 0.456, 0.406] as const;
  const deviation = [0.229, 0.224, 0.225] as const;
  let peak = 1;
  for (let i = 0; i < rgba.data.length; i += 4) {
    peak = Math.max(peak, rgba.data[i]!, rgba.data[i + 1]!, rgba.data[i + 2]!);
  }
  for (const channel of [0, 1, 2] as const) {
    for (let i = 0; i < pixels; i++) {
      input[channel * pixels + i] =
        (rgba.data[4 * i + channel]! / peak - mean[channel]) / deviation[channel];
    }
  }
  const output = await model.run({
    [model.inputNames[0]!]: new Tensor("float32", input, [1, 3, size, size]),
  });
  const mask = output[model.outputNames[0]!]?.data;
  if (!(mask instanceof Float32Array)) throw new Error("No product mask returned.");
  let low = Infinity;
  let high = -Infinity;
  for (const value of mask) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  if (high - low < 0.00001) throw new Error("No clear product was detected.");
  for (let i = 0; i < pixels; i++) rgba.data[4 * i + 3] = (255 * (mask[i]! - low)) / (high - low);
  maskCanvas.context.putImageData(rgba, 0, 0);
  const scale = Math.min(1, 1440 / Math.max(photo.naturalWidth, photo.naturalHeight));
  const result = canvas(
    Math.max(1, Math.round(photo.naturalWidth * scale)),
    Math.max(1, Math.round(photo.naturalHeight * scale)),
  );
  result.context.drawImage(photo, 0, 0, result.image.width, result.image.height);
  result.context.globalCompositeOperation = "destination-in";
  result.context.drawImage(maskCanvas.image, 0, 0, result.image.width, result.image.height);
  return result.image;
}

export function frameStudioPhoto(cutout: HTMLCanvasElement, backdrop: string, brighten = false) {
  const { image, context } = canvas(1200, 900);
  const sweep = context.createRadialGradient(600, 330, 60, 600, 420, 780);
  sweep.addColorStop(0, "#ffffff");
  sweep.addColorStop(0.55, backdrop);
  sweep.addColorStop(1, "#ddd8ce");
  context.fillStyle = sweep;
  context.fillRect(0, 0, image.width, image.height);
  const floor = context.createLinearGradient(0, 610, 0, 900);
  floor.addColorStop(0, "#ffffff00");
  floor.addColorStop(1, "#cfc8bb55");
  context.fillStyle = floor;
  context.fillRect(0, 580, image.width, 320);
  const ratio = Math.min(1070 / cutout.width, 770 / cutout.height);
  const width = cutout.width * ratio;
  const height = cutout.height * ratio;
  context.shadowColor = "#1d181242";
  context.shadowBlur = 26;
  context.shadowOffsetY = 12;
  if (brighten) context.filter = "brightness(1.08) contrast(1.03)";
  context.drawImage(cutout, (image.width - width) / 2, (image.height - height) / 2, width, height);
  return image.toDataURL("image/jpeg", 0.9);
}
