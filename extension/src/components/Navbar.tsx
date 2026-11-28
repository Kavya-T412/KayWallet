import React from "react";
import { Lock, ShieldCheck, Globe, ChevronDown } from "lucide-react";
import { shortenAddress } from "../utils/format";
import { NetworkConfig } from "../services/storageService";

interface NavbarProps {
  network: NetworkConfig;
  account: { address: string; name: string } | null;
  onLock: () => void;
  onOpenNetworks: () => void;
  onOpenAccounts: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  network,
  account,
  onLock,
  onOpenNetworks,
  onOpenAccounts,
}) => {
  return (
    <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/60 backdrop-blur sticky top-0 z-50">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-primary/20 border border-primary/40 flex items-center justify-center font-bold text-primary text-sm shadow-inner">
          K
        </div>
        <button
          onClick={onOpenNetworks}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary/80 hover:bg-secondary text-xs font-medium text-foreground transition-all border border-border/50"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="max-w-[100px] truncate">{network.name}</span>
          <ChevronDown className="w-3 h-3 text-muted-foreground" />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        {account && (
          <button
            onClick={onOpenAccounts}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 hover:bg-muted text-xs font-mono text-muted-foreground hover:text-foreground transition-all"
            title="Switch or view accounts"
          >
            <span>{shortenAddress(account.address)}</span>
            <ChevronDown className="w-3 h-3 text-muted-foreground" />
          </button>
        )}

        <button
          onClick={onLock}
          className="p-1.5 rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-all"
          title="Lock wallet"
        >
          <Lock className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
