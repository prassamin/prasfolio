import axios from "axios";
import type { Vault } from "@redenv/e2ee";
import {
  DROP_CHUNK_SIZE,
  createDropFileKey,
  encryptDropFile,
  encryptDropMeta,
  encryptDropSlice,
  type DropDecryptedMeta,
  type DropFileChunk,
} from "@/lib/dropbox/crypto";
import { createLowResThumbnailDataUrl } from "@/lib/dropbox/thumbnail";
import type { SessionDropItem } from "../types";

export const MAX_DROP_FILE_BYTES = 500 * 1024 * 1024; // 500 MB (sliced into 8 MB raw parts)
const SLICE_UPLOAD_CONCURRENCY = 3;

interface SignedUploadPart {
  index: number;
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder: string;
  publicId: string;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val < 10 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
}

export function isLikelyUrl(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

async function requestUploadSignatures(authHash: string, count: number) {
  const signRes = await fetch("/api/dropbox/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ authHash, count }),
  });

  if (!signRes.ok) {
    const errData = await signRes.json().catch(() => ({}));
    throw new Error(
      errData?.error ||
        (count > 1
          ? "Failed to authorize sliced upload."
          : "Failed to authorize upload."),
    );
  }

  return (await signRes.json()) as SignedUploadPart & {
    uploads: SignedUploadPart[];
  };
}

async function postToCloudinary(
  blob: Blob,
  signed: SignedUploadPart,
  onProgress?: (loaded: number, total?: number) => void,
) {
  const formData = new FormData();
  formData.append("file", blob, signed.publicId);
  formData.append("api_key", signed.apiKey);
  formData.append("timestamp", String(signed.timestamp));
  formData.append("signature", signed.signature);
  formData.append("folder", signed.folder);
  formData.append("public_id", signed.publicId);

  return axios.post(
    `https://api.cloudinary.com/v1_1/${signed.cloudName}/raw/upload`,
    formData,
    {
      onUploadProgress: (evt) => onProgress?.(evt.loaded, evt.total),
    },
  );
}

async function saveDropRecord(payload: Record<string, unknown>, fallbackError: string) {
  const saveRes = await fetch("/api/dropbox", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!saveRes.ok) {
    const errData = await saveRes.json().catch(() => ({}));
    throw new Error(errData?.error || fallbackError);
  }
}

export async function uploadEncryptedDropFile(params: {
  file: File;
  resolvedMime: string;
  kind: DropDecryptedMeta["kind"];
  unlockedVault: Vault;
  authHash: string;
  onUpdate: (patch: Partial<SessionDropItem>) => void;
}) {
  const { file, resolvedMime, kind, unlockedVault, authHash, onUpdate } = params;
  const thumbDataUrl = await createLowResThumbnailDataUrl(
    file,
    resolvedMime,
    420,
  );
  const isChunked = file.size > DROP_CHUNK_SIZE;

  if (!isChunked) {
    const encrypted = await encryptDropFile(file);
    onUpdate({ status: "authorizing" });
    const signed = await requestUploadSignatures(authHash, 1);

    onUpdate({ status: "uploading", progress: 0 });
    const uploadRes = await postToCloudinary(
      encrypted.encryptedBlob,
      signed,
      (loaded, total) => {
        if (total) {
          onUpdate({
            progress: Math.min(100, Math.round((loaded / total) * 100)),
          });
        }
      },
    );

    onUpdate({ status: "saving", progress: 100 });
    const meta: DropDecryptedMeta = {
      kind,
      fileName: file.name,
      mimeType: resolvedMime,
      fileSize: file.size,
      fileKeyHex: encrypted.fileKeyHex,
      ...(thumbDataUrl ? { thumbDataUrl } : {}),
      createdAt: new Date().toISOString(),
    };

    const encryptedMeta = await encryptDropMeta(unlockedVault, meta);
    await saveDropRecord(
      {
        authHash,
        encryptedMeta,
        hasFile: true,
        isChunked: false,
        filePublicId: uploadRes.data.public_id,
        fileUrl: uploadRes.data.secure_url,
        fileBytes: encrypted.encryptedBlob.size,
      },
      "Failed to save drop.",
    );
    return;
  }

  // Sliced encrypted upload for files > 8 MiB
  const totalChunks = Math.ceil(file.size / DROP_CHUNK_SIZE);
  const { fileKey, fileKeyHex } = await createDropFileKey();

  onUpdate({ status: "authorizing" });
  const signData = await requestUploadSignatures(authHash, totalChunks);
  const signedParts = signData.uploads;

  const loadedBySlice = new Array<number>(totalChunks).fill(0);
  const uploadedChunks: DropFileChunk[] = new Array(totalChunks);
  let nextIdx = 0;

  onUpdate({ status: "uploading", progress: 0 });

  const worker = async () => {
    while (true) {
      const idx = nextIdx++;
      if (idx >= totalChunks) break;

      const start = idx * DROP_CHUNK_SIZE;
      const end = Math.min(file.size, start + DROP_CHUNK_SIZE);
      const sliceBuffer = await file.slice(start, end).arrayBuffer();
      const encryptedSlice = await encryptDropSlice(sliceBuffer, fileKey);

      const uploadRes = await postToCloudinary(
        encryptedSlice,
        signedParts[idx],
        (loaded, total) => {
          const ratio = total && total > 0 ? Math.min(1, loaded / total) : 0;
          loadedBySlice[idx] = Math.round((end - start) * ratio);
          const totalLoaded = loadedBySlice.reduce((a, b) => a + b, 0);
          onUpdate({
            progress: Math.min(100, Math.round((totalLoaded / file.size) * 100)),
          });
        },
      );

      loadedBySlice[idx] = end - start;
      uploadedChunks[idx] = {
        index: idx,
        publicId: uploadRes.data.public_id,
        url: uploadRes.data.secure_url,
        bytes: encryptedSlice.size,
      };
    }
  };

  await Promise.all(
    Array.from(
      { length: Math.min(SLICE_UPLOAD_CONCURRENCY, totalChunks) },
      () => worker(),
    ),
  );

  const totalEncryptedBytes = uploadedChunks.reduce((sum, c) => sum + c.bytes, 0);
  onUpdate({ status: "saving", progress: 100 });

  const meta: DropDecryptedMeta = {
    kind,
    fileName: file.name,
    mimeType: resolvedMime,
    fileSize: file.size,
    fileKeyHex,
    chunks: uploadedChunks,
    ...(thumbDataUrl ? { thumbDataUrl } : {}),
    createdAt: new Date().toISOString(),
  };

  const encryptedMeta = await encryptDropMeta(unlockedVault, meta);
  await saveDropRecord(
    {
      authHash,
      encryptedMeta,
      hasFile: true,
      isChunked: true,
      fileBytes: totalEncryptedBytes,
    },
    "Failed to save sliced drop.",
  );
}

export async function submitEncryptedTextDrop(params: {
  cleanText: string;
  kind: DropDecryptedMeta["kind"];
  unlockedVault: Vault;
  authHash: string;
}) {
  const meta: DropDecryptedMeta = {
    kind: params.kind,
    text: params.cleanText,
    createdAt: new Date().toISOString(),
  };

  const encryptedMeta = await encryptDropMeta(params.unlockedVault, meta);
  await saveDropRecord(
    {
      authHash: params.authHash,
      encryptedMeta,
      hasFile: false,
    },
    "Failed to save drop.",
  );
}
