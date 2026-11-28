import React, { useState } from "react";
import { ArrowLeft, Send, AlertCircle, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { isAddress, parseEther, parseUnits } from "viem";
import { NetworkConfig } from "../services/storageService";
import { formatBalance } from "../utils/format";

interface SendProps {
  network: NetworkConfig;
  ethBalance: bigint;
  tokenBalances: { symbol: string; balance: string; address: string; decimals: number }[];
  onBack: () => void;
  onExecuteSend: (params: {
    recipient: string;
    amount: string;
    tokenAddress?: string; // undefined for native ETH
    decimals: number;
  }) => Promise<{ txHash: string; isSponsored?: boolean }>;
}

export const SendPage: React.FC<SendProps> = ({
  network,
  ethBalance,
  tokenBalances,
  onBack,
  onExecuteSend,
}) => {
  const [selectedToken, setSelectedToken] = useState<string>("ETH");
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [txSuccess, setTxSuccess] = useState<{ hash: string; isSponsored?: boolean } | null>(null);

  const activeTokenInfo = selectedToken === "ETH"
    ? { symbol: "ETH", address: undefined, decimals: 18 }
    : tokenBalances.find((t) => t.address === selectedToken);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isAddress(recipient)) {
      setError("Invalid Ethereum recipient address");
      return;
    }

    const parsedNum = parseFloat(amount);
    if (isNaN(parsedNum) || parsedNum <= 0) {
      setError("Please enter a valid transfer amount");
      return;
    }

    setLoading(true);
    try {
      const res = await onExecuteSend({
        recipient,
        amount,
        tokenAddress: selectedToken === "ETH" ? undefined : selectedToken,
        decimals: activeTokenInfo?.decimals || 18,
      });

      setTxSuccess({ hash: res.txHash, isSponsored: res.isSponsored });
    } catch (err: any) {
      setError(err.message || "UserOperation execution failed");
    } finally {
      setLoading(false);
    }
  };

  if (txSuccess) {
    return (
      <div className="flex flex-col items-center justify-between h-full p-6 text-center">
        <div className="flex flex-col items-center mt-12">
          <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Transaction Submitted!</h2>
          <p className="text-xs text-muted-foreground mt-1 max-w-[240px]">
            Your ERC-4337 UserOperation has been bundled and broadcast.
          </p>

          {txSuccess.isSponsored && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/20 text-primary text-xs font-medium mt-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Gas Sponsored by Paymaster</span>
            </div>
          )}

          <div className="mt-4 p-3 rounded-xl bg-secondary/60 border border-border text-left w-full">
            <p className="text-[10px] text-muted-foreground">UserOp / Tx Hash:</p>
            <p className="text-xs font-mono text-foreground break-all">{txSuccess.hash}</p>
          </div>
        </div>

        <button
          onClick={onBack}
          className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm transition-all"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-4">
      <div className="flex items-center gap-2 mb-4">
        <button onClick={onBack} className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base font-bold text-foreground">Send Assets</h2>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col justify-between flex-1">
        <div className="space-y-3.5">
          {/* Token Selector */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Asset</label>
            <select
              value={selectedToken}
              onChange={(e) => setSelectedToken(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-xs text-foreground font-medium"
            >
              <option value="ETH">ETH (Balance: {formatBalance(ethBalance, 4)})</option>
              {tokenBalances.map((t) => (
                <option key={t.address} value={t.address}>
                  {t.symbol} (Balance: {t.balance})
                </option>
              ))}
            </select>
          </div>

          {/* Recipient Input */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Recipient Address</label>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="0x..."
              className="w-full px-3 py-2.5 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-xs font-mono text-foreground"
              required
            />
          </div>

          {/* Amount Input */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs">
              <span className="font-medium text-foreground">Amount</span>
              <span className="text-[10px] text-muted-foreground">
                Max available: {selectedToken === "ETH" ? formatBalance(ethBalance, 4) : activeTokenInfo?.symbol}
              </span>
            </div>
            <div className="relative">
              <input
                type="text"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.0"
                className="w-full px-3 py-2.5 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-sm font-semibold text-foreground pr-14"
                required
              />
              <span className="absolute right-3 top-3 text-xs font-bold text-muted-foreground">
                {selectedToken === "ETH" ? "ETH" : activeTokenInfo?.symbol}
              </span>
            </div>
          </div>

          {/* Fee preview & Account Abstraction details */}
          <div className="p-3 rounded-xl bg-secondary/40 border border-border/70 space-y-1.5 text-[11px]">
            <div className="flex justify-between text-muted-foreground">
              <span>Execution Engine</span>
              <span className="text-foreground font-medium">ERC-4337 UserOp</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Network</span>
              <span className="text-foreground font-medium">{network.name}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Gas Policy</span>
              <span className="text-emerald-400 font-medium flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Auto-Bundled
              </span>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-1.5 p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 transition-all mt-4"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Bundling UserOperation...
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              Confirm & Submit
            </>
          )}
        </button>
      </form>
    </div>
  );
};
