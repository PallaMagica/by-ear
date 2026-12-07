export async function decodeAudio(
  blob: Blob,
): Promise<{ duration: number; peaks: number[] }> {
  const context = new AudioContext();
  try {
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
      buffer.getChannelData(i),
    );
    const peaks = Array.from({ length: 1000 }, (_, i) => {
      const start = Math.floor((i * buffer.length) / 1000),
        end = Math.floor(((i + 1) * buffer.length) / 1000);
      let peak = 0;
      for (let j = start; j < end; j++)
        for (const channel of channels)
          peak = Math.max(peak, Math.abs(channel[j]));
      return peak;
    });
    return { duration: buffer.duration, peaks };
  } finally {
    await context.close();
  }
}
export function makeDemo(): Blob {
  const rate = 22050,
    seconds = 24,
    samples = new Float32Array(rate * seconds);
  const notes = [
    164.81, 246.94, 329.63, 392, 329.63, 246.94, 196, 293.66, 369.99, 440,
    369.99, 293.66,
  ];
  for (let n = 0; n < 48; n++) {
    const hz = notes[n % notes.length];
    for (
      let j = 0;
      j < rate * 1.8 && (n * rate) / 2 + j < samples.length;
      j++
    ) {
      const t = j / rate;
      samples[(n * rate) / 2 + j] +=
        0.23 *
        (1 - Math.exp(-t * 150)) *
        Math.exp(-t * 4) *
        (Math.sin(2 * Math.PI * hz * t) +
          0.35 * Math.sin(4 * Math.PI * hz * t) +
          0.12 * Math.sin(6 * Math.PI * hz * t));
    }
  }
  const buffer = new ArrayBuffer(44 + samples.length * 2),
    view = new DataView(buffer);
  const str = (offset: number, value: string) =>
    [...value].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  str(0, "RIFF");
  view.setUint32(4, buffer.byteLength - 8, true);
  str(8, "WAVE");
  str(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  str(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) =>
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true),
  );
  return new Blob([buffer], { type: "audio/wav" });
}
