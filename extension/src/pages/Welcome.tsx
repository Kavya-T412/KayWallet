import React from "react";
import { Plus, ArrowDownToLine, Shield, Zap, Lock, Sparkles } from "lucide-react";

interface WelcomeProps {
  onCreateNew: () => void;
  onImport: () => void;
}

export const Welcome: React.FC<WelcomeProps> = ({ onCreateNew, onImport }) => {
  return (
    <div className="flex flex-col items-center justify-between h-full p-6 text-center select-none bg-gradient-to-b from-[#1E1A54] via-[#221D5E] to-[#161244] text-white">
      {/* Decorative ambient gradients */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-64 bg-[#FF653F]/10 blur-3xl pointer-events-none rounded-full" />
      <div className="absolute bottom-0 right-0 w-48 h-48 bg-[#FFC85C]/10 blur-2xl pointer-events-none rounded-full" />

      <div className="flex flex-col items-center mt-6 relative z-10">
        {/* Round Logo with glowing border */}
        <div className="relative mb-5 group">
          <div className="w-24 h-24 rounded-full overflow-hidden p-1 shadow-2xl shadow-[#FF653F]/30 flex items-center justify-center border-2 border-[#FF653F] bg-white/5 backdrop-blur-sm transition-transform duration-300 group-hover:scale-105">
            <img
              src="/logo.jpg"
              alt="KayWallet Logo"
              className="w-full h-full object-cover rounded-full"
            />
          </div>
        </div>

        <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-1.5">
          <span>KayWallet</span>
        </h1>
        <p className="text-xs text-white/70 mt-2 max-w-[280px] leading-relaxed">
          Smart Contract Wallet on Ethereum Sepolia with Account Abstraction & 10 KAY Welcome Rewards.
        </p>

        {/* Feature Badges */}
        <div className="grid grid-cols-2 gap-2 mt-5 w-full max-w-[300px]">
          <div className="flex items-center gap-1.5 p-2 rounded-xl bg-[#2A2482]/60 border border-[#3730AA] text-left">
            <Shield className="w-3.5 h-3.5 text-[#FFC85C] shrink-0" />
            <span className="text-[11px] font-semibold text-white/90">Non-Custodial</span>
          </div>
          <div className="flex items-center gap-1.5 p-2 rounded-xl bg-[#2A2482]/60 border border-[#3730AA] text-left">
            <Zap className="w-3.5 h-3.5 text-[#FF653F] shrink-0" />
            <span className="text-[11px] font-semibold text-white/90">Sepolia Network</span>
          </div>
          <div className="flex items-center gap-1.5 p-2 rounded-xl bg-[#2A2482]/60 border border-[#3730AA] text-left">
            <Sparkles className="w-3.5 h-3.5 text-[#FFC85C] shrink-0" />
            <span className="text-[11px] font-semibold text-white/90">10 KAY Reward</span>
          </div>
          <div className="flex items-center gap-1.5 p-2 rounded-xl bg-[#2A2482]/60 border border-[#3730AA] text-left">
            <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-[11px] font-semibold text-white/90">AES-256 Vault</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="w-full space-y-2.5 mb-2 relative z-10">
        <button
          onClick={onCreateNew}
          className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#FF653F] to-[#E8542F] hover:opacity-95 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF653F]/25 transition-all active:scale-[0.98]"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Create New Smart Wallet
        </button>

        <button
          onClick={onImport}
          className="w-full py-3 px-4 rounded-2xl bg-[#221D5E] hover:bg-[#2A2482] text-white font-semibold text-sm flex items-center justify-center gap-2 border border-[#3730AA] transition-all active:scale-[0.98]"
        >
          <ArrowDownToLine className="w-4 h-4 text-[#FFC85C]" />
          Import Existing Wallet
        </button>
      </div>
    </div>
  );
};
