import { encodeMonoMp3 } from "../lib/mp3-encoder";
import type {
  Mp3EncoderRequest,
  Mp3EncoderResponse,
} from "../types/mp3-encoder";

self.onmessage = (event: MessageEvent<Mp3EncoderRequest>) => {
  void encode(event.data);
};

async function encode(request: Mp3EncoderRequest): Promise<void> {
  try {
    const samples = new Float32Array(request.samples);
    const mp3 = await encodeMonoMp3(samples, (progress) => {
      self.postMessage({ type: "PROGRESS", progress } satisfies Mp3EncoderResponse);
    });
    const buffer = new ArrayBuffer(mp3.byteLength);
    new Uint8Array(buffer).set(mp3);
    self.postMessage(
      { type: "COMPLETE", buffer } satisfies Mp3EncoderResponse,
      { transfer: [buffer] },
    );
  } catch (error) {
    self.postMessage({
      type: "ERROR",
      message:
        error instanceof Error
          ? error.message
          : "MP3 encoding failed. Try combining shorter audio parts.",
    } satisfies Mp3EncoderResponse);
  }
}
