export type Mp3EncoderRequest = {
  type: "ENCODE";
  samples: ArrayBuffer;
};

export type Mp3EncoderResponse =
  | { type: "PROGRESS"; progress: number }
  | { type: "COMPLETE"; buffer: ArrayBuffer }
  | { type: "ERROR"; message: string };
