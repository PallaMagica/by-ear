import { test, expect } from "@playwright/test";
function tone() {
  const rate = 44100,
    length = rate * 8,
    bytes = Buffer.alloc(44 + length * 2);
  bytes.write("RIFF", 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write("WAVE", 8);
  bytes.write("fmt ", 12);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(length * 2, 40);
  for (let i = 0; i < length; i++)
    bytes.writeInt16LE(
      Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 12000),
      44 + i * 2,
    );
  return bytes;
}
test("la frequenza del segnale riprodotto resta a 440 Hz a 0.5×", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Crea un progetto", exact: false })
    .click();
  await page.getByRole("dialog").locator("input[type=file]").setInputFiles({
    name: "tono-440.wav",
    mimeType: "audio/wav",
    buffer: tone(),
  });
  await page
    .getByRole("button", { name: "Crea e inizia ad ascoltare" })
    .click();
  await expect(
    page.getByRole("button", { name: "Riproduci", exact: true }),
  ).toBeEnabled();
  await page.evaluate(() => {
    const ctx = new AudioContext(),
      source = ctx.createMediaElementSource(document.querySelector("audio")!),
      analyser = ctx.createAnalyser();
    analyser.fftSize = 8192;
    source.connect(analyser);
    analyser.connect(ctx.destination);
    document.addEventListener(
      "click",
      () => {
        void ctx.resume();
      },
      { once: true },
    );
    (window as any).frequency = () => {
      const data = new Float32Array(analyser.frequencyBinCount);
      analyser.getFloatFrequencyData(data);
      let max = -Infinity,
        index = 0;
      for (let i = 1; i < data.length; i++)
        if (data[i] > max) {
          max = data[i];
          index = i;
        }
      return (index * ctx.sampleRate) / analyser.fftSize;
    };
  });
  await page.getByRole("button", { name: "Riproduci", exact: true }).click();
  const hz = () => page.evaluate(() => (window as any).frequency() as number);
  await expect.poll(hz, { timeout: 8000 }).toBeGreaterThan(425);
  const normal = await hz();
  await page.getByLabel("Velocità di riproduzione").selectOption("0.5");
  // Wait for > 0.5 s of new samples to replace the FFT window, using the advancing media clock.
  const start = await page
    .locator("audio")
    .evaluate((a) => (a as HTMLAudioElement).currentTime);
  await expect
    .poll(
      () =>
        page
          .locator("audio")
          .evaluate((a) => (a as HTMLAudioElement).currentTime),
      { timeout: 6000 },
    )
    .toBeGreaterThan(start + 0.5);
  const slow = await hz();
  expect(Math.abs(normal - 440)).toBeLessThan(12);
  expect(Math.abs(slow - 440)).toBeLessThan(12);
  // Positive control: disabling correction must produce the expected octave down.
  await page.locator("audio").evaluate((a) => {
    (a as HTMLAudioElement).preservesPitch = false;
  });
  await expect.poll(hz, { timeout: 6000 }).toBeLessThan(240);
  const uncorrected = await hz();
  expect(Math.abs(uncorrected - 220)).toBeLessThan(12);
  await testInfo.attach("frequenze-misurate", {
    body: JSON.stringify({
      normal,
      halfSpeedPreserved: slow,
      halfSpeedUncorrected: uncorrected,
    }),
    contentType: "application/json",
  });
  console.log(testInfo.project.name, { normal, slow, uncorrected });
});
