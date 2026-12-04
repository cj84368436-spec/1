import { randomUUID } from "expo-crypto";
import { File, Paths } from "expo-file-system";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import type { AppDataV2 } from "../domain/types";
import { parseBackup, snapshot, update } from "./store";
import { syncCallSchedule } from "./callSchedule";

/** URI와 예약 식별자는 생성한 기기에서만 의미가 있다. */
function portable(data: AppDataV2) {
  const { widget, entitlements, ...records } = data;
  const { prompted, ...settings } = data.settings;
  return {
    ...records,
    settings,
    tasks: data.tasks.map(({ notification, snooze, ...fields }) => {
      const task = snooze ? { ...fields, snooze: { at: snooze.at } } : fields;
      if (task.completion?.proof.kind !== "photo") return task;
      return { ...task, completion: { ...task.completion, proof: { kind: "photo" as const } } };
    }),
    sessions: data.sessions.map(({ notification, ...session }) => session),
    loans: data.loans.map((loan) => ({
      ...loan,
      ticks: loan.ticks.map(({ notification, ...tick }) => tick),
    })),
    missions: data.missions.map((mission) => {
      if (mission.verification?.kind !== "photo") return mission;
      return { ...mission, verification: { kind: "photo" as const, at: mission.verification.at } };
    }),
    customCharacters: data.customCharacters.map(({ photoUri, ...character }) => character),
  };
}

type Photo = { owner: "task" | "mission" | "character"; id: string; jpeg: string };
export type Backup = AppDataV2 & { photos?: Photo[] };

function photoOwners(data: AppDataV2) {
  return [
    ...data.tasks.flatMap(t => t.completion?.proof.kind === "photo"
      ? [{ owner: "task" as const, id: t.id, uri: t.completion.proof.uri }] : []),
    ...data.missions.flatMap(m => m.verification?.kind === "photo"
      ? [{ owner: "mission" as const, id: m.id, uri: m.verification.uri }] : []),
    ...data.customCharacters.map(c => ({ owner: "character" as const, id: c.id, uri: c.photoUri })),
  ];
}

function parsePhotos(value: unknown, data: AppDataV2): Photo[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw Error("사진 목록을 읽을 수 없어요.");
  const owners = new Set(photoOwners(data).map(p => p.owner + ":" + p.id));
  return value.map(photo => {
    if (!photo || !owners.delete(photo.owner + ":" + photo.id) ||
        typeof photo.jpeg !== "string" || !photo.jpeg.startsWith("/9j/") ||
        photo.jpeg.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(photo.jpeg))
      throw Error("백업 사진이 손상됐어요.");
    return {owner: photo.owner, id: photo.id, jpeg: photo.jpeg};
  });
}

export async function exportBackup() {
  if (!(await isAvailableAsync())) throw Error("이 기기에서는 파일을 공유할 수 없어요.");
  const file = new File(Paths.cache, "제발좀해-백업.json");
  const data = snapshot();
  const photos: Photo[] = [];
  for (const {owner, id, uri} of photoOwners(data)) {
    if (!uri) continue;
    const image = new File(uri);
    if (image.exists) photos.push({owner, id, jpeg: await image.base64()});
  }
  file.write(JSON.stringify({...portable(data), photos}));
  await shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json", dialogTitle: "백업 파일 저장 또는 공유" });
}

export async function pickBackup(): Promise<Backup | undefined> {
  let picked: Awaited<ReturnType<typeof File.pickFileAsync>>;
  try {
    picked = await File.pickFileAsync(undefined, "application/json");
  } catch (error) {
    if (error instanceof Error && /cancelled by the user/i.test(error.message)) return;
    throw error;
  }
  const file = Array.isArray(picked) ? picked[0] : picked;
  if (!file) return;
  const raw = await file.text();
  const data = parseBackup(raw);
  return { ...data, photos: parsePhotos(JSON.parse(raw).photos, data) };

}

/** 쓰기가 성공한 뒤에만 store가 상태를 게시하고 기존 알림을 교체한다. */
export async function restoreBackup(imported: Backup) {
  const { photos: attachments, ...importedData } = imported;
  const records = portable(importedData);
  const photos = parsePhotos(attachments, importedData);
  const written: File[] = [];
  const paths = new Map<string, string>();
  try {
    for (const photo of photos) {
      const file = new File(Paths.document, randomUUID() + ".jpg");
      written.push(file);
      file.write(photo.jpeg, { encoding: "base64" });
      paths.set(photo.owner + ":" + photo.id, file.uri);
    }

  await update((current) => ({
    ...records,
    tasks: records.tasks.map(t => t.completion?.proof.kind === "photo" && paths.has("task:" + t.id)
      ? {...t, completion: {...t.completion, proof:{kind:"photo", uri: paths.get("task:" + t.id)}}} : t),
    missions: records.missions.map(m => m.verification?.kind === "photo" && paths.has("mission:" + m.id)
      ? {...m, verification: {...m.verification, uri:paths.get("mission:" + m.id)}} : m),
    customCharacters: records.customCharacters.map(c => ({...c, photoUri:paths.get("character:" + c.id)})),
    entitlements: current.entitlements,
    settings: { ...records.settings, prompted: current.settings.prompted },
  }));
  } catch (error) {
    for (const file of written) if (file.exists) file.delete();
    throw error;
  }
  // 기록은 이미 복원됐다. 네이티브 알림 실패를 기록 복원 실패로 표시하지 않는다.
  try {
    await syncCallSchedule();
    return { notificationsSynced: true };
  } catch {
    return { notificationsSynced: false };
  }
}
