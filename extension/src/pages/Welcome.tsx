import React from "react";
import { ShieldCheck, Plus, ArrowDownToLine, Zap } from "lucide-react";

interface WelcomeProps {
  onCreateNew: () => void;
  onImport: () => void;
}

export const Welcome: React.FC<WelcomeProps> = ({ onCreateNew, onImport }) => {
  return (
    <div className="flex flex-col items-center justify-between h-full p-6 text-center select-none">
      <div className="flex flex-col items-center mt-8">
        <div className="relative mb-6">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-primary to-blue-400 p-0.5 shadow-xl shadow-primary/20">
            <div className="w-full h-full bg-background rounded-2xl flex items-center justify-center">
              <Zap className="w-10 h-10 text-primary animate-pulse" />
            </div>
          </div>
          <span className="absolute -bottom-1 -right-1 px-2 py-0.5 rounded-full bg-primary text-[10px] font-bold text-primary-foreground tracking-wide uppercase">
            ERC-4337
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground">KayWallet</h1>
        <p className="text-xs text-muted-foreground mt-2 max-w-[260px] leading-relaxed">
          Production-grade Account Abstraction smart contract wallet for Ethereum.
        </p>

        <div className="flex flex-wrap justify-center gap-1.5 mt-4">
          <span className="px-2 py-0.5 rounded-md bg-secondary text-[10px] text-muted-foreground">
            Non-custodial
          </span>
          <span className="px-2 py-0.5 rounded-md bg-secondary text-[10px] text-muted-foreground">
            Social Recovery
          </span>
          <span className="px-2 py-0.5 rounded-md bg-secondary text-[10px] text-muted-foreground">
            Spending Limits
          </span>
          <span className="px-2 py-0.5 rounded-md bg-secondary text-[10px] text-muted-foreground">
            Batching
          </span>
        </div>
      </div>

      <div className="w-full space-y-3 mb-4">
        <button
          onClick={onCreateNew}
          className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-primary/20 transition-all active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          Create New Smart Wallet
        </button>

        <button
          onClick={onImport}
          className="w-full py-3 px-4 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground font-medium text-sm flex items-center justify-center gap-2 border border-border/80 transition-all active:scale-[0.98]"
        >
          <ArrowDownToLine className="w-4 h-4 text-muted-foreground" />
          Import Existing Wallet
        </button>
      </div>
    </div>
  );
};
