"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  LuEye,
  LuEyeOff,
  LuLoaderCircle,
  LuLock,
  LuShieldCheck,
} from "react-icons/lu";

interface VaultUnlockCardProps {
  passphrase: string;
  showPassphrase: boolean;
  isUnlocking: boolean;
  unlockError: string | null;
  onPassphraseChange: (value: string) => void;
  onToggleShowPassphrase: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const VaultUnlockCard: React.FC<VaultUnlockCardProps> = ({
  passphrase,
  showPassphrase,
  isUnlocking,
  unlockError,
  onPassphraseChange,
  onToggleShowPassphrase,
  onSubmit,
}) => {
  const [hostname, setHostname] = useState("");

  useEffect(() => {
    setHostname(window.location.hostname);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="relative rounded-[28px] border border-neutral-800 bg-neutral-900/75 backdrop-blur-2xl shadow-2xl overflow-hidden"
    >
      <div
        className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,rgba(0,0,0,0)_5%,rgba(255,255,255,0.35)_35%,rgb(255,255,255)_50%,rgba(255,255,255,0.35)_65%,rgba(0,0,0,0)_95%)] pointer-events-none"
        aria-hidden="true"
      />

      {/* Top Bar */}
      <div className="flex items-center justify-between px-5 pt-3.5 pb-2 select-none">
        <span className="text-[11px] font-medium text-neutral-400 font-inter flex items-center gap-1.5">
          <LuLock className="w-3 h-3 text-neutral-500" />
          <span>{hostname ? `${hostname}/dropbox` : "/dropbox"}</span>
        </span>
        <span className="text-[11px] text-neutral-500">
          End-to-end encrypted
        </span>
      </div>

      {/* Inner Inset Card */}
      <form
        onSubmit={onSubmit}
        className="mx-2 mb-2 p-5 sm:p-6 rounded-[22px] bg-neutral-800/45 border border-white/5 space-y-5"
      >
        <div className="space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-bold font-rethink text-white tracking-tight">
            Encrypted Drop
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 font-inter leading-relaxed">
            Enter your passphrase to drop notes, links, or files securely without
            signing in.
          </p>
        </div>

        <div className="space-y-2">
          <div className="relative">
            <input
              type={showPassphrase ? "text" : "password"}
              value={passphrase}
              onChange={(e) => onPassphraseChange(e.target.value)}
              placeholder="Enter vault passphrase"
              autoComplete="current-password"
              autoFocus
              className="h-11 w-full rounded-xl border border-white/8 bg-black/30 px-4 pr-11 text-sm text-white placeholder:text-neutral-500 outline-none transition-all focus:border-white/25"
            />
            <button
              type="button"
              onClick={onToggleShowPassphrase}
              aria-label={showPassphrase ? "Hide passphrase" : "Show passphrase"}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-white cursor-pointer"
            >
              {showPassphrase ? (
                <LuEyeOff className="w-4 h-4" />
              ) : (
                <LuEye className="w-4 h-4" />
              )}
            </button>
          </div>

          {unlockError && <p className="text-xs text-red-400">{unlockError}</p>}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={isUnlocking}
            className="w-full sm:w-auto rounded-full px-7 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-md active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 bg-white hover:bg-neutral-200 text-neutral-950 shadow-white/10"
          >
            {isUnlocking ? (
              <>
                <LuLoaderCircle className="size-4 animate-spin" />
                <span>Unlocking...</span>
              </>
            ) : (
              <>
                <LuShieldCheck className="size-4" />
                <span>Unlock</span>
              </>
            )}
          </button>
        </div>
      </form>
    </motion.div>
  );
};
