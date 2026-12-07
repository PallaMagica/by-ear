import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { makeDemo } from "../../src/audio";
async function openDemo(page: Page) {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Apri Un’idea in sei corde", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Riproduci", exact: true }),
  ).toBeEnabled();
}
const cell = (page: Page, s: number, c: number) =>
  page.getByRole("textbox", { name: `Corda ${s}, colonna ${c}`, exact: true });
test("note, accordi, appunti e posizione persistono dopo ricarica", async ({
  page,
}) => {
  await openDemo(page);
  await cell(page, 1, 1).fill("12");
  await cell(page, 2, 1).fill("7");
  await page
    .getByLabel("Appunti per il prossimo ascolto")
    .fill("Controllare il basso sul secondo accordo.");
  await page.getByLabel("A che punto sei?").selectOption("review");
  await page
    .getByRole("spinbutton", { name: "Punto A in secondi", exact: true })
    .fill("2");
  await page
    .getByRole("spinbutton", { name: "Punto B in secondi", exact: true })
    .fill("4");
  await page
    .getByRole("button", { name: "Torna all’inizio del passaggio" })
    .click();
  await expect(
    page.getByText("Salvato sul dispositivo", { exact: true }),
  ).toBeAttached();
  await page.reload();
  await expect(cell(page, 1, 1)).toHaveValue("12");
  await expect(cell(page, 2, 1)).toHaveValue("7");
  await expect(page.getByLabel("Appunti per il prossimo ascolto")).toHaveValue(
    "Controllare il basso sul secondo accordo.",
  );
  await expect(page.getByLabel("A che punto sei?")).toHaveValue("review");
  await expect(
    page.getByRole("spinbutton", { name: "Punto A in secondi", exact: true }),
  ).toHaveValue("2");
  await expect
    .poll(() =>
      page
        .locator("audio")
        .evaluate((a) => (a as HTMLAudioElement).currentTime),
    )
    .toBeCloseTo(2, 1);
});
test("il loop ricomincia da A più volte e il rallentamento modifica la velocità", async ({
  page,
}) => {
  await openDemo(page);
  await page
    .getByRole("spinbutton", { name: "Punto A in secondi", exact: true })
    .fill("1");
  await page
    .getByRole("spinbutton", { name: "Punto B in secondi", exact: true })
    .fill("1.6");
  await page.getByLabel("Velocità di riproduzione").selectOption("0.5");
  await page.locator("audio").evaluate((a) => {
    const audio = a as HTMLAudioElement;
    (window as any).loopSamples = [];
    const sample = () => {
      if (!audio.paused) (window as any).loopSamples.push(audio.currentTime);
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.getByRole("button", { name: "Riproduci", exact: true }).click();
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const samples = (window as any).loopSamples as number[];
          return samples.filter((t, i) => i > 0 && t < samples[i - 1] - 0.2)
            .length;
        }),
      { timeout: 10000 },
    )
    .toBeGreaterThanOrEqual(2);
  const result = await page.locator("audio").evaluate((a) => ({
    rate: (a as HTMLAudioElement).playbackRate,
    pitch: (a as HTMLAudioElement).preservesPitch,
    paused: (a as HTMLAudioElement).paused,
  }));
  expect(result).toEqual({ rate: 0.5, pitch: true, paused: false });
  await page.getByRole("button", { name: "Pausa", exact: true }).click();
});
test("tastierino touch, accordo, annulla e passaggi indipendenti", async ({
  page,
}) => {
  await openDemo(page);
  await page.getByRole("button", { name: "Modalità accordo" }).click();
  await page
    .getByRole("button", { name: "Seleziona corda 1", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Inserisci tasto 5", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Seleziona corda 2", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Inserisci tasto 7", exact: true })
    .click();
  await expect(cell(page, 1, 1)).toHaveValue("5");
  await expect(cell(page, 2, 1)).toHaveValue("7");
  await page
    .getByRole("button", { name: "Annulla modifica tablatura" })
    .click();
  await expect(cell(page, 2, 1)).toHaveValue("");
  await page.getByRole("button", { name: "Ripeti modifica tablatura" }).click();
  await expect(cell(page, 2, 1)).toHaveValue("7");
  await page
    .getByRole("button", { name: "Nuovo passaggio", exact: true })
    .click();
  await expect(cell(page, 1, 1)).toHaveValue("");
  await page.getByLabel("Nome del passaggio").fill("Ritornello");
  await page.getByRole("button", { name: /01 Il primo arpeggio/ }).click();
  await expect(cell(page, 1, 1)).toHaveValue("5");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("importa audio reale ed esporta/ripristina backup con lo stesso audio", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Crea un progetto", exact: false })
    .click();
  const audio = Buffer.from(await makeDemo().arrayBuffer());
  await page
    .getByRole("dialog")
    .locator("input[type=file]")
    .setInputFiles({ name: "prova.wav", mimeType: "audio/wav", buffer: audio });
  await page.getByLabel("Titolo del brano").fill("Il mio brano");
  await page.getByLabel("Artista facoltativo").fill("Test");
  await page
    .getByRole("button", { name: "Crea e inizia ad ascoltare" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Il mio brano" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Riproduci", exact: true }),
  ).toBeEnabled();
  await cell(page, 3, 2).fill("9");
  // Library opens the archive also on a small viewport, without the desktop sidebar.
  await page
    .getByRole("button", { name: "Tutti i progetti", exact: true })
    .last()
    .click();
  await page
    .getByRole("button", {
      name: "I tuoi progetti restano qui Gestisci archivio e backup",
    })
    .click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Esporta tutti i progetti" }).click();
  const download = await downloadPromise;
  const raw = await readFile((await download.path())!, "utf8");
  const backup = JSON.parse(raw);
  const exported = backup.items.find(
    (i: any) => i.project.title === "Il mio brano",
  );
  expect(exported.project.segments[0].tab[1][2]).toBe(9);
  expect(Buffer.from(exported.audio.split(",")[1], "base64")).toEqual(audio);
  await page.getByLabel("Importa backup", { exact: true }).setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(raw),
  });
  await expect(
    page.getByText("Backup importato come copie, audio inclusi."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Chiudi finestra" }).click();
  await expect(
    page.getByRole("button", { name: "Apri Il mio brano", exact: true }),
  ).toHaveCount(2);
  await page
    .getByRole("button", { name: "Apri Il mio brano", exact: true })
    .first()
    .click();
  await expect(cell(page, 3, 2)).toHaveValue("9");
  await expect(
    page.getByRole("button", { name: "Riproduci", exact: true }),
  ).toBeEnabled();
});
test("ricerca e preferiti", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Cerca progetti").fill("inesistente");
  await expect(page.getByText("Nessun taccuino trovato")).toBeVisible();
  await page.getByLabel("Cancella ricerca").click();
  await page
    .getByRole("button", { name: "Aggiungi Un’idea in sei corde ai preferiti" })
    .click();
  if (await page.getByRole("button", { name: "Apri navigazione" }).isVisible())
    await page.getByRole("button", { name: "Apri navigazione" }).click();
  await page.getByRole("button", { name: "Preferiti 1", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Apri Un’idea in sei corde",
      exact: true,
    }),
  ).toBeVisible();
});

test("tema scuro iniziale e preferenza chiara persistente", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Attiva tema chiaro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Attiva tema scuro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("regolazione fine, maniglie, ricerca audio e scorciatoie", async ({
  page,
}, testInfo) => {
  await openDemo(page);
  const a = page.getByRole("spinbutton", {
    name: "Punto A in secondi",
    exact: true,
  });
  const b = page.getByRole("spinbutton", {
    name: "Punto B in secondi",
    exact: true,
  });
  await a.fill("1.25");
  await a.press("Enter");
  await expect(a).toHaveValue("1.25");
  const plus = page.getByRole("button", {
    name: "Aumenta punto A di 50 millisecondi",
  });
  if (testInfo.project.name === "iphone-webkit") await plus.tap();
  else await plus.click();
  await expect(a).toHaveValue("1.3");
  await page
    .getByRole("button", { name: "Riduci punto A di 50 millisecondi" })
    .click();
  await expect(a).toHaveValue("1.25");
  await b.fill("3.75");
  await b.press("Enter");
  await page.getByRole("button", { name: "Aumenta zoom" }).click();
  const wave = page.locator(".waveform");
  const rect = (await wave.boundingBox())!;
  const handle = page.getByRole("button", { name: "Trascina punto B" });
  const bounds = (await handle.boundingBox())!;
  await page.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * 0.42, rect.y + rect.height / 2, {
    steps: 6,
  });
  await page.mouse.up();
  expect(Number(await b.inputValue())).toBeGreaterThan(4);
  expect(Number(await b.inputValue())).toBeLessThan(6);
  await wave.click({ position: { x: rect.width * 0.2, y: rect.height * 0.6 } });
  await expect
    .poll(() =>
      page
        .locator("audio")
        .evaluate((audio) => (audio as HTMLAudioElement).currentTime),
    )
    .toBeGreaterThan(1.5);
  await page.getByRole("button", { name: "Loop A/B" }).click();
  await page.keyboard.press("l");
  await expect(page.getByRole("button", { name: "Loop A/B" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("button", { name: "Pausa", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("button", { name: "Riproduci", exact: true }),
  ).toBeVisible();
  await cell(page, 1, 1).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.type("8");
  await expect(cell(page, 2, 1)).toHaveValue("8");
});
