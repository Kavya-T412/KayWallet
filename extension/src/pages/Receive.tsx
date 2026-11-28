import React, { useState } from "react";
import { ArrowLeft, Copy, Check, QrCode, AlertTriangle, ExternalLink } from "lucide-react";
import { NetworkConfig } from "../services/storageService";

interface ReceiveProps {
  account: { address: string; name: string };
  network: NetworkConfig;
  isDeployed: boolean;
  onBack: () => void;
}

export const Receive: React.FC<ReceiveProps> = ({ account, network, isDeployed, onBack }) => {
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
          <button onClick={onBack} className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-foreground">Receive Assets</h2>
        </div>

        <div className="flex flex-col items-center p-6 rounded-2xl bg-card border border-border text-center">
          {/* Simulated QR Code display */}
          <div className="w-44 h-44 rounded-xl bg-white p-3 flex flex-col items-center justify-center shadow-md mb-4">
            <QrCode className="w-36 h-36 text-black" />
          </div>

          <p className="text-xs font-semibold text-foreground mb-1">{account.name}</p>
          <p className="text-xs font-mono text-muted-foreground break-all px-2 select-all mb-4">
            {account.address}
          </p>

          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 py-2 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-sm transition-all"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? "Address Copied!" : "Copy Address"}</span>
          </button>
        </div>

        {!isDeployed && (
          <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-start gap-2 text-xs">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <p className="leading-relaxed">
              This counterfactual smart account address is ready to receive native ETH and ERC-20 tokens immediately. The contract wallet will be deployed on-chain on your first outgoing transaction.
            </p>
          </div>
        )}
      </div>

      {network.explorerUrl && (
        <a
          href={`${network.explorerUrl}/address/${account.address}`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-all py-2"
        >
          <span>View on Explorer</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  );
};
