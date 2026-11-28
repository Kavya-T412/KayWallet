import React, { useState } from "react";
import {
  Shield,
  Clock,
  Users,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Plus,
  Trash2,
  Sliders,
  XCircle,
} from "lucide-react";
import { NetworkConfig } from "../services/storageService";
import { shortenAddress } from "../utils/format";

interface SecurityDashboardProps {
  account: { address: string; ownerAddress: string };
  network: NetworkConfig;
  autoLockMinutes: number;
  onUpdateAutoLock: (minutes: number) => void;
  onSaveSpendingLimit: (params: { token: string; singleLimit: string; dailyLimit: string }) => Promise<void>;
  onSetupGuardians: (params: { guardians: string[]; threshold: number; delaySeconds: number }) => Promise<void>;
  onCancelRecovery: () => Promise<void>;
}

export const SecurityDashboard: React.FC<SecurityDashboardProps> = ({
  account,
  network,
  autoLockMinutes,
  onUpdateAutoLock,
  onSaveSpendingLimit,
  onSetupGuardians,
  onCancelRecovery,
}) => {
  const [activeSection, setActiveSection] = useState<"limits" | "guardians" | "autolock">("limits");

  // Spending Limit state
  const [singleLimit, setSingleLimit] = useState("1.0");
  const [dailyLimit, setDailyLimit] = useState("3.0");
  const [limitSaved, setLimitSaved] = useState(false);
  const [limitLoading, setLimitLoading] = useState(false);

  // Guardian state
  const [guardians, setGuardians] = useState<string[]>([
    "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
  ]);
  const [threshold, setThreshold] = useState(2);
  const [delayHours, setDelayHours] = useState(48);
  const [guardianSaved, setGuardianSaved] = useState(false);
  const [guardianLoading, setGuardianLoading] = useState(false);

  // Pending proposal simulation/mock for visual confirmation
  const [pendingProposal, setPendingProposal] = useState<{
    proposedOwner: string;
    approvals: number;
    threshold: number;
    hoursLeft: number;
  } | null>(null);

  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    setLimitLoading(true);
    try {
      await onSaveSpendingLimit({
        token: "0x0000000000000000000000000000000000000000",
        singleLimit,
        dailyLimit,
      });
      setLimitSaved(true);
      setTimeout(() => setLimitSaved(false), 2500);
    } finally {
      setLimitLoading(false);
    }
  };

  const handleSaveGuardians = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardianLoading(true);
    try {
      await onSetupGuardians({
        guardians,
        threshold,
        delaySeconds: delayHours * 3600,
      });
      setGuardianSaved(true);
      setTimeout(() => setGuardianSaved(false), 2500);
    } finally {
      setGuardianLoading(false);
    }
  };

  const handleCancelPending = async () => {
    await onCancelRecovery();
    setPendingProposal(null);
  };

  return (
    <div className="flex flex-col h-full p-4 overflow-hidden">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
          <Shield className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-foreground">Security Center</h2>
          <p className="text-[10px] text-muted-foreground">Smart contract wallet policy & recovery</p>
        </div>
      </div>

      {/* Navigation sub-tabs */}
      <div className="flex rounded-xl bg-secondary/80 p-1 mb-3 border border-border/60">
        <button
          onClick={() => setActiveSection("limits")}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
            activeSection === "limits" ? "bg-card text-foreground font-semibold shadow-sm" : "text-muted-foreground"
          }`}
        >
          Spending Limits
        </button>
        <button
          onClick={() => setActiveSection("guardians")}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
            activeSection === "guardians" ? "bg-card text-foreground font-semibold shadow-sm" : "text-muted-foreground"
          }`}
        >
          Social Recovery
        </button>
        <button
          onClick={() => setActiveSection("autolock")}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
            activeSection === "autolock" ? "bg-card text-foreground font-semibold shadow-sm" : "text-muted-foreground"
          }`}
        >
          Vault Policy
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pr-1">
        {/* SPENDING LIMITS SECTION */}
        {activeSection === "limits" && (
          <form onSubmit={handleSaveLimits} className="space-y-3">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Enforce per-transaction and rolling 24-hour limits on native ETH and tokens at the smart contract level.
            </p>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Single Transaction Limit (ETH)</label>
              <input
                type="text"
                value={singleLimit}
                onChange={(e) => setSingleLimit(e.target.value)}
                placeholder="1.0"
                className="w-full px-3 py-2 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-xs text-foreground font-semibold"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Daily Rolling Limit (ETH)</label>
              <input
                type="text"
                value={dailyLimit}
                onChange={(e) => setDailyLimit(e.target.value)}
                placeholder="3.0"
                className="w-full px-3 py-2 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-xs text-foreground font-semibold"
                required
              />
            </div>

            <div className="p-3 rounded-xl bg-secondary/40 border border-border/60 text-[11px] space-y-1 text-muted-foreground">
              <div className="flex justify-between">
                <span>Contract Module:</span>
                <span className="font-mono text-foreground">SpendingLimitModule</span>
              </div>
              <div className="flex justify-between">
                <span>Rolling Window:</span>
                <span className="text-foreground">24 Hours</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={limitLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm"
            >
              {limitSaved ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Limits Enforced on Contract!
                </>
              ) : (
                "Update On-Chain Spending Limit"
              )}
            </button>
          </form>
        )}

        {/* SOCIAL RECOVERY SECTION */}
        {activeSection === "guardians" && (
          <form onSubmit={handleSaveGuardians} className="space-y-3">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Designate trusted guardian addresses (friends, hardware wallets) to recover account ownership if your key is lost.
            </p>

            {/* Pending recovery warning & cancel banner */}
            {pendingProposal && (
              <div className="p-3 rounded-xl bg-destructive/15 border border-destructive/30 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-destructive">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Pending Recovery Proposal!</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  New Owner Proposed: <span className="font-mono text-foreground">{shortenAddress(pendingProposal.proposedOwner)}</span>
                </p>
                <div className="flex justify-between text-[11px]">
                  <span>Approvals: {pendingProposal.approvals}/{pendingProposal.threshold}</span>
                  <span className="text-amber-400">Timelock: {pendingProposal.hoursLeft}h remaining</span>
                </div>
                <button
                  type="button"
                  onClick={handleCancelPending}
                  className="w-full py-1.5 rounded-lg bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-semibold"
                >
                  Cancel Unauthorized Recovery
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Configured Guardians ({guardians.length})</label>
              {guardians.map((g, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={g}
                    onChange={(e) => {
                      const updated = [...guardians];
                      updated[idx] = e.target.value;
                      setGuardians(updated);
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-card border border-border text-xs font-mono text-foreground"
                    placeholder="0x..."
                  />
                  {guardians.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setGuardians(guardians.filter((_, i) => i !== idx))}
                      className="text-muted-foreground hover:text-destructive p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={() => setGuardians([...guardians, ""])}
                className="text-xs text-primary hover:underline flex items-center gap-1 mt-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Guardian
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Threshold</label>
                <input
                  type="number"
                  min={1}
                  max={guardians.length}
                  value={threshold}
                  onChange={(e) => setThreshold(parseInt(e.target.value) || 1)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-card border border-border text-xs text-foreground font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Delay (Hours)</label>
                <input
                  type="number"
                  min={1}
                  value={delayHours}
                  onChange={(e) => setDelayHours(parseInt(e.target.value) || 24)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-card border border-border text-xs text-foreground font-semibold"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={guardianLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs transition-all shadow-sm"
            >
              {guardianSaved ? "Guardians Saved to RecoveryModule!" : "Save Guardians & Timelock"}
            </button>
          </form>
        )}

        {/* VAULT POLICY SECTION */}
        {activeSection === "autolock" && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Configure device security, automatic session locking, and encryption policies.
            </p>

            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">Auto-Lock Inactivity Timeout</label>
              <div className="grid grid-cols-4 gap-1.5">
                {[5, 15, 30, 60].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onUpdateAutoLock(mins)}
                    className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                      autoLockMinutes === mins
                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                        : "bg-card text-muted-foreground border-border hover:bg-secondary"
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-card border border-border space-y-2 text-xs">
              <div className="flex items-center gap-2 text-foreground font-semibold">
                <Lock className="w-3.5 h-3.5 text-primary" />
                <span>WebCrypto Encryption Status</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Keys encrypted with AES-256-GCM. Decryption keys derived via PBKDF2 (100,000 iterations). In-memory secrets zeroized upon auto-lock.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
