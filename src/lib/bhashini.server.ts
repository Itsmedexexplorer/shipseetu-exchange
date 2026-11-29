import { io, type Socket } from "socket.io-client";
import { z } from "zod";

const responseSchema = z.object({
  pipelineResponse: z.array(
    z.object({
      output: z.array(z.object({ source: z.string() })),
    }),
  ),
});

type Session = {
  owner: string;
  socket: Socket;
  text: string;
  failed: boolean;
  timer: ReturnType<typeof setTimeout>;
};
const sessions = new Map<string, Session>();

function close(id: string) {
  const session = sessions.get(id);
  if (!session) return;
  sessions.delete(id);
  clearTimeout(session.timer);
  session.socket.disconnect();
}

export function bhashiniService(language: string) {
  const key = process.env["BHASHINI_INFERENCE_KEY"]?.trim();
  if (!key) return null;
  const serviceId = process.env[`BHASHINI_ASR_${language.toUpperCase()}`]?.trim();
  return serviceId ? { key, serviceId } : null;
}

export async function startBhashini(
  owner: string,
  language: string,
  config: { key: string; serviceId: string },
) {
  if (sessions.size >= 40 || [...sessions.values()].some((session) => session.owner === owner)) {
    return null;
  }
  const id = crypto.randomUUID();
  const socket = io("wss://dhruva-api.bhashini.gov.in", {
    autoConnect: false,
    forceNew: true,
    reconnection: false,
    transports: ["websocket"],
    extraHeaders: { Authorization: config.key },
    timeout: 5000,
  });
  const session: Session = {
    owner,
    socket,
    text: "",
    failed: false,
    timer: setTimeout(() => close(id), 75_000),
  };
  sessions.set(id, session);
  socket.on("response", (data: unknown) => {
    try {
      const result = responseSchema.safeParse(typeof data === "string" ? JSON.parse(data) : data);
      if (!result.success) return;
      const text = result.data.pipelineResponse
        .flatMap(({ output }) => output.map(({ source }) => source.trim()))
        .filter(Boolean)
        .join(" ");
      if (!text || session.text.endsWith(text)) return;
      session.text = (text.startsWith(session.text) ? text : `${session.text} ${text}`)
        .trim()
        .slice(0, 2000);
    } catch {
      // A malformed provider frame must not interrupt audio capture.
    }
  });
  const ready = await new Promise<boolean>((resolve) => {
    const timeout = setTimeout(() => resolve(false), 6000);
    const finish = (valid: boolean) => {
      clearTimeout(timeout);
      resolve(valid);
    };
    socket.once("ready", () => finish(true));
    socket.once("connect_error", () => finish(false));
    socket.on("error", () => {
      session.failed = true;
      finish(false);
    });
    socket.on("disconnect", () => {
      session.failed = true;
      finish(false);
    });
    socket.once("connect", () =>
      socket.emit("start", {
        pipelineTasks: [
          {
            taskType: "asr",
            config: {
              language: { sourceLanguage: language },
              serviceId: config.serviceId,
              audioFormat: "wav",
              samplingRate: 16000,
            },
          },
        ],
        streamingConfig: { responseFrequencyInSecs: 1 },
      }),
    );
    socket.connect();
  });
  if (!ready || session.failed) {
    close(id);
    return null;
  }
  return id;
}

export async function sendBhashini(owner: string, id: string, audio: string, finish: boolean) {
  const session = sessions.get(id);
  if (!session || session.owner !== owner) return { text: "", available: false };
  if (!session.failed) {
    const bytes = Buffer.from(audio, "base64");
    for (let offset = 0; offset < bytes.length; offset += 3200) {
      session.socket.emit("data", bytes.subarray(offset, offset + 3200));
    }
    if (finish) {
      session.socket.emit("stop", true);
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(resolve, 1200);
        session.socket.once("disconnect", () => {
          clearTimeout(timeout);
          resolve();
        });
      });
    }
  }
  const result = { text: session.text, available: finish || !session.failed };
  if (finish || session.failed) close(id);
  return result;
}
