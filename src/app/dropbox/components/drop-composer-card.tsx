"use client";

import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@heroui/react";
import { LuLoaderCircle, LuLock, LuSend, LuUpload } from "react-icons/lu";

interface DropComposerCardProps {
  text: string;
  isSubmittingText: boolean;
  onTextChange: (value: string) => void;
  onSubmitText: (e: React.FormEvent) => void;
  onEnqueueFiles: (files: FileList | File[]) => void;
  onPanicLock: () => void;
}

export const DropComposerCard: React.FC<DropComposerCardProps> = ({
  text,
  isSubmittingText,
  onTextChange,
  onSubmitText,
  onEnqueueFiles,
  onPanicLock,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="relative rounded-[28px] border border-neutral-800 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden"
    >
      <div
        className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
        aria-hidden="true"
      />

      {/* Top Window Bar */}
      <div className="flex items-center justify-between px-5 pt-3 pb-2 select-none">
        <div className="flex items-center gap-2 text-xs font-medium text-neutral-300">
          Encrypted Drop
        </div>

        <button
          type="button"
          onClick={onPanicLock}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/8 text-neutral-300 hover:text-white hover:bg-white/10 text-[11px] font-medium transition-colors cursor-pointer"
        >
          <LuLock className="w-3 h-3" />
          <span>Lock</span>
        </button>
      </div>

      {/* Inner Inset Card */}
      <div className="mx-2 mb-2 p-4 sm:p-5 rounded-[22px] bg-neutral-800/45 border border-white/5 space-y-4">
        {/* Concurrent Auto-Upload Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              onEnqueueFiles(e.dataTransfer.files);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "rounded-2xl border border-dashed p-5 transition-all cursor-pointer",
            isDragging
              ? "border-accent bg-accent/10"
              : "border-white/12 bg-black/20 hover:border-white/25 hover:bg-black/25",
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = e.target.files ? Array.from(e.target.files) : [];
              e.target.value = "";
              if (files.length) onEnqueueFiles(files);
            }}
          />

          <div className="flex flex-col items-center justify-center gap-1.5 py-2 text-center">
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/8 text-neutral-300 mb-1">
              <LuUpload className="w-4 h-4" />
            </div>
            <p className="text-xs sm:text-sm text-neutral-300">
              Drop files to auto-upload,{" "}
              <span className="text-white underline underline-offset-2">
                browse
              </span>
              , or paste{" "}
              <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-neutral-300">
                Ctrl+V
              </kbd>
            </p>
            <p className="text-[11px] text-neutral-500">
              Multiple files supported • Encrypted locally • Max 500 MB
            </p>
          </div>
        </div>

        {/* Text / Link Drop Form */}
        <form onSubmit={onSubmitText} className="space-y-3">
          <textarea
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                onSubmitText(e);
              }
            }}
            placeholder="Or type / paste a note, link, or code snippet..."
            rows={3}
            disabled={isSubmittingText}
            className="w-full rounded-xl border border-white/6 bg-black/25 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 outline-none transition-colors focus:border-white/25 resize-y min-h-22 disabled:opacity-60"
          />

          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-neutral-500 hidden sm:inline">
              Press <kbd className="text-neutral-400">Ctrl+Enter</kbd> to drop
              text
            </span>

            <button
              type="submit"
              disabled={isSubmittingText || !text.trim()}
              className="ml-auto rounded-full px-6 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
            >
              {isSubmittingText ? (
                <>
                  <LuLoaderCircle className="size-3.5 animate-spin" />
                  <span>Dropping...</span>
                </>
              ) : (
                <>
                  <LuSend className="size-3.5" />
                  <span>Drop Text</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </motion.div>
  );
};
