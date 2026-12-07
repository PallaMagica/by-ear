import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
async function open(page: Page) {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Apri Un’idea in sei corde", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Riproduci", exact: true }),
  ).toBeEnabled();
}
async function trash(page: Page) {
  const nav = page.getByRole("button", { name: "Apri navigazione" });
  if (await nav.isVisible()) await nav.click();
  await page.getByRole("button", { name: /^Cestino/ }).click();
}
const cell = (page: Page, s: number, c: number) =>
  page.getByRole("textbox", { name: `Corda ${s}, colonna ${c}`, exact: true });
test("player compatto mantiene lo stesso audio durante editing e scroll", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Riproduci", exact: true }).click();
  await page
    .getByLabel("Appunti per il prossimo ascolto")
    .scrollIntoViewIfNeeded();
  await page.locator(".fretboard").scrollIntoViewIfNeeded();
  const dock = page.getByRole("region", {
    name: "Player compatto",
    exact: true,
  });
  await expect(dock).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(1);
  await page.getByLabel("Velocità del player compatto").selectOption("0.5");
  expect(
    await page
      .locator("audio")
      .evaluate((a) => (a as HTMLAudioElement).playbackRate),
  ).toBe(0.5);
  await dock.getByRole("button", { name: "Pausa dal player compatto" }).click();
  expect(
    await page.locator("audio").evaluate((a) => (a as HTMLAudioElement).paused),
  ).toBe(true);
  await dock
    .getByRole("button", { name: "Ricomincia dal player compatto" })
    .click();
  expect(
    await page
      .locator("audio")
      .evaluate((a) => (a as HTMLAudioElement).currentTime),
  ).toBeLessThan(0.1);
  await dock
    .getByRole("button", { name: "Riproduci dal player compatto" })
    .click();
  await expect
    .poll(() =>
      page
        .locator("audio")
        .evaluate((a) => (a as HTMLAudioElement).currentTime),
    )
    .toBeGreaterThan(0.1);
  await page
    .getByLabel("Appunti per il prossimo ascolto")
    .fill("Appunti durante il loop");
  await page.locator(".fretboard").scrollIntoViewIfNeeded();
  await expect(dock).toBeInViewport();
});
test("ritmo e tecniche restano allineati con colonne, undo e ricarica", async ({
  page,
}) => {
  await open(page);
  await cell(page, 1, 1).fill("5");
  await page
    .getByLabel("Durata della colonna", { exact: true })
    .selectOption("4");
  await page.getByRole("button", { name: "Puntata", exact: true }).click();
  await page
    .getByLabel("Tecnica della nota", { exact: true })
    .selectOption("h");
  await expect(
    page.getByLabel("Hammer-on corda 1, colonna 1", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Pausa della colonna", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Annulla modifica tablatura" })
    .click();
  await expect(
    page.getByRole("button", { name: "Pausa della colonna", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "4 colonne", exact: true }).click();
  await page
    .getByRole("button", { name: "Elimina colonna selezionata" })
    .click();
  await page
    .getByRole("button", { name: "Annulla modifica tablatura" })
    .click();
  await expect(
    page.getByLabel("Durata della colonna", { exact: true }),
  ).toHaveValue("4");
  await page.reload();
  await expect(cell(page, 1, 1)).toHaveValue("5");
  await expect(
    page.getByLabel("Durata della colonna", { exact: true }),
  ).toHaveValue("4");
  await expect(
    page.getByLabel("Tecnica della nota", { exact: true }),
  ).toHaveValue("h");
  await expect(
    page.getByRole("button", { name: "Puntata", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
test("passaggi recuperabili subito e dal cestino dopo ricarica", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Nuovo passaggio", exact: true })
    .click();
  await cell(page, 2, 1).fill("12");
  await page
    .getByLabel("Appunti per il prossimo ascolto")
    .fill("Da recuperare");
  await page
    .getByRole("button", { name: "Elimina passaggio", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Annulla eliminazione", exact: true })
    .click();
  await expect(cell(page, 2, 1)).toHaveValue("12");
  await expect(page.getByLabel("Appunti per il prossimo ascolto")).toHaveValue(
    "Da recuperare",
  );
  await page
    .getByRole("button", { name: "Elimina passaggio", exact: true })
    .click();
  await expect(
    page.getByText("Salvato sul dispositivo", { exact: true }),
  ).toBeAttached();
  await page.reload();
  await trash(page);
  await page
    .getByRole("button", {
      name: "Ripristina passaggio Passaggio 02",
      exact: true,
    })
    .click();
  await expect(cell(page, 2, 1)).toHaveValue("12");
  await expect(page.getByLabel("Appunti per il prossimo ascolto")).toHaveValue(
    "Da recuperare",
  );
});
test("progetto nel cestino conserva audio e note dopo chiusura", async ({
  page,
}) => {
  await open(page);
  await cell(page, 3, 2).fill("9");
  await page
    .getByRole("button", { name: "Elimina progetto", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Elimina progetto", exact: true })
    .getByRole("button", { name: "Elimina progetto", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Apri Un’idea in sei corde",
      exact: true,
    }),
  ).toHaveCount(0);
  await page.reload();
  await trash(page);
  await page
    .getByRole("button", {
      name: "Ripristina progetto Un’idea in sei corde",
      exact: true,
    })
    .click();
  await expect(cell(page, 3, 2)).toHaveValue("9");
  await expect(
    page.getByRole("button", { name: "Riproduci", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Riproduci", exact: true }).click();
  await expect
    .poll(() =>
      page
        .locator("audio")
        .evaluate((a) => (a as HTMLAudioElement).currentTime),
    )
    .toBeGreaterThan(0.1);
});
test("export testo e PDF contengono la trascrizione e gli appunti", async ({
  page,
}) => {
  await open(page);
  await cell(page, 1, 1).fill("5");
  await page
    .getByLabel("Tecnica della nota", { exact: true })
    .selectOption("h");
  await page
    .getByLabel("Durata della colonna", { exact: true })
    .selectOption("4");
  await page
    .getByLabel("Appunti per il prossimo ascolto")
    .fill("Nota esportata");
  await page
    .getByRole("button", { name: "Esporta tablatura", exact: true })
    .click();
  const dl = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Scarica testo (.txt)", exact: true })
    .click();
  const text = await readFile((await (await dl).path())!, "utf8");
  expect(text).toContain("5h");
  expect(text).toContain("1/4");
  expect(text).toContain("Nota esportata");
  const pd = page.waitForEvent("download");
  await page.getByRole("button", { name: "Scarica PDF", exact: true }).click();
  const pdf = await readFile((await (await pd).path())!);
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  expect(pdf.length).toBeGreaterThan(1000);
  const content = [
    ...pdf.toString("latin1").matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g),
  ]
    .map((match) => {
      try {
        return inflateSync(Buffer.from(match[1], "latin1")).toString("latin1");
      } catch {
        return match[1];
      }
    })
    .join("\n");
  expect(content).toContain("Nota esportata");
  expect(content).toContain("5h");
  expect(content).toContain("1/4");

  await page.getByRole("button", { name: "Chiudi finestra" }).click();
  await page
    .getByRole("button", { name: "Tutti i progetti", exact: true })
    .last()
    .click();
  await page
    .getByRole("button", {
      name: "I tuoi progetti restano qui Gestisci archivio e backup",
    })
    .click();
  const backup = page.waitForEvent("download");
  await page.getByRole("button", { name: "Esporta tutti i progetti" }).click();
  const raw = await readFile((await (await backup).path())!, "utf8");
  const data = JSON.parse(raw);
  expect(data.version).toBe(2);
  expect(data.items[0].project.segments[0].notation[0]).toMatchObject({
    duration: "4",
    techniques: ["h", null, null, null, null, null],
  });
  await page.getByLabel("Importa backup", { exact: true }).setInputFiles({
    name: "v2.json",
    mimeType: "application/json",
    buffer: Buffer.from(raw),
  });
  await expect(
    page.getByText("Backup importato come copie, audio inclusi."),
  ).toBeVisible();
  data.version = 1;
  data.items[0].project.title = "Backup precedente";
  for (const segment of data.items[0].project.segments) delete segment.notation;
  await page.getByLabel("Importa backup", { exact: true }).setInputFiles({
    name: "v1.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await page.getByRole("button", { name: "Chiudi finestra" }).click();
  await page
    .getByRole("button", { name: "Apri Backup precedente", exact: true })
    .click();
  await expect(cell(page, 1, 1)).toHaveValue("5");
  await expect(
    page.getByLabel("Durata della colonna", { exact: true }),
  ).toHaveValue("");
});
