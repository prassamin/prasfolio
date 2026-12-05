"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  LuCheck,
  LuCircleAlert,
  LuFile,
  LuFileText,
  LuImage,
  LuLink,
  LuLoaderCircle,
  LuRotateCw,
} from "react-icons/lu";
import { Tooltip } from "@/components/ui/tooltip";
import type { SessionDropItem } from "../types";

interface SessionDropsListProps {
  items: SessionDropItem[];
  retryableCount: number;
  onRetryItem: (item: SessionDropItem) => void;
  onRetryAll: () => void;
}

export const SessionDropsList: React.FC<SessionDropsListProps> = ({
  items,
  retryableCount,
  onRetryItem,
  onRetryAll,
}) => {
  return (
    <AnimatePresence>
      {items.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          className="rounded-2xl border border-neutral-800/80 bg-neutral-900/50 backdrop-blur-xl p-3.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
              Sent this session
            </p>
            {retryableCount > 1 && (
              <button
                type="button"
                onClick={onRetryAll}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/8 hover:bg-white/15 border border-white/10 text-[11px] font-medium text-white transition-colors cursor-pointer"
              >
                <LuRotateCw className="w-2.5 h-2.5" />
                <span>Retry All ({retryableCount})</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {items.map((item) => {
              const Icon =
                item.kind === "image"
                  ? LuImage
                  : item.kind === "link"
                    ? LuLink
                    : item.hasFile
                      ? LuFile
                      : LuFileText;
              const isActive =
                item.status !== "sent" && item.status !== "error";

              const statusText =
                item.status === "encrypting"
                  ? "Encrypting..."
                  : item.status === "authorizing"
                    ? "Authorizing..."
                    : item.status === "uploading"
                      ? `${item.progress}%`
                      : item.status === "saving"
                        ? "Saving..."
                        : item.status === "error"
                          ? "Failed"
                          : "Sent";

              return (
                <div
                  key={item.localId}
                  className="px-3 py-2 rounded-xl bg-white/3 border border-white/5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                      <span className="text-neutral-200 truncate">
                        {item.label}
                      </span>
                    </div>

                    {item.status === "sent" ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 shrink-0">
                        <LuCheck className="w-3 h-3" />
                        <span>Sent</span>
                      </span>
                    ) : item.status === "error" ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <Tooltip
                          content={item.error || "Upload failed"}
                          placement="top"
                          noDelay
                        >
                          <span className="inline-flex items-center gap-1 text-[11px] text-red-400">
                            <LuCircleAlert className="w-3 h-3" />
                            <span>Failed</span>
                          </span>
                        </Tooltip>
                        {(item.file || item.rawText) && (
                          <button
                            type="button"
                            onClick={() => onRetryItem(item)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/8 hover:bg-white/15 border border-white/10 text-[11px] font-medium text-white transition-colors cursor-pointer"
                          >
                            <LuRotateCw className="w-2.5 h-2.5" />
                            <span>Retry</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-neutral-300 shrink-0">
                        <LuLoaderCircle className="w-3 h-3 animate-spin" />
                        <span>{statusText}</span>
                      </span>
                    )}
                  </div>

                  {isActive && (
                    <div className="h-1 w-full rounded-full bg-white/8 overflow-hidden">
                      <div
                        className="h-full bg-white transition-all duration-150"
                        style={{
                          width: `${item.status === "uploading" ? item.progress : item.status === "saving" ? 100 : 12}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
