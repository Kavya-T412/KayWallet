import React, { useState, useEffect } from "react";
import {
  ExternalLink,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  Clock,
  XCircle,
  Gift,
  Loader2,
  RefreshCw,
  Coins,
} from "lucide-react";
import { StoredTransaction, NetworkConfig } from "../services/storageService";
import { shortenAddress, formatDate, formatBalance } from "../utils/format";

export interface OnChainActivityItem {
  id: string;
  hash: string;
  type: "sent" | "received" | "reward_claim" | "contract_call";
  from: string;
  to: string;
  value: string;
  asset: string;
  timestamp: number;
  status: "confirmed" | "pending" | "failed";
  category: "external" | "erc20" | "contract";
}

interface ActivityProps {
  transactions: StoredTransaction[];
  network: NetworkConfig;
  account: { address: string; ownerAddress?: string; name: string };
  onSelectTx?: (tx: StoredTransaction) => void;
}

export const Activity: React.FC<ActivityProps> = ({
  transactions,
  network,
  account,
  onSelectTx,
}) => {
  const [onChainItems, setOnChainItems] = useState<OnChainActivityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastFetched, setLastFetched] = useState<number>(0);

  const fetchAlchemyTransfers = async () => {
    if (!account?.address) return;
    setLoading(true);

    try {
      // 1. Fetch incoming asset transfers (ETH + ERC-20)
      const inPromise = fetch(network.rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "alchemy_getAssetTransfers",
          params: [
            {
              fromBlock: "0x0",
              toBlock: "latest",
              toAddress: account.address,
              category: ["external", "erc20"],
              withMetadata: true,
              maxCount: "0x19", // 25
            },
          ],
        }),
      }).then((r) => r.json());

      // 2. Fetch outgoing asset transfers (ETH + ERC-20)
      const outPromise = fetch(network.rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "alchemy_getAssetTransfers",
          params: [
            {
              fromBlock: "0x0",
              toBlock: "latest",
              fromAddress: account.address,
              category: ["external", "erc20"],
              withMetadata: true,
              maxCount: "0x19", // 25
            },
          ],
        }),
      }).then((r) => r.json());

      const [inRes, outRes] = await Promise.all([inPromise, outPromise]);

      const inTransfers = inRes?.result?.transfers || [];
      const outTransfers = outRes?.result?.transfers || [];

      const rawItems: OnChainActivityItem[] = [];

      for (const t of inTransfers) {
        const time = t.metadata?.blockTimestamp ? new Date(t.metadata.blockTimestamp).getTime() : Date.now();
        const isReward =
          t.from?.toLowerCase() === (network.kavTokenReward || "").toLowerCase() ||
          t.from?.toLowerCase() === (network.kavToken || "").toLowerCase();

        rawItems.push({
          id: `${t.hash}-${t.uniqueId || "in"}`,
          hash: t.hash,
          type: isReward ? "reward_claim" : "received",
          from: t.from,
          to: t.to,
          value: t.value !== null && t.value !== undefined ? t.value.toString() : "0",
          asset: t.asset || "ETH",
          timestamp: time,
          status: "confirmed",
          category: t.category === "erc20" ? "erc20" : "external",
        });
      }

      for (const t of outTransfers) {
        const time = t.metadata?.blockTimestamp ? new Date(t.metadata.blockTimestamp).getTime() : Date.now();
        rawItems.push({
          id: `${t.hash}-${t.uniqueId || "out"}`,
          hash: t.hash,
          type: "sent",
          from: t.from,
          to: t.to,
          value: t.value !== null && t.value !== undefined ? t.value.toString() : "0",
          asset: t.asset || "ETH",
          timestamp: time,
          status: "confirmed",
          category: t.category === "erc20" ? "erc20" : "external",
        });
      }

      // Merge local pending transactions if not yet present in on-chain transfers
      const seenHashes = new Set(rawItems.map((i) => i.hash.toLowerCase()));
      for (const localTx of transactions) {
        if (!seenHashes.has(localTx.hash.toLowerCase())) {
          rawItems.push({
            id: localTx.hash,
            hash: localTx.hash,
            type:
              localTx.type === "reward_claim"
                ? "reward_claim"
                : localTx.from.toLowerCase() === account.address.toLowerCase()
                ? "sent"
                : "received",
            from: localTx.from,
            to: localTx.to,
            value: localTx.value ? formatBalance(localTx.value, 4) : "0",
            asset: localTx.tokenSymbol || network.nativeCurrency.symbol,
            timestamp: localTx.timestamp,
            status: localTx.status === "confirmed" ? "confirmed" : localTx.status === "failed" ? "failed" : "pending",
            category: localTx.tokenSymbol ? "erc20" : "external",
          });
        }
      }

      // Sort descending by timestamp
      rawItems.sort((a, b) => b.timestamp - a.timestamp);

      setOnChainItems(rawItems);
      setLastFetched(Date.now());
    } catch (err) {
      console.warn("Failed to fetch on-chain activity via Alchemy API:", err);
      // Fallback to local stored transactions
      const fallbackItems: OnChainActivityItem[] = transactions.map((tx) => ({
        id: tx.hash,
        hash: tx.hash,
        type:
          tx.type === "reward_claim"
            ? "reward_claim"
            : tx.from.toLowerCase() === account.address.toLowerCase()
            ? "sent"
            : "received",
        from: tx.from,
        to: tx.to,
        value: tx.value ? formatBalance(tx.value, 4) : "0",
        asset: tx.tokenSymbol || network.nativeCurrency.symbol,
        timestamp: tx.timestamp,
        status: tx.status === "confirmed" ? "confirmed" : tx.status === "failed" ? "failed" : "pending",
        category: tx.tokenSymbol ? "erc20" : "external",
      }));
      setOnChainItems(fallbackItems);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlchemyTransfers();
  }, [account?.address, network?.rpcUrl]);

  return (
    <div className="flex flex-col h-full p-4 overflow-hidden pb-20 select-none">
      {/* Header with Title, Live Indicator & Actions */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-base font-bold text-white">Activity History</h2>
          </div>
          <p className="text-[10px] text-white/60">Live on-chain Sepolia & Alchemy index</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={fetchAlchemyTransfers}
            disabled={loading}
            className="p-1.5 rounded-xl bg-[#221D5E] border border-[#3730AA] text-white/70 hover:text-white transition-all disabled:opacity-50"
            title="Refresh on-chain activity"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#FFC85C]" : ""}`} />
          </button>
          {network.explorerUrl && account?.address && (
            <a
              href={`${network.explorerUrl}/address/${account.address}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#221D5E] border border-[#3730AA] hover:border-[#FF653F]/40 text-[10px] font-semibold text-[#FFC85C] hover:text-white transition-all"
              title="Open account in Sepolia Etherscan"
            >
              <span>Etherscan</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </div>
      </div>

      {loading && onChainItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 text-center p-6 text-white/70">
          <Loader2 className="w-7 h-7 animate-spin text-[#FF653F] mb-2" />
          <p className="text-xs font-semibold text-white">Fetching On-Chain Activity...</p>
          <p className="text-[10px] text-white/50 mt-1">Indexing transactions from Alchemy & Sepolia</p>
        </div>
      ) : onChainItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 text-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-[#221D5E] border border-[#3730AA] flex items-center justify-center mb-3 text-white/50">
            <Clock className="w-6 h-6" />
          </div>
          <p className="text-xs font-semibold text-white">No transactions recorded yet</p>
          <p className="text-[11px] text-white/60 mt-1 max-w-[240px] leading-relaxed">
            Your on-chain transfers, 10 KAY reward claims, and smart contract activities on {network.name} will automatically appear here.
          </p>
          {network.explorerUrl && account?.address && (
            <a
              href={`${network.explorerUrl}/address/${account.address}`}
              target="_blank"
              rel="noreferrer"
              className="mt-4 px-3.5 py-1.5 rounded-xl bg-[#2A2482] text-xs font-semibold text-[#FFC85C] border border-[#3730AA] flex items-center gap-1.5 hover:bg-[#3730AA] transition-all"
            >
              <span>View Address on Etherscan</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      ) : (
        <div className="space-y-2 overflow-y-auto pr-1 flex-1">
          {onChainItems.map((item) => {
            const isReceived = item.type === "received" || item.type === "reward_claim";
            return (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-[#221D5E] border border-[#3730AA] hover:border-[#FF653F]/40 transition-all space-y-2 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        item.type === "reward_claim"
                          ? "bg-[#FFC85C]/20 text-[#FFC85C]"
                          : isReceived
                          ? "bg-emerald-500/20 text-emerald-400"
                          : "bg-[#FF653F]/20 text-[#FF653F]"
                      }`}
                    >
                      {item.type === "reward_claim" ? (
                        <Gift className="w-4 h-4" />
                      ) : isReceived ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white capitalize">
                        {item.type === "reward_claim"
                          ? "Welcome Reward"
                          : isReceived
                          ? "Received"
                          : "Sent"}
                      </span>
                      <p className="text-[10px] text-white/60 font-mono">
                        {isReceived
                          ? item.from
                            ? `From: ${shortenAddress(item.from, 4)}`
                            : "Contract Deposit"
                          : item.to
                          ? `To: ${shortenAddress(item.to, 4)}`
                          : "Smart Contract"}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`text-xs font-black ${
                        isReceived ? "text-emerald-400" : "text-white"
                      }`}
                    >
                      {isReceived ? "+" : "-"}
                      {item.value} {item.asset}
                    </span>
                    <div className="flex items-center justify-end gap-1 mt-0.5">
                      {item.status === "confirmed" && (
                        <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-0.5">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Confirmed
                        </span>
                      )}
                      {item.status === "pending" && (
                        <span className="text-[10px] text-[#FFC85C] font-bold flex items-center gap-0.5">
                          <Loader2 className="w-2.5 h-2.5 animate-spin" /> Pending
                        </span>
                      )}
                      {item.status === "failed" && (
                        <span className="text-[10px] text-red-400 font-bold flex items-center gap-0.5">
                          <XCircle className="w-2.5 h-2.5" /> Failed
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-white/60 pt-1.5 border-t border-white/5">
                  <span>{formatDate(item.timestamp)}</span>

                  {network.explorerUrl && item.hash && (
                    <a
                      href={`${network.explorerUrl}/tx/${item.hash}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1 text-[#FFC85C] hover:underline font-mono"
                      title="View transaction on Sepolia Etherscan"
                    >
                      <span>{shortenAddress(item.hash, 4)}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
