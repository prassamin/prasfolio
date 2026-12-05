"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Vault, type VaultMetadata } from "@redenv/e2ee";
import { toast } from "@heroui/react";
import {
  computeDropAuthHash,
  unlockDropVault,
  type DropDecryptedMeta,
} from "@/lib/dropbox/crypto";
import { detectTypeFromBlob } from "@/lib/file-type";
import type { SessionDropItem } from "./types";
import {
  MAX_DROP_FILE_BYTES,
  formatBytes,
  isLikelyUrl,
  submitEncryptedTextDrop,
  uploadEncryptedDropFile,
} from "./lib/upload";
import { VaultUnavailableCard } from "./components/vault-unavailable-card";
import { VaultUnlockCard } from "./components/vault-unlock-card";
import { DropComposerCard } from "./components/drop-composer-card";
import { SessionDropsList } from "./components/session-drops-list";

interface DropViewProps {
  vaultMetadata: VaultMetadata | null;
}

export const DropView: React.FC<DropViewProps> = ({ vaultMetadata }) => {
  const [unlockedVault, setUnlockedVault] = useState<Vault | null>(null);
  const [authHash, setAuthHash] = useState<string | null>(null);

  const [passphrase, setPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [text, setText] = useState("");
  const [isSubmittingText, setIsSubmittingText] = useState(false);
  const [sessionDrops, setSessionDrops] = useState<SessionDropItem[]>([]);

  const updateSessionItem = useCallback(
    (localId: string, patch: Partial<SessionDropItem>) => {
      setSessionDrops((prev) =>
        prev.map((item) =>
          item.localId === localId ? { ...item, ...patch } : item,
        ),
      );
    },
    [],
  );

  const uploadSingleFile = useCallback(
    async (file: File, existingLocalId?: string) => {
      if (!unlockedVault || !authHash) return;

      if (file.size > MAX_DROP_FILE_BYTES) {
        toast.danger(`${file.name} exceeds 500 MB limit.`);
        return;
      }

      const detectedType =
        !file.type || file.type === "application/octet-stream"
          ? await detectTypeFromBlob(file, file.name)
          : null;
      const resolvedMime =
        detectedType?.mime || file.type || "application/octet-stream";
      const kind: DropDecryptedMeta["kind"] = resolvedMime.startsWith("image/")
        ? "image"
        : "file";

      const localId =
        existingLocalId ||
        `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

      if (existingLocalId) {
        updateSessionItem(existingLocalId, {
          status: "encrypting",
          progress: 0,
          error: undefined,
        });
      } else {
        setSessionDrops((prev) => [
          {
            localId,
            label: `${file.name} (${formatBytes(file.size)})`,
            kind,
            hasFile: true,
            status: "encrypting",
            progress: 0,
            file,
          },
          ...prev,
        ]);
      }

      try {
        await uploadEncryptedDropFile({
          file,
          resolvedMime,
          kind,
          unlockedVault,
          authHash,
          onUpdate: (patch) => updateSessionItem(localId, patch),
        });

        updateSessionItem(localId, {
          status: "sent",
          progress: 100,
          file: undefined,
        });
      } catch (err: any) {
        const cloudinaryMsg = err?.response?.data?.error?.message;
        const msg = cloudinaryMsg || err?.message || "Upload failed.";
        console.error("Drop file failed:", msg, err?.response?.data);
        updateSessionItem(localId, { status: "error", error: msg });
        toast.danger(`${file.name}: ${msg}`);
      }
    },
    [unlockedVault, authHash, updateSessionItem],
  );

  const enqueueFiles = useCallback(
    (files: FileList | File[] | null | undefined) => {
      if (!files || files.length === 0) return;
      Array.from(files).forEach((file) => {
        void uploadSingleFile(file);
      });
    },
    [uploadSingleFile],
  );

  // Support Ctrl+V clipboard paste for one or multiple images/files
  useEffect(() => {
    if (!unlockedVault) return;

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      const pastedFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === "file") {
          const pastedFile = item.getAsFile();
          if (pastedFile) {
            const fileName =
              pastedFile.name && pastedFile.name !== "image.png"
                ? pastedFile.name
                : `pasted-${Date.now()}-${i}.${pastedFile.type.split("/")[1] || "png"}`;
            pastedFiles.push(
              new File([pastedFile], fileName, {
                type: pastedFile.type || "application/octet-stream",
              }),
            );
          }
        }
      }

      if (pastedFiles.length > 0) {
        e.preventDefault();
        enqueueFiles(pastedFiles);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [unlockedVault, enqueueFiles]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultMetadata || isUnlocking) return;

    if (!passphrase) {
      setUnlockError("Enter your passphrase.");
      return;
    }

    setIsUnlocking(true);
    setUnlockError(null);
    try {
      const [vault, hash] = await Promise.all([
        unlockDropVault(passphrase, vaultMetadata),
        computeDropAuthHash(passphrase),
      ]);
      setUnlockedVault(vault);
      setAuthHash(hash);
      setPassphrase("");
    } catch {
      setUnlockError("Incorrect passphrase.");
    } finally {
      setIsUnlocking(false);
    }
  };

  const handlePanicLock = () => {
    setUnlockedVault(null);
    setAuthHash(null);
    setText("");
    setSessionDrops([]);
  };

  const submitTextDrop = useCallback(
    async (cleanText: string, existingLocalId?: string) => {
      if (!unlockedVault || !authHash) return;

      const kind: DropDecryptedMeta["kind"] = isLikelyUrl(cleanText)
        ? "link"
        : "text";
      const localId =
        existingLocalId ||
        `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const label =
        cleanText.length > 60 ? `${cleanText.slice(0, 60)}…` : cleanText;

      if (existingLocalId) {
        updateSessionItem(existingLocalId, {
          status: "saving",
          progress: 100,
          error: undefined,
        });
      } else {
        setSessionDrops((prev) => [
          {
            localId,
            label,
            kind,
            hasFile: false,
            status: "saving",
            progress: 100,
            rawText: cleanText,
          },
          ...prev,
        ]);
      }

      try {
        await submitEncryptedTextDrop({
          cleanText,
          kind,
          unlockedVault,
          authHash,
        });
        updateSessionItem(localId, { status: "sent", rawText: undefined });
        toast.success("Encrypted & dropped!");
      } catch (err: any) {
        const msg = err?.message || "Failed to drop note.";
        updateSessionItem(localId, { status: "error", error: msg });
        toast.danger(msg);
      }
    },
    [unlockedVault, authHash, updateSessionItem],
  );

  const handleSubmitTextDrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockedVault || !authHash || isSubmittingText) return;

    const cleanText = text.trim();
    if (!cleanText) return;

    setIsSubmittingText(true);
    setText("");
    try {
      await submitTextDrop(cleanText);
    } finally {
      setIsSubmittingText(false);
    }
  };

  const handleRetryItem = useCallback(
    (item: SessionDropItem) => {
      if (item.file) {
        void uploadSingleFile(item.file, item.localId);
      } else if (item.rawText) {
        void submitTextDrop(item.rawText, item.localId);
      }
    },
    [uploadSingleFile, submitTextDrop],
  );

  const retryableFailedItems = sessionDrops.filter(
    (item) => item.status === "error" && Boolean(item.file || item.rawText),
  );

  const handleRetryAll = useCallback(() => {
    retryableFailedItems.forEach((item) => {
      handleRetryItem(item);
    });
  }, [retryableFailedItems, handleRetryItem]);

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Ambient Radial Glows */}
      <div
        className="pointer-events-none absolute -top-32 right-1/4 h-80 w-80 rounded-full bg-accent/5 blur-[110px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-32 left-1/4 h-80 w-80 rounded-full bg-white/3 blur-[110px]"
        aria-hidden="true"
      />

      <div className="w-full max-w-lg relative z-10 space-y-4">
        {!vaultMetadata && <VaultUnavailableCard />}

        {vaultMetadata && !unlockedVault && (
          <VaultUnlockCard
            passphrase={passphrase}
            showPassphrase={showPassphrase}
            isUnlocking={isUnlocking}
            unlockError={unlockError}
            onPassphraseChange={(val) => {
              setPassphrase(val);
              if (unlockError) setUnlockError(null);
            }}
            onToggleShowPassphrase={() => setShowPassphrase((v) => !v)}
            onSubmit={handleUnlock}
          />
        )}

        {vaultMetadata && unlockedVault && (
          <>
            <DropComposerCard
              text={text}
              isSubmittingText={isSubmittingText}
              onTextChange={setText}
              onSubmitText={handleSubmitTextDrop}
              onEnqueueFiles={enqueueFiles}
              onPanicLock={handlePanicLock}
            />
            <SessionDropsList
              items={sessionDrops}
              retryableCount={retryableFailedItems.length}
              onRetryItem={handleRetryItem}
              onRetryAll={handleRetryAll}
            />
          </>
        )}
      </div>
    </main>
  );
};

export default DropView;
