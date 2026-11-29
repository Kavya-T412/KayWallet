import React, { useState, useEffect } from "react";
import { ArrowLeft, Send, AlertCircle, CheckCircle2, Loader2, Sparkles, ExternalLink } from "lucide-react";
import {
  isAddress,
  parseUnits,
  parseEther,
  formatEther,
  createPublicClient,
  http,
} from "viem";
import { NetworkConfig } from "../services/storageService";
import { formatBalance } from "../utils/format";
import { TokenItem } from "./Dashboard";

interface SendProps {
  network: NetworkConfig;
  userAddress?: string;
  ethBalance: bigint;
  tokens: TokenItem[];
  defaultTokenAddress?: string;
  onBack: () => void;
  onExecuteSend: (params: {
    recipient: string;
    amount: string;
    tokenAddress?: string; // undefined for native ETH
    decimals: number;
    tokenSymbol: string;
  }) => Promise<{ txHash: string; isSponsored?: boolean }>;
}

export const SendPage: React.FC<SendProps> = ({
  network,
  userAddress,
  ethBalance,
  tokens,
  defaultTokenAddress,
  onBack,
  onExecuteSend,
}) => {
  const [selectedTokenKey, setSelectedTokenKey] = useState<string>(
    defaultTokenAddress || "ETH"
  );
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [txSuccess, setTxSuccess] = useState<{ hash: string; isSponsored?: boolean } | null>(null);

  // Gas estimation states
  const [gasPrice, setGasPrice] = useState<bigint>(2000000000n); // default 2 Gwei
  const [gasUnits, setGasUnits] = useState<bigint>(21000n);
  const [estimatingGas, setEstimatingGas] = useState<boolean>(false);

  const isNativeEth = selectedTokenKey === "ETH";
  const activeToken = isNativeEth
    ? null
    : tokens.find((t) => t.address.toLowerCase() === selectedTokenKey.toLowerCase());

  const activeSymbol = isNativeEth ? "ETH" : activeToken?.symbol || "TOKEN";
  const activeDecimals = isNativeEth ? 18 : activeToken?.decimals || 18;
  const activeBalance = isNativeEth ? formatBalance(ethBalance, 4) : activeToken?.balance || "0.0";

  // Gas estimation polling
  useEffect(() => {
    let mounted = true;
    const fetchGasPrice = async () => {
      try {
        setEstimatingGas(true);
        const client = createPublicClient({ transport: http(network.rpcUrl) });
        const price = await client.getGasPrice();
        if (mounted && price) {
          setGasPrice(price);
        }
      } catch (e) {
        console.warn("Could not fetch gas price, using fallback:", e);
      } finally {
        if (mounted) setEstimatingGas(false);
      }
    };

    fetchGasPrice();
    const interval = setInterval(fetchGasPrice, 20000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [network.rpcUrl]);

  useEffect(() => {
    setGasUnits(isNativeEth ? 21000n : 65000n);
  }, [isNativeEth]);

  const estimatedGasFeeWei = gasPrice * gasUnits;
  const gasPriceGwei = (Number(gasPrice) / 1e9).toFixed(1);

  const parsedSendWei = isNativeEth && amount && !isNaN(parseFloat(amount)) && parseFloat(amount) > 0
    ? parseEther(amount)
    : 0n;
  const totalEstimatedCostWei = parsedSendWei + estimatedGasFeeWei;

  const handleMaxClick = () => {
    if (isNativeEth) {
      const reserve = estimatedGasFeeWei > 0n ? (estimatedGasFeeWei * 120n) / 100n : parseEther("0.00015");
      if (ethBalance <= reserve) {
        setAmount("0");
        setError(`Insufficient Sepolia ETH to cover estimated gas fee (~${formatBalance(reserve, 6)} ETH).`);
      } else {
        const maxSpendableWei = ethBalance - reserve;
        setAmount(formatEther(maxSpendableWei));
        setError("");
      }
    } else {
      setAmount(activeBalance);
      setError("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!isAddress(recipient)) {
      setError("Please enter a valid Ethereum recipient address (0x...)");
      return;
    }

    const parsedNum = parseFloat(amount);
    if (isNaN(parsedNum) || parsedNum <= 0) {
      setError("Please enter a valid positive transfer amount");
      return;
    }

    const availableNum = parseFloat(activeBalance);
    if (parsedNum > availableNum) {
      setError(`Insufficient ${activeSymbol} balance. Available: ${activeBalance}`);
      return;
    }

    if (isNativeEth) {
      try {
        const sendWei = parseEther(amount);
        const reserve = estimatedGasFeeWei > 0n ? estimatedGasFeeWei : parseEther("0.0001");
        if (sendWei + reserve > ethBalance) {
          setError(
            `Total cost exceeds balance. Sending ${amount} ETH + ~${formatBalance(reserve, 6)} ETH gas requires ~${formatBalance(sendWei + reserve, 6)} ETH, but your balance is ${formatBalance(ethBalance, 6)} ETH. Click "Max" to send maximum spendable amount.`
          );
          return;
        }
      } catch {
        setError("Please enter a valid numeric ETH amount.");
        return;
      }
    } else {
      if (ethBalance < estimatedGasFeeWei) {
        setError(
          `Insufficient Sepolia ETH for gas. Sending tokens requires ~${formatBalance(estimatedGasFeeWei, 6)} ETH to pay network gas fees.`
        );
        return;
      }
    }

    setLoading(true);
    try {
      const res = await onExecuteSend({
        recipient,
        amount,
        tokenAddress: isNativeEth ? undefined : activeToken?.address,
        decimals: activeDecimals,
        tokenSymbol: activeSymbol,
      });

      setTxSuccess({ hash: res.txHash, isSponsored: res.isSponsored });
    } catch (err: any) {
      console.error("Send transaction error:", err);
      const msg = err?.message || String(err) || "";
      if (
        msg.includes("insufficient funds") ||
        msg.toLowerCase().includes("balance") ||
        msg.includes("gas * price + value")
      ) {
        setError("Insufficient funds: Your account balance cannot cover both the transaction amount and required gas fee.");
      } else if (msg.toLowerCase().includes("user rejected") || msg.toLowerCase().includes("cancelled by user")) {
        setError("Transaction cancelled by user.");
      } else {
        setError(msg || "Your transaction could not be completed. Please check your parameters and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  if (txSuccess) {
    return (
      <div className="flex flex-col items-center justify-between h-full p-6 text-center">
        <div className="flex flex-col items-center mt-12 w-full">
          <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-white">Transfer Confirmed!</h2>
          <p className="text-xs text-white/70 mt-1 max-w-[240px]">
            Your {activeSymbol} transaction has been confirmed on {network.name}.
          </p>

          <div className="mt-5 p-3.5 rounded-2xl bg-[#221D5E] border border-[#3730AA] text-left w-full space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-white/60">Amount:</span>
              <span className="font-bold text-white">{amount} {activeSymbol}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-white/60">Recipient:</span>
              <span className="font-mono text-white/80">{recipient.slice(0, 8)}...{recipient.slice(-6)}</span>
            </div>
            {txSuccess.hash && (
              <a
                href={`${network.explorerUrl}/tx/${txSuccess.hash}`}
                target="_blank"
                rel="noreferrer"
                className="pt-2 border-t border-white/10 flex items-center justify-center gap-1.5 text-xs text-[#FFC85C] hover:underline"
              >
                <span>View on Sepolia Etherscan</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>

        <button
          onClick={onBack}
          className="w-full py-3 px-4 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] text-white font-bold text-sm transition-all"
        >
          Done
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-4 justify-between">
      <div>
        <div className="flex items-center gap-2 mb-4">
          <button onClick={onBack} className="p-1 rounded-lg hover:bg-white/10 text-white/70 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-white">Send {activeSymbol}</h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Asset Selection */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-white/80">Select Asset</label>
            <select
              value={selectedTokenKey}
              onChange={(e) => {
                setSelectedTokenKey(e.target.value);
                setError("");
              }}
              className="w-full px-3 py-2.5 rounded-xl bg-[#221D5E] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-xs text-white font-semibold"
            >
              <option value="ETH">Sepolia ETH (Available: {formatBalance(ethBalance, 4)} ETH)</option>
              {tokens.map((t) => (
                <option key={t.address} value={t.address}>
                  {t.name} ({t.symbol}) — {t.balance} {t.symbol}
                </option>
              ))}
            </select>
          </div>

          {/* Recipient Input */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-white/80">Recipient Address</label>
            <input
              type="text"
              value={recipient}
              onChange={(e) => {
                setRecipient(e.target.value);
                setError("");
              }}
              placeholder="0x..."
              className="w-full px-3 py-2.5 rounded-xl bg-[#221D5E] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-xs font-mono text-white"
              required
            />
          </div>

          {/* Amount Input */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-white/80">Amount</span>
              <button
                type="button"
                onClick={handleMaxClick}
                className="text-[11px] text-[#FFC85C] hover:underline font-semibold"
              >
                Max: {activeBalance} {activeSymbol}
              </button>
            </div>
            <div className="relative">
              <input
                type="text"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setError("");
                }}
                placeholder="0.0"
                className="w-full px-3 py-2.5 rounded-xl bg-[#221D5E] border border-[#3730AA] focus:border-[#FF653F] focus:outline-none text-sm font-bold text-white pr-16"
                required
              />
              <span className="absolute right-3 top-2.5 text-xs font-bold text-[#FFC85C]">
                {activeSymbol}
              </span>
            </div>
          </div>

          {/* Real-Time User-Friendly Gas Fee & Transaction Preview */}
          <div className="p-3.5 rounded-2xl bg-[#221D5E] border border-[#3730AA] space-y-2 text-xs">
            <div className="flex justify-between text-white/70">
              <span>Network:</span>
              <span className="font-semibold text-white">{network.name}</span>
            </div>
            <div className="flex justify-between text-white/70">
              <span>Estimated Gas Fee:</span>
              <span className="font-semibold text-[#FFC85C] flex items-center gap-1">
                {estimatingGas ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Estimating...</span>
                  </>
                ) : (
                  <>
                    <span>~{formatBalance(estimatedGasFeeWei, 6)} ETH</span>
                    <span className="text-[10px] text-white/50">({gasPriceGwei} Gwei)</span>
                  </>
                )}
              </span>
            </div>
            {isNativeEth && parsedSendWei > 0n && (
              <div className="flex justify-between text-white/70 pt-1.5 border-t border-white/10">
                <span>Total Required:</span>
                <span className="font-bold text-white">
                  ~{formatBalance(totalEstimatedCostWei, 6)} ETH
                </span>
              </div>
            )}
            <div className="flex justify-between text-white/70 pt-1 border-t border-white/5">
              <span>Status:</span>
              <span className="text-emerald-400 font-semibold">Ready to Send</span>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-[#FF653F] hover:bg-[#E8542F] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-[#FF653F]/20 mt-4 active:scale-95"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Executing on Sepolia...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                Send {activeSymbol}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
