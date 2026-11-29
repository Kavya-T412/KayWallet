import React from "react";
import { Lock, ChevronDown } from "lucide-react";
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
    <header className="flex items-center justify-between px-4 py-3 border-b border-[#3730AA] bg-[#1E1A54] sticky top-0 z-50">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-full overflow-hidden shadow-sm border border-white/20 bg-white/5 flex items-center justify-center shrink-0">
          <img
            src="/logo.jpg"
            alt="KayWallet"
            className="w-full h-full object-cover rounded-full"
          />
        </div>
        <button
          onClick={onOpenNetworks}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#2A2482] hover:bg-[#3730AA] text-xs font-semibold text-white transition-all border border-[#FF653F]/30 shadow-sm"
          title="Ethereum Sepolia Network Details"
        >
          <span className="max-w-[120px] truncate">{network.name}</span>
          <ChevronDown className="w-3 h-3 text-white/70" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        {account && (
          <button
            onClick={onOpenAccounts}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#3730AA] hover:bg-[#4338CA] text-xs font-mono text-white transition-all border border-white/10"
            title="Switch accounts"
          >
            <span>{shortenAddress(account.address)}</span>
            <ChevronDown className="w-3 h-3 text-white/70" />
          </button>
        )}

        <button
          onClick={onLock}
          className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-all"
          title="Lock wallet"
        >
          <Lock className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
