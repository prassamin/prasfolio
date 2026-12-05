import type { DropDecryptedMeta } from "@/lib/dropbox/crypto";

export type SessionDropStatus =
  | "encrypting"
  | "authorizing"
  | "uploading"
  | "saving"
  | "sent"
  | "error";

export interface SessionDropItem {
  localId: string;
  label: string;
  kind: DropDecryptedMeta["kind"];
  hasFile: boolean;
  status: SessionDropStatus;
  progress: number;
  error?: string;
  file?: File;
  rawText?: string;
}
