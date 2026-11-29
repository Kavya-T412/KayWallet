import React, { useState } from "react";
import { ArrowLeft, Copy, Check, QrCode, ExternalLink, ShieldCheck } from "lucide-react";
import { NetworkConfig } from "../services/storageService";

interface ReceiveProps {
  account: { address: string; name: string };
  network: NetworkConfig;
  onBack: () => void;
}

export const Receive: React.FC<ReceiveProps> = ({ account, network, onBack }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(account.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full p-4 justify-between">
      <div>
        <div className="flex items-center gap-2 mb-4">
          <button onClick={onBack} className="p-1 rounded-lg hover:bg-white/10 text-white/70 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-white">Receive Assets</h2>
        </div>

        <div className="flex flex-col items-center p-6 rounded-2xl bg-[#221D5E] border border-[#3730AA] text-center">
          {/* QR Code Container */}
          <div className="w-40 h-40 rounded-2xl bg-white p-3 flex flex-col items-center justify-center shadow-lg mb-4">
            <QrCode className="w-32 h-32 text-black" />
          </div>

          <p className="text-xs font-bold text-white mb-1">{account.name}</p>
          <p className="text-xs font-mono text-[#FFC85C] break-all px-2 select-all mb-4">
            {account.address}
          </p>

          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 py-2.5 px-5 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] text-white text-xs font-bold shadow-md shadow-[#FF653F]/20 transition-all active:scale-95"
          >
            {copied ? <Check className="w-4 h-4 text-[#FFC85C]" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? "Address Copied!" : "Copy Address"}</span>
          </button>
        </div>

        <div className="mt-4 p-3 rounded-2xl bg-[#221D5E]/70 border border-[#3730AA] text-xs text-white/80 space-y-1">
          <div className="flex items-center gap-1.5 text-[#FFC85C] font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>Supported Network</span>
          </div>
          <p className="text-[11px] text-white/70 leading-relaxed">
            Send only {network.name} assets (Sepolia ETH for gas, KAY, or compatible ERC-20 tokens) to this address.
          </p>
        </div>
      </div>

      {network.explorerUrl && (
        <a
          href={`${network.explorerUrl}/address/${account.address}`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-1.5 text-xs text-[#FFC85C] hover:underline transition-all py-2"
        >
          <span>View on Sepolia Etherscan</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  );
};
