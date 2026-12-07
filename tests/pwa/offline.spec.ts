import { test, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
test("manifest, cache offline, audio e aggiornamento richiesto", async ({
  page,
  context,
}, testInfo) => {
  await page.goto("./");
  const manifestPath = await page
    .locator("link[rel=manifest]")
    .getAttribute("href");
  expect(manifestPath).toBe("/by-ear/manifest.webmanifest");
  const manifest = await (
    await context.request.get("/by-ear/manifest.webmanifest")
  ).json();
  expect(manifest).toMatchObject({
    start_url: "/by-ear/",
    scope: "/by-ear/",
    display: "standalone",
  });
  expect(
    manifest.icons.some(
      (i: any) => i.sizes === "512x512" && i.type === "image/png",
    ),
  ).toBe(true);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true);
  await page
    .getByRole("button", { name: "Apri Un’idea in sei corde", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Corda 1, colonna 1", exact: true })
    .fill("10");
  await page
    .getByLabel("Appunti per il prossimo ascolto")
    .fill("Appunti offline");
  await expect(
    page.getByText("Salvato sul dispositivo", { exact: true }),
  ).toBeAttached();
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Corda 1, colonna 1", exact: true }),
  ).toHaveValue("10");
  await expect(page.getByLabel("Appunti per il prossimo ascolto")).toHaveValue(
    "Appunti offline",
  );
  await page.getByRole("button", { name: "Riproduci", exact: true }).click();
  await expect
    .poll(() =>
      page
        .locator("audio")
        .evaluate((a) => (a as HTMLAudioElement).currentTime),
    )
    .toBeGreaterThan(0.1);
  await page.getByRole("button", { name: "Pausa", exact: true }).click();
  await page
    .getByRole("button", { name: "Esporta tablatura", exact: true })
    .click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Scarica PDF", exact: true }).click();
  const pdf = await readFile((await (await download).path())!);
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  await page.getByRole("button", { name: "Chiudi finestra" }).click();
  await context.setOffline(false);
  if (testInfo.project.name === "chromium") {
    const original = await readFile("dist/sw.js", "utf8");
    try {
      await page.evaluate(() => {
        (window as any).beforePwaUpdate = true;
      });
      await writeFile(
        "dist/sw.js",
        original + "\n// update integration test " + Date.now(),
      );
      await page.evaluate(async () => {
        await (await navigator.serviceWorker.getRegistration())!.update();
      });
      await page
        .getByRole("button", { name: "Aggiornamento disponibile", exact: true })
        .click();
      expect(await page.evaluate(() => (window as any).beforePwaUpdate)).toBe(
        true,
      );
      const navigated = page.waitForEvent(
        "framenavigated",
        (frame) => frame === page.mainFrame(),
      );
      await page
        .getByRole("button", { name: "Aggiorna e riapri", exact: true })
        .click();
      await navigated;
      await page.waitForLoadState("domcontentloaded");
      expect(
        await page.evaluate(() => (window as any).beforePwaUpdate ?? false),
      ).toBe(false);
      await expect(
        page.getByRole("textbox", { name: "Corda 1, colonna 1", exact: true }),
      ).toHaveValue("10");
    } finally {
      await writeFile("dist/sw.js", original);
    }
  }
});
