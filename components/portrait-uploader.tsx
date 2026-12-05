"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { preparePortraitUpload, savePortrait } from "@/app/actions";

/** Ořízne fotku na čtverec 480 px (JPEG) – portrét se tak stejně vejde do karty stromu i do PDF. */
async function squareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const size = Math.min(480, side);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas
    .getContext("2d")!
    .drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.85));
}

export function PortraitUploader({ personId }: { personId: string }) {
  const router = useRouter();
  const [status, setStatus] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    try {
      setStatus("Nahrávám…");
      const blob = await squareJpeg(file);
      const { key, url } = await preparePortraitUpload(personId);
      const res = await fetch(url, { method: "PUT", body: blob, headers: { "Content-Type": "image/jpeg" } });
      if (!res.ok) throw new Error("Nahrání se nepovedlo");
      await savePortrait(personId, key);
      setStatus("");
      router.refresh();
    } catch (e) {
      setStatus(`Chyba: ${e instanceof Error ? e.message : e}`);
    }
  }

  return (
    <div className="mt-2 text-center">
      <label className="cursor-pointer text-xs text-stone-500 hover:text-stone-800">
        Nahrát portrét
        <input type="file" accept="image/*" className="hidden" data-testid="portrait-input" onChange={(e) => upload(e.target.files?.[0])} />
      </label>
      {status && <p className="text-xs" role="status">{status}</p>}
    </div>
  );
}
