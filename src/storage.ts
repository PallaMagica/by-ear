import { openDB } from "idb";
import { type Project, validateProject } from "./model";
const db = openDB("by-ear", 1, {
  upgrade(database) {
    database.createObjectStore("projects", { keyPath: "id" });
    database.createObjectStore("audio");
  },
});
export async function listProjects(): Promise<Project[]> {
  return (await (await db).getAll("projects"))
    .filter((p) => !p.deletedAt)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
export async function listDeletedProjects(): Promise<Project[]> {
  return (await (await db).getAll("projects"))
    .filter((p) => p.deletedAt)
    .sort((a, b) => b.deletedAt - a.deletedAt);
}
export async function archiveProject(project: Project): Promise<Project> {
  const archived = { ...project, deletedAt: Date.now() };
  await saveProjects([archived]);
  return archived;
}
export async function restoreProject(project: Project): Promise<Project> {
  const restored = { ...project, updatedAt: Date.now() };
  delete restored.deletedAt;
  await saveProjects([restored]);
  return restored;
}
export async function saveProjects(projects: Project[]) {
  const tx = (await db).transaction("projects", "readwrite");
  await Promise.all([...projects.map((p) => tx.store.put(p)), tx.done]);
}
export async function createProject(project: Project, audio: Blob) {
  // ArrayBuffer avoids WebKit's Blob/File preparation failures in IndexedDB.
  // Read before opening the transaction: awaiting file I/O can auto-close Safari transactions.
  const storedAudio = { bytes: await audio.arrayBuffer(), type: audio.type };
  const tx = (await db).transaction(["projects", "audio"], "readwrite");
  await Promise.all([
    tx.objectStore("projects").put(project),
    tx.objectStore("audio").put(storedAudio, project.id),
    tx.done,
  ]);
}
export async function removeProject(id: string) {
  const tx = (await db).transaction(["projects", "audio"], "readwrite");
  await Promise.all([
    tx.objectStore("projects").delete(id),
    tx.objectStore("audio").delete(id),
    tx.done,
  ]);
}
export async function getAudio(id: string): Promise<Blob | undefined> {
  const data = await (await db).get("audio", id);
  return data instanceof Blob
    ? data
    : data
      ? new Blob([data.bytes], { type: data.type })
      : undefined;
}
const dataURL = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
export async function exportBackup(projects: Project[]) {
  const items = await Promise.all(
    projects.map(async (project) => {
      const audio = await getAudio(project.id);
      if (!audio) throw new Error("Audio mancante: " + project.title);
      return { project, audio: await dataURL(audio) };
    }),
  );
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 2, app: "by-ear", items })], {
      type: "application/json",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `by-ear-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function importBackup(file: File): Promise<Project[]> {
  if (file.size > 200 * 1024 * 1024)
    throw new Error("Backup troppo grande (massimo 200 MB).");
  const data = JSON.parse(await file.text());
  if (
    !data ||
    data.app !== "by-ear" ||
    ![1, 2].includes(data.version) ||
    !Array.isArray(data.items) ||
    data.items.length > 1000
  )
    throw new Error("Formato del backup non valido.");
  const entries: {
    project: Project;
    audio: { bytes: ArrayBuffer; type: string };
  }[] = [];
  for (const item of data.items) {
    if (
      !item ||
      !validateProject(item.project) ||
      typeof item.audio !== "string" ||
      !/^data:[^;,]*;base64,[A-Za-z0-9+/=\r\n]+$/.test(item.audio)
    )
      throw new Error("Il backup contiene dati non validi.");
    const audio = await (await fetch(item.audio)).blob();
    if (audio.size > 80 * 1024 * 1024)
      throw new Error("Un audio supera il limite di 80 MB.");
    entries.push({
      project: item.project,
      audio: { bytes: await audio.arrayBuffer(), type: audio.type },
    });
  }
  if (new Set(entries.map((e) => e.project.id)).size !== entries.length)
    throw new Error("Identificativi duplicati nel backup.");
  const tx = (await db).transaction(["projects", "audio"], "readwrite");
  const writes = entries.flatMap(({ project, audio }) => {
    const id = crypto.randomUUID();
    return [
      tx.objectStore("projects").put({ ...project, id, updatedAt: Date.now() }),
      tx.objectStore("audio").put(audio, id),
    ];
  });
  await Promise.all([...writes, tx.done]);
  return listProjects();
}
