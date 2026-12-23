import "server-only";
import { dataDir } from "./db";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const BUCKET = "media", MAX = 8 * 1024 * 1024;
export const uploadsDir = path.join(dataDir, "uploads");
export const FILE_NAME = /^[0-9a-f-]{36}\.webp$/;

const storage = () => process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }).storage.from(BUCKET) : null;

export class UploadError extends Error {}

/** Re-encodes every upload to WebP: rejects anything that is not an image, drops EXIF (GPS) and caps the size. */
export async function storeImage(file: File) {
  if (file.size > MAX) throw new UploadError("Файл больше 8 МБ");
  let out;
  try {
    out = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 }).rotate()
      .resize({ width: 2000, height: 2500, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw new UploadError("Не удалось прочитать изображение. Подойдут JPG, PNG, WebP или AVIF");
  }
  const name = `${randomUUID()}.webp`, { width, height } = out.info, remote = storage();
  if (remote) {
    const { error } = await remote.upload(name, out.data, { contentType: "image/webp", cacheControl: "31536000" });
    if (error) throw new UploadError(`Хранилище не приняло файл: ${error.message}`);
    return { url: remote.getPublicUrl(name).data.publicUrl, width, height };
  }
  await mkdir(uploadsDir, { recursive: true });
  await writeFile(path.join(uploadsDir, name), out.data);
  return { url: `/api/media/${name}`, width, height };
}

/** Removes only files this module created; the built-in renders in /images are left alone. */
export async function removeImage(url: string) {
  const name = url.split("/").pop() ?? "";
  if (!FILE_NAME.test(name)) return;
  try {
    if (url.startsWith("/api/media/")) await unlink(path.join(uploadsDir, name));
    else await storage()?.remove([name]);
  } catch (e) {
    console.error("media cleanup", e);
  }
}
