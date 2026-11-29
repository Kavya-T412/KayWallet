import React, { useState, useEffect } from "react";
import {
  Settings as SettingsIcon,
  Globe,
  Users,
  Key,
  ShieldAlert,
  Plus,
  Check,
  ExternalLink,
  Pencil,
  X,
} from "lucide-react";
import { NetworkConfig } from "../services/storageService";
import { shortenAddress } from "../utils/format";

interface SettingsProps {
  currentNetwork: NetworkConfig;
  allNetworks: Record<number, NetworkConfig>;
  onSwitchNetwork: (chainId: number) => void;
  accounts: { address: string; ownerAddress: string; name: string; index: number }[];
  activeAccountIndex: number;
  onSwitchAccount: (index: number) => void;
  onAddAccount: () => Promise<void>;
  onExportSecret: (password: string) => Promise<string>;
  onRenameAccount?: (index: number, newName: string, address?: string) => Promise<void>;
  initialTab?: "network" | "accounts" | "export";
}

export const Settings: React.FC<SettingsProps> = ({
  currentNetwork,
  allNetworks,
  onSwitchNetwork,
  accounts,
  activeAccountIndex,
  onSwitchAccount,
  onAddAccount,
  onExportSecret,
  onRenameAccount,
  initialTab,
}) => {
  const [activeTab, setActiveTab] = useState<"network" | "accounts" | "export">(
    initialTab || "network"
  );

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);
  const [exportPassword, setExportPassword] = useState("");
  const [exportedMnemonic, setExportedMnemonic] = useState("");
  const [exportError, setExportError] = useState("");
  const [addingAccount, setAddingAccount] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");

  const handleStartRename = (e: React.MouseEvent, idx: number, currentName: string) => {
    e.stopPropagation();
    setEditingIndex(idx);
    setEditingName(currentName);
  };

  const handleSaveRename = async (e: React.MouseEvent, idx: number) => {
    e.stopPropagation();
    if (editingName.trim() && onRenameAccount) {
      await onRenameAccount(idx, editingName.trim(), accounts[idx]?.address);
    }
    setEditingIndex(null);
  };

  const handleCancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingIndex(null);
  };

  const handleExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExportError("");
    try {
      const secret = await onExportSecret(exportPassword);
      setExportedMnemonic(secret);
    } catch (err: any) {
      setExportError(err.message || "Incorrect password");
    }
  };

  const handleAddAccountClick = async () => {
    setAddingAccount(true);
    try {
      await onAddAccount();
    } finally {
      setAddingAccount(false);
    }
  };

  return (
    <div className="flex flex-col h-full p-4 overflow-hidden pb-20">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-xl bg-[#3730AA] flex items-center justify-center text-[#FFC85C]">
          <SettingsIcon className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-white">Settings</h2>
          <p className="text-[10px] text-white/60">Networks, accounts & credentials</p>
        </div>
      </div>

      <div className="flex rounded-xl bg-[#221D5E] p-1 mb-3 border border-[#3730AA]">
        <button
          onClick={() => setActiveTab("network")}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${activeTab === "network" ? "bg-[#3730AA] text-white shadow-sm" : "text-white/60 hover:text-white"
            }`}
        >
          Network
        </button>
        <button
          onClick={() => setActiveTab("accounts")}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${activeTab === "accounts" ? "bg-[#3730AA] text-white shadow-sm" : "text-white/60 hover:text-white"
            }`}
        >
          Accounts
        </button>
        <button
          onClick={() => setActiveTab("export")}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${activeTab === "export" ? "bg-[#3730AA] text-white shadow-sm" : "text-white/60 hover:text-white"
            }`}
        >
          Recovery Phrase
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pr-1">
        {/* NETWORK SELECTION (Dedicated Ethereum Sepolia) */}
        {activeTab === "network" && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-[#2A2482]/60 border border-[#FF653F]/30 text-xs text-white/90">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-bold text-white">Dedicated Network</span>
              </div>
              <p className="text-[11px] text-white/70 leading-relaxed">
                KayWallet operates exclusively on Ethereum Sepolia testnet. All transactions, smart accounts, and 10 KAY token claims execute directly on this chain.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#221D5E] border border-[#FF653F] shadow-lg shadow-[#FF653F]/10 space-y-2.5 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">{currentNetwork.name}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                  Connected
                </span>
              </div>

              <div className="space-y-1.5 text-white/80">
                <div className="flex justify-between">
                  <span className="text-white/60">Chain ID:</span>
                  <span className="font-mono font-semibold text-white">11155111</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/60">Native Currency:</span>
                  <span className="font-semibold text-white">Sepolia Ether (ETH)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/60">RPC Provider:</span>
                  <span className="font-semibold text-white">Alchemy Sepolia (Live)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/60">Smart Account Factory:</span>
                  <span className="font-mono text-[10px] text-white">{shortenAddress(currentNetwork.factory)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/60">KAY Reward Contract:</span>
                  <span className="font-mono text-[10px] text-white">{shortenAddress(currentNetwork.kavTokenReward)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-white/5">
                  <span className="text-white/60">Block Explorer:</span>
                  <a
                    href="https://sepolia.etherscan.io"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#FFC85C] hover:underline flex items-center gap-1 font-semibold"
                  >
                    <span>sepolia.etherscan.io</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ACCOUNTS MANAGEMENT */}
        {activeTab === "accounts" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-white/70 font-medium">Smart accounts under your vault</p>
              <button
                onClick={handleAddAccountClick}
                disabled={addingAccount}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] text-white text-xs font-bold transition-all active:scale-95 shadow-md shadow-[#FF653F]/20"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Account</span>
              </button>
            </div>

            <div className="space-y-2">
              {accounts.map((acc, idx) => {
                const isActive = idx === activeAccountIndex;
                return (
                  <div
                    key={acc.address}
                    onClick={() => onSwitchAccount(idx)}
                    className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${isActive
                      ? "bg-[#221D5E] border-[#FF653F] shadow-md shadow-[#FF653F]/10"
                      : "bg-[#221D5E]/60 border-[#3730AA] hover:bg-[#221D5E]"
                      }`}
                  >
                    <div className="flex-1 mr-2">
                      {editingIndex === idx ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            className="bg-[#1E1A54] border border-[#FF653F] px-2 py-1 rounded-lg text-xs font-bold text-white outline-none w-32"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSaveRename(e as any, idx);
                              if (e.key === "Escape") handleCancelRename(e as any);
                            }}
                          />
                          <button
                            onClick={(e) => handleSaveRename(e, idx)}
                            className="p-1 rounded bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                            title="Save"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={handleCancelRename}
                            className="p-1 rounded bg-white/10 text-white/60 hover:text-white"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-white">{acc.name}</p>
                          <button
                            onClick={(e) => handleStartRename(e, idx, acc.name)}
                            className="p-1 text-white/40 hover:text-white transition-all rounded hover:bg-white/5"
                            title="Rename account"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      )}
                      <p className="text-[10px] font-mono text-[#FFC85C] mt-0.5">
                        {shortenAddress(acc.address, 5)}
                      </p>
                    </div>

                    {isActive && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FF653F]/20 text-[#FF653F] text-[10px] font-bold border border-[#FF653F]/30 shrink-0">
                        Active
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SECURITY SECRET EXPORT */}
        {activeTab === "export" && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-200 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-red-300">
                <ShieldAlert className="w-4 h-4 text-red-400" />
                <span>Confidential Credential Export</span>
              </div>
              <p className="text-[11px] leading-relaxed text-white/80">
                Never share your secret recovery phrase or private keys with anyone. Anyone with this phrase has full access to your wallet ownership.
              </p>
            </div>

            {!exportedMnemonic ? (
              <form onSubmit={handleExportSubmit} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-white/80">Confirm Password</label>
                  <input
                    type="password"
                    value={exportPassword}
                    onChange={(e) => {
                      setExportPassword(e.target.value);
                      setExportError("");
                    }}
                    placeholder="Enter password to reveal keys"
                    className="w-full px-3 py-2 rounded-xl bg-[#221D5E] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-xs text-white"
                    required
                  />
                </div>

                {exportError && (
                  <p className="text-xs text-red-400">{exportError}</p>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] text-white font-bold text-xs transition-all shadow-md active:scale-95"
                >
                  Reveal Secret
                </button>
              </form>
            ) : (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-white/80">Recovery Secret</label>
                <div className="p-3.5 rounded-2xl bg-[#221D5E] border border-[#FFC85C]/40 font-mono text-xs text-white select-all break-all">
                  {exportedMnemonic}
                </div>
                <button
                  type="button"
                  onClick={() => setExportedMnemonic("")}
                  className="w-full py-2 rounded-xl bg-[#3730AA] hover:bg-[#4338CA] text-xs font-semibold text-white"
                >
                  Hide Secret
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
