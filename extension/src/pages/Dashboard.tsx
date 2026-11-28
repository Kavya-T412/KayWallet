import React, { useState } from "react";
import {
  Copy,
  Check,
  ExternalLink,
  Send,
  ArrowDownLeft,
  Layers,
  ShieldCheck,
  Coins,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { shortenAddress, formatBalance } from "../utils/format";
import { NetworkConfig } from "../services/storageService";

interface DashboardProps {
  account: {
    address: string;
    ownerAddress: string;
    name: string;
  };
  network: NetworkConfig;
  ethBalance: bigint;
  tokenBalances: { symbol: string; balance: string; address: string; decimals: number }[];
  isDeployed: boolean;
  onRefresh: () => void;
  onSend: () => void;
  onReceive: () => void;
  onBatchSend: () => void;
  onSecurity: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  account,
  network,
  ethBalance,
  tokenBalances,
  isDeployed,
  onRefresh,
  onSend,
  onReceive,
  onBatchSend,
  onSecurity,
}) => {
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(account.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRefreshClick = async () => {
    setRefreshing(true);
    await onRefresh();
    setTimeout(() => setRefreshing(false), 500);
  };

  return (
    <div className="flex flex-col gap-4 p-4 pb-16">
      {/* Smart Account Card */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-card to-card/70 border border-border/80 p-4 shadow-lg">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-xs text-foreground">{account.name}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-medium ${
                isDeployed
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
                  : "bg-amber-500/15 text-amber-400 border border-amber-500/20"
              }`}
            >
              {isDeployed ? "Deployed" : "Counterfactual"}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={handleRefreshClick}
              className="p-1 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-all"
              title="Refresh balances"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-primary" : ""}`} />
            </button>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground text-[11px] font-mono transition-all"
              title="Copy Smart Account address"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{shortenAddress(account.address)}</span>
            </button>
          </div>
        </div>

        {/* Balance Display */}
        <div className="my-2">
          <div className="text-3xl font-extrabold tracking-tight text-foreground flex items-baseline gap-1.5">
            <span>{formatBalance(ethBalance, 4)}</span>
            <span className="text-sm font-semibold text-primary">{network.nativeCurrency.symbol}</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            ERC-4337 Smart Account
          </p>
        </div>

        {!isDeployed && (
          <div className="mt-3 p-2 rounded-xl bg-secondary/50 border border-border/50 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-[10px] text-muted-foreground leading-tight">
              Pre-computed address. Deploys automatically on your first on-chain transaction.
            </span>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={onSend}
          className="flex flex-col items-center justify-center gap-1.5 py-3 rounded-xl bg-card hover:bg-secondary/70 border border-border text-foreground transition-all active:scale-[0.97]"
        >
          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            <Send className="w-4 h-4" />
          </div>
          <span className="text-xs font-semibold">Send</span>
        </button>

        <button
          onClick={onReceive}
          className="flex flex-col items-center justify-center gap-1.5 py-3 rounded-xl bg-card hover:bg-secondary/70 border border-border text-foreground transition-all active:scale-[0.97]"
        >
          <div className="w-8 h-8 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
            <ArrowDownLeft className="w-4 h-4" />
          </div>
          <span className="text-xs font-semibold">Receive</span>
        </button>

        <button
          onClick={onBatchSend}
          className="flex flex-col items-center justify-center gap-1.5 py-3 rounded-xl bg-card hover:bg-secondary/70 border border-border text-foreground transition-all active:scale-[0.97]"
        >
          <div className="w-8 h-8 rounded-full bg-purple-500/10 text-purple-400 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <span className="text-xs font-semibold">Batch</span>
        </button>
      </div>

      {/* Assets List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground px-1">
          <span>Assets</span>
          <span>Balance</span>
        </div>

        <div className="space-y-1.5">
          {/* Native ETH */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-card border border-border/70 hover:border-border transition-all">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs">
                Ξ
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground">{network.nativeCurrency.name}</p>
                <p className="text-[10px] text-muted-foreground">{network.nativeCurrency.symbol}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold text-foreground">{formatBalance(ethBalance, 4)}</p>
              <p className="text-[10px] text-muted-foreground">{network.nativeCurrency.symbol}</p>
            </div>
          </div>

          {/* ERC-20 Tokens */}
          {tokenBalances.map((token) => (
            <div
              key={token.address}
              className="flex items-center justify-between p-3 rounded-xl bg-card border border-border/70 hover:border-border transition-all"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-xs">
                  <Coins className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">{token.symbol}</p>
                  <p className="text-[10px] font-mono text-muted-foreground">{shortenAddress(token.address)}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-foreground">{token.balance}</p>
                <p className="text-[10px] text-muted-foreground">{token.symbol}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
