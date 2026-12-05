"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { LuLock } from "react-icons/lu";

export const VaultUnavailableCard: React.FC = () => {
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
      <div className="mx-2 my-2 p-7 rounded-[22px] bg-neutral-800/40 border border-white/5 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-neutral-300">
          <LuLock className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold font-rethink text-white tracking-tight">
            Drop Vault Unavailable
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 font-inter">
            The vault hasn&apos;t been initialized yet. Create it from the admin
            panel first.
          </p>
        </div>
        <Link
          href="/admin/dropbox"
          className="inline-flex items-center gap-2 rounded-full px-5 py-2 bg-white text-neutral-950 font-semibold text-xs hover:bg-neutral-200 transition-colors"
        >
          Go to Admin Dropbox
        </Link>
      </div>
    </motion.div>
  );
};
