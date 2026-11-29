import React, { useState, useEffect } from "react";
import {
  Copy,
  Check,
  ExternalLink,
  Send,
  ArrowDownLeft,
  ArrowLeftRight,
  Plus,
  RefreshCw,
  Gift,
  Coins,
  Sparkles,
  AlertCircle,
  Loader2,
  Trash2,
  Pencil,
  X,
  Droplets,
} from "lucide-react";
import { shortenAddress, formatBalance } from "../utils/format";
import { NetworkConfig, StoredTransaction } from "../services/storageService";

export interface TokenItem {
  symbol: string;
  name: string;
  balance: string;
  address: string;
  decimals: number;
  isCustom?: boolean;
}

interface DashboardProps {
  account: {
    address: string;
    ownerAddress: string;
    smartAccountAddress?: string;
    name: string;
    index?: number;
  };
  network: NetworkConfig;
  ethBalance: bigint;
  tokens: TokenItem[];
  recentTransactions: StoredTransaction[];
  rewardStatus: "unclaimed" | "verifying" | "verified" | "processing" | "received" | "failed";
  rewardTxHash?: string;
  onRefresh: () => void;
  onSend: (defaultToken?: string) => void;
  onReceive: () => void;
  onSwap: () => void;
  onAddToken: () => void;
  onRemoveToken: (tokenAddress: string) => void;
  onClaimReward: () => Promise<void>;
  onOpenTransactionDetails: (tx: StoredTransaction) => void;
  onRenameAccount?: (index: number, newName: string, address?: string) => Promise<void>;
  onOpenFaucet?: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  account,
  network,
  ethBalance,
  tokens,
  recentTransactions,
  rewardStatus,
  rewardTxHash,
  onRefresh,
  onSend,
  onReceive,
  onSwap,
  onAddToken,
  onRemoveToken,
  onClaimReward,
  onOpenTransactionDetails,
  onRenameAccount,
  onOpenFaucet,
}) => {
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editName, setEditName] = useState(account.name);
  const [showFaucetModal, setShowFaucetModal] = useState(false);

  useEffect(() => {
    setEditName(account.name);
  }, [account.name]);

  const handleSaveName = async () => {
    const trimmed = editName.trim();
    if (!trimmed || trimmed === account.name) {
      setIsEditingName(false);
      return;
    }
    if (onRenameAccount) {
      await onRenameAccount(account.index ?? 0, trimmed, account.address);
    }
    setIsEditingName(false);
  };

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

  const handleClaimClick = async () => {
    if (ethBalance < 100000000000000n) { // Less than 0.0001 ETH
      alert("Minimum balance of Sepolia ETH required to cover on-chain gas fees. Please deposit or faucet Sepolia ETH to your wallet address before claiming rewards.");
      return;
    }

    setClaiming(true);
    try {
      await onClaimReward();
    } finally {
      setClaiming(false);
    }
  };

  const kayToken = tokens.find((t) => t.symbol === "KAY");
  const customTokens = tokens.filter((t) => t.symbol !== "KAY");

  return (
    <div className="flex flex-col gap-3.5 p-4 pb-20 overflow-y-auto">
      {/* 1. SMART ACCOUNT CARD WITH #3730AA BASE */}
      <div className="relative overflow-hidden rounded-2xl bg-[#3730AA] p-4 text-white shadow-xl shadow-[#3730AA]/30 border border-[#4338CA]">
        {/* Subtle decorative glow */}
        <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-[#FF653F]/20 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-8 -left-8 w-28 h-28 rounded-full bg-[#FFC85C]/20 blur-xl pointer-events-none" />

        <div className="flex items-center justify-between relative z-10 mb-2">
          <div className="flex items-center gap-1.5">
            {isEditingName ? (
              <div className="flex items-center gap-1 bg-[#221D5E] px-2 py-0.5 rounded-lg border border-[#FF653F]/50 shadow-sm">
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="bg-transparent text-xs font-bold text-white outline-none w-24"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveName();
                    if (e.key === "Escape") setIsEditingName(false);
                  }}
                />
                <button
                  onClick={handleSaveName}
                  className="p-0.5 text-emerald-400 hover:text-emerald-300"
                  title="Save name"
                >
                  <Check className="w-3 h-3" />
                </button>
                <button
                  onClick={() => setIsEditingName(false)}
                  className="p-0.5 text-white/50 hover:text-white"
                  title="Cancel"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <span className="font-bold text-xs tracking-wide">{account.name}</span>
                <button
                  onClick={() => {
                    setEditName(account.name);
                    setIsEditingName(true);
                  }}
                  className="p-0.5 text-white/60 hover:text-white transition-all"
                  title="Rename account"
                >
                  <Pencil className="w-2.5 h-2.5" />
                </button>
              </div>
            )}
            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[#FFC85C] text-[10px] font-semibold border border-[#FFC85C]/30">
              Sepolia
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={handleRefreshClick}
              className="p-1 rounded-md hover:bg-white/10 text-white/80 hover:text-white transition-all"
              title="Refresh balances"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-[#FFC85C]" : ""}`} />
            </button>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-white/10 text-white/80 hover:text-white text-[11px] font-mono transition-all border border-white/10"
              title="Copy Wallet address (Receives ETH & KAY)"
            >
              {copied ? <Check className="w-3 h-3 text-[#FFC85C]" /> : <Copy className="w-3 h-3" />}
              <span>{shortenAddress(account.address)}</span>
            </button>
          </div>
        </div>

        {/* Primary Portfolio Balance */}
        <div className="relative z-10 my-2">
          <div className="text-3xl font-black tracking-tight text-white flex items-baseline gap-1.5">
            <span>{formatBalance(ethBalance, 4)}</span>
            <span className="text-sm font-bold text-[#FFC85C]">{network.nativeCurrency.symbol}</span>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-white/80 font-medium">
              KAY Balance: <strong className="text-[#FFC85C] font-bold">{kayToken ? kayToken.balance : "0.0"} KAY</strong>
            </span>
          </div>
        </div>
      </div>

      {/* 2. WELCOME REWARD CARD – 10 KAY (Section 4 Requirements) */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#2A2482] to-[#3730AA] border border-[#FFC85C]/40 shadow-md">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-1.5">
            <div className="w-6 h-6 rounded-lg bg-[#FFC85C]/20 text-[#FFC85C] flex items-center justify-center">
              <Gift className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-bold text-white">Welcome Reward – 10 KAY</span>
          </div>

          {rewardStatus === "received" ? (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
              Reward Received
            </span>
          ) : rewardStatus === "processing" ? (
            <span className="px-2 py-0.5 rounded-full bg-[#FF653F]/20 text-[#FF653F] text-[10px] font-bold flex items-center gap-1">
              <Loader2 className="w-2.5 h-2.5 animate-spin" /> Processing
            </span>
          ) : rewardStatus === "verifying" ? (
            <span className="px-2 py-0.5 rounded-full bg-[#FFC85C]/20 text-[#FFC85C] text-[10px] font-bold">
              Verification Pending
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/80 text-[10px] font-semibold">
              Eligible
            </span>
          )}
        </div>

        {rewardStatus === "received" ? (
          <div className="text-[11px] text-white/80 mt-1">
            <p>10 KAY reward credited to your smart account on Sepolia!</p>
            {rewardTxHash && (
              <a
                href={`${network.explorerUrl}/tx/${rewardTxHash}`}
                target="_blank"
                rel="noreferrer"
                className="text-[#FFC85C] hover:underline flex items-center gap-1 font-mono text-[10px] mt-1"
              >
                <span>Tx: {shortenAddress(rewardTxHash, 5)}</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )}
          </div>
        ) : (
          <div className="mt-2 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-white/80">
                Claim 10 free KAY tokens on Ethereum Sepolia for your new KayWallet account.
              </p>
              <button
                onClick={handleClaimClick}
                disabled={claiming || rewardStatus === "processing"}
                className="px-3.5 py-1.5 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] disabled:opacity-50 text-white text-xs font-bold transition-all shadow-md active:scale-95 shrink-0 ml-2"
              >
                {claiming || rewardStatus === "processing" ? "Claiming..." : "Claim 10 KAY"}
              </button>
            </div>
            {/* Minimum Balance Gas Requirement notice */}
            <div className="p-2.5 rounded-xl bg-[#FFC85C]/10 border border-[#FFC85C]/30 flex flex-col gap-1.5 text-[10px] text-[#FFC85C] leading-tight">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#FFC85C]" />
                <div>
                  <span className="font-bold">Gas Requirement: </span>
                  <span className="text-white/80">Maintain a minimum balance of Sepolia ETH (e.g. ~0.001 ETH) in your account to cover transaction gas fees when claiming rewards.</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFaucetModal(true)}
                className="self-start text-[#FFC85C] hover:text-white underline font-bold flex items-center gap-1 ml-5 transition-all"
              >
                <Droplets className="w-3 h-3" />
                <span>Get Free Sepolia ETH from Faucet →</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. PRIMARY ACTION BUTTONS: SEND, RECEIVE, FAUCET, SWAP */}
      <div className="grid grid-cols-4 gap-2">
        {/* Send Button (#FF653F Primary Color) */}
        <button
          onClick={() => onSend()}
          className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-2xl bg-[#FF653F] hover:bg-[#E8542F] text-white font-bold text-xs shadow-md shadow-[#FF653F]/20 transition-all active:scale-95"
        >
          <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
            <Send className="w-3 h-3 text-white" />
          </div>
          <span>Send</span>
        </button>

        {/* Receive Button */}
        <button
          onClick={onReceive}
          className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-2xl bg-[#221D5E] hover:bg-[#2A2482] text-white font-semibold text-xs border border-[#4338CA] transition-all active:scale-95"
        >
          <div className="w-6 h-6 rounded-full bg-[#FFC85C]/20 flex items-center justify-center text-[#FFC85C]">
            <ArrowDownLeft className="w-3 h-3" />
          </div>
          <span>Receive</span>
        </button>

        {/* Faucet Button */}
        <button
          onClick={() => setShowFaucetModal(true)}
          className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-2xl bg-[#221D5E] hover:bg-[#2A2482] text-white font-semibold text-xs border border-[#4338CA] transition-all active:scale-95"
          title="Get free Sepolia testnet ETH from faucets"
        >
          <div className="w-6 h-6 rounded-full bg-cyan-400/20 flex items-center justify-center text-cyan-300">
            <Droplets className="w-3 h-3" />
          </div>
          <span>Faucet</span>
        </button>

        {/* Swap Button: Opens KaySwap in new tab */}
        <button
          onClick={onSwap}
          className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-2xl bg-[#221D5E] hover:bg-[#2A2482] text-white font-semibold text-xs border border-[#4338CA] transition-all active:scale-95"
          title="Open KaySwap (https://kayswapp.netlify.app/)"
        >
          <div className="w-6 h-6 rounded-full bg-emerald-400/20 flex items-center justify-center text-emerald-300">
            <ArrowLeftRight className="w-3 h-3" />
          </div>
          <span>Swap</span>
        </button>
      </div>

      {/* 4. ASSET LIST & ADD TOKEN */}
      <div className="space-y-2 mt-1">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-bold text-white/90">Tokens</span>
          <button
            onClick={onAddToken}
            className="flex items-center gap-1 text-[11px] font-semibold text-[#FFC85C] hover:underline"
          >
            <Plus className="w-3 h-3" />
            <span>Add Token</span>
          </button>
        </div>

        <div className="space-y-2">
          {/* Sepolia ETH */}
          <div
            onClick={() => onSend("ETH")}
            className="flex items-center justify-between p-3 rounded-2xl bg-[#221D5E] border border-[#3730AA] hover:border-[#FF653F]/40 cursor-pointer transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[#3730AA] text-[#FFC85C] flex items-center justify-center font-bold text-sm">
                Ξ
              </div>
              <div>
                <p className="text-xs font-bold text-white">Sepolia ETH</p>
                <p className="text-[10px] text-white/60">Ethereum Sepolia</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-extrabold text-white">{formatBalance(ethBalance, 4)}</p>
              <p className="text-[10px] text-[#FFC85C] font-semibold">ETH</p>
            </div>
          </div>

          {/* KavToken (KAY) */}
          <div
            onClick={() => onSend(kayToken?.address)}
            className="flex items-center justify-between p-3 rounded-2xl bg-[#221D5E] border border-[#3730AA] hover:border-[#FF653F]/40 cursor-pointer transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full overflow-hidden p-0.5 flex items-center justify-center border border-[#FF653F]/40 shadow-sm bg-white">
                <img src="/logo.jpg" alt="KAY" className="w-full h-full object-contain" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">KavToken</p>
                <p className="text-[10px] text-[#FFC85C]">Native Reward Token</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-extrabold text-white">{kayToken ? kayToken.balance : "0.0"}</p>
              <p className="text-[10px] text-[#FF653F] font-bold">KAY</p>
            </div>
          </div>

          {/* Custom Imported Tokens */}
          {customTokens.map((token) => (
            <div
              key={token.address}
              className="flex items-center justify-between p-3 rounded-2xl bg-[#221D5E] border border-[#3730AA] hover:border-[#FF653F]/40 transition-all group"
            >
              <div
                onClick={() => onSend(token.address)}
                className="flex items-center gap-3 flex-1 cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-blue-500/20 text-blue-300 flex items-center justify-center font-bold text-xs">
                  <Coins className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">{token.symbol}</p>
                  <p className="text-[10px] text-white/60 truncate max-w-[120px]">{token.name}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right" onClick={() => onSend(token.address)}>
                  <p className="text-xs font-extrabold text-white">{token.balance}</p>
                  <p className="text-[10px] text-white/60 font-medium">{token.symbol}</p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveToken(token.address);
                  }}
                  className="p-1 rounded-md text-white/40 hover:text-red-400 hover:bg-white/5 transition-all"
                  title="Hide custom token"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. RECENT ACTIVITY PREVIEW */}
      <div className="space-y-2 mt-1">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-bold text-white/90">Recent Activity</span>
          {recentTransactions.length > 0 && (
            <span className="text-[10px] text-white/60">Last {Math.min(recentTransactions.length, 3)}</span>
          )}
        </div>

        {recentTransactions.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#221D5E]/60 border border-[#3730AA]/60 text-center">
            <p className="text-xs text-white/70">No transactions recorded yet</p>
            <p className="text-[10px] text-white/40 mt-0.5">Your transfers will appear here</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {recentTransactions.slice(0, 3).map((tx) => (
              <div
                key={tx.hash}
                onClick={() => onOpenTransactionDetails(tx)}
                className="flex items-center justify-between p-2.5 rounded-xl bg-[#221D5E] border border-[#3730AA] hover:border-white/20 cursor-pointer transition-all"
              >
                <div>
                  <p className="text-xs font-semibold text-white capitalize">
                    {tx.type === "reward_claim" ? "Reward Claim" : tx.type.replace("_", " ")}
                  </p>
                  <p className="text-[10px] font-mono text-white/60">
                    {shortenAddress(tx.to || tx.hash, 4)}
                  </p>
                </div>
                <div className="text-right">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${tx.status === "confirmed"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : tx.status === "failed"
                        ? "bg-red-500/20 text-red-300"
                        : "bg-[#FFC85C]/20 text-[#FFC85C]"
                      }`}
                  >
                    {tx.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. SEPOLIA ETH FAUCET MODAL */}
      {showFaucetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#1E1A54] border border-[#3730AA] shadow-2xl p-4 text-white space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-cyan-400/20 text-cyan-300 flex items-center justify-center">
                  <Droplets className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-white">Sepolia ETH Faucets</h3>
                  <p className="text-[10px] text-white/60">Free testnet funds for transaction gas</p>
                </div>
              </div>
              <button
                onClick={() => setShowFaucetModal(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* User Address Quick Copy */}
            <div className="p-3 rounded-2xl bg-[#221D5E] border border-[#3730AA] space-y-1">
              <span className="text-[10px] text-white/60 font-semibold">Your Wallet Address</span>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-white truncate">{account.address}</span>
                <button
                  onClick={handleCopy}
                  className="px-2.5 py-1 rounded-lg bg-[#3730AA] hover:bg-[#4338CA] text-[10px] font-bold text-white flex items-center gap-1 shrink-0 transition-all"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-[#FFC85C]" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>

            {/* Faucet Options */}
            <div className="space-y-2">
              <p className="text-[11px] text-white/70">
                Choose a faucet below, paste your address, and request free Sepolia ETH:
              </p>

              <a
                href="https://cloud.google.com/application/web3/faucet/ethereum/sepolia"
                target="_blank"
                rel="noreferrer"
                className="p-2.5 rounded-2xl bg-[#221D5E] border border-[#3730AA] hover:border-[#FF653F] flex items-center justify-between transition-all group"
              >
                <div>
                  <p className="text-xs font-bold text-white group-hover:text-[#FF653F]">Google Cloud Web3 Faucet</p>
                  <p className="text-[10px] text-white/60">0.05 Sepolia ETH daily • Fast & no sign-in</p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#FFC85C] shrink-0" />
              </a>

              <a
                href="https://www.alchemy.com/faucets/ethereum-sepolia"
                target="_blank"
                rel="noreferrer"
                className="p-2.5 rounded-2xl bg-[#221D5E] border border-[#3730AA] hover:border-[#FF653F] flex items-center justify-between transition-all group"
              >
                <div>
                  <p className="text-xs font-bold text-white group-hover:text-[#FF653F]">Alchemy Sepolia Faucet</p>
                  <p className="text-[10px] text-white/60">Up to 0.1 Sepolia ETH • High reliability</p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#FFC85C] shrink-0" />
              </a>

              <a
                href="https://faucet.quicknode.com/ethereum/sepolia"
                target="_blank"
                rel="noreferrer"
                className="p-2.5 rounded-2xl bg-[#221D5E] border border-[#3730AA] hover:border-[#FF653F] flex items-center justify-between transition-all group"
              >
                <div>
                  <p className="text-xs font-bold text-white group-hover:text-[#FF653F]">QuickNode Sepolia Faucet</p>
                  <p className="text-[10px] text-white/60">0.05 Sepolia ETH • Multi-chain faucet</p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#FFC85C] shrink-0" />
              </a>

              <a
                href="https://sepolia-faucet.pk910.de/"
                target="_blank"
                rel="noreferrer"
                className="p-2.5 rounded-2xl bg-[#221D5E] border border-[#3730AA] hover:border-[#FF653F] flex items-center justify-between transition-all group"
              >
                <div>
                  <p className="text-xs font-bold text-white group-hover:text-[#FF653F]">Sepolia PoW Faucet</p>
                  <p className="text-[10px] text-white/60">Mine testnet ETH in browser • No account required</p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#FFC85C] shrink-0" />
              </a>
            </div>

            <button
              onClick={() => setShowFaucetModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#3730AA] hover:bg-[#4338CA] text-xs font-bold text-white transition-all shadow-md"
            >
              Done & Return to Wallet
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
