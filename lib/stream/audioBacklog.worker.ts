import { skipAudioBacklog, type EncodedAudio } from "./audioBacklog";

interface TransformEvent extends Event {
  readonly transformer: {
    readonly readable: ReadableStream<EncodedAudio>;
    readonly writable: WritableStream<EncodedAudio>;
  };
}

addEventListener("rtctransform", (event) => {
  const { readable, writable } = (event as TransformEvent).transformer;
  skipAudioBacklog(readable, writable).catch(() => postMessage("stopped"));
});
postMessage("ready");
