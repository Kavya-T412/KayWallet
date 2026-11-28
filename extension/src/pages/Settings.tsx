import React, { useState } from "react";
import {
  Settings as SettingsIcon,
  Globe,
  Users,
  Key,
  ShieldAlert,
  Plus,
  Check,
  ChevronRight,
  ExternalLink,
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
}) => {
  const [activeTab, setActiveTab] = useState<"network" | "accounts" | "export">("network");
  const [exportPassword, setExportPassword] = useState("");
  const [exportedMnemonic, setExportedMnemonic] = useState("");
  const [exportError, setExportError] = useState("");
  const [addingAccount, setAddingAccount] = useState(false);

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
    <div className="flex flex-col h-full p-4 overflow-hidden">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground">
          <SettingsIcon className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-foreground">Settings</h2>
          <p className="text-[10px] text-muted-foreground">Networks, accounts & credentials</p>
        </div>
      </div>

      <div className="flex rounded-xl bg-secondary/80 p-1 mb-3 border border-border/60">
        <button
          onClick={() => setActiveTab("network")}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
            activeTab === "network" ? "bg-card text-foreground font-semibold shadow-sm" : "text-muted-foreground"
          }`}
        >
          Networks
        </button>
        <button
          onClick={() => setActiveTab("accounts")}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
            activeTab === "accounts" ? "bg-card text-foreground font-semibold shadow-sm" : "text-muted-foreground"
          }`}
        >
          Accounts
        </button>
        <button
          onClick={() => setActiveTab("export")}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
            activeTab === "export" ? "bg-card text-foreground font-semibold shadow-sm" : "text-muted-foreground"
          }`}
        >
          Security Export
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pr-1">
        {activeTab === "network" && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Select connected network. Gas estimation and EntryPoint transactions will route to this network's Bundler.
            </p>

            <div className="space-y-2">
              {Object.values(allNetworks).map((net) => {
                const isActive = net.chainId === currentNetwork.chainId;
                return (
                  <div
                    key={net.chainId}
                    onClick={() => onSwitchNetwork(net.chainId)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isActive
                        ? "bg-card border-primary shadow-sm"
                        : "bg-card/50 border-border/70 hover:bg-card hover:border-border"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${isActive ? "bg-emerald-400" : "bg-muted-foreground"}`} />
                        <span className="text-xs font-semibold text-foreground">{net.name}</span>
                      </div>
                      {isActive && <Check className="w-4 h-4 text-primary" />}
                    </div>

                    <div className="space-y-1 text-[10px] text-muted-foreground font-mono">
                      <div className="flex justify-between">
                        <span>Chain ID:</span>
                        <span className="text-foreground">{net.chainId}</span>
                      </div>
                      <div className="flex justify-between truncate">
                        <span>RPC:</span>
                        <span className="text-foreground truncate max-w-[180px]">{net.rpcUrl}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>EntryPoint v0.7:</span>
                        <span className="text-foreground">{shortenAddress(net.entryPoint)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "accounts" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Managed smart contract accounts</p>
              <button
                onClick={handleAddAccountClick}
                disabled={addingAccount}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium transition-all"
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
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                      isActive
                        ? "bg-card border-primary shadow-sm"
                        : "bg-card/50 border-border/70 hover:bg-card"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-foreground">{acc.name}</p>
                      <p className="text-[10px] font-mono text-muted-foreground mt-0.5">
                        {shortenAddress(acc.address)}
                      </p>
                    </div>

                    {isActive && (
                      <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-bold">
                        Active
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "export" && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldAlert className="w-4 h-4" />
                <span>Security Warning</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Never disclose your secret phrase or private key to anyone. Anyone who has it has full control of your smart contract ownership.
              </p>
            </div>

            {!exportedMnemonic ? (
              <form onSubmit={handleExportSubmit} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Wallet Password</label>
                  <input
                    type="password"
                    value={exportPassword}
                    onChange={(e) => { setExportPassword(e.target.value); setExportError(""); }}
                    placeholder="Enter password to reveal keys"
                    className="w-full px-3 py-2 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-xs text-foreground"
                    required
                  />
                </div>

                {exportError && (
                  <p className="text-xs text-destructive">{exportError}</p>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-destructive hover:bg-destructive/90 text-destructive-foreground font-semibold text-xs transition-all"
                >
                  Authenticate & Reveal Secret
                </button>
              </form>
            ) : (
              <div className="space-y-2">
                <label className="text-xs font-medium text-foreground">Your Backup Secret</label>
                <div className="p-3 rounded-xl bg-card border border-border font-mono text-xs text-foreground select-all break-all">
                  {exportedMnemonic}
                </div>
                <button
                  type="button"
                  onClick={() => setExportedMnemonic("")}
                  className="w-full py-2 rounded-xl bg-secondary hover:bg-secondary/80 text-xs font-medium text-foreground"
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
