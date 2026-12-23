import { readFile } from "node:fs/promises";
import path from "node:path";
import { FILE_NAME, uploadsDir } from "@/server/media";

/** Serves uploads while no Supabase Storage is connected. */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!FILE_NAME.test(file)) return new Response(null, { status: 404 });
  try {
    const data = await readFile(path.join(uploadsDir, file));
    return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
