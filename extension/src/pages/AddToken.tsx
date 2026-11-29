import React, { useState } from "react";
import { ArrowLeft, Plus, AlertCircle, CheckCircle2, Loader2, Coins } from "lucide-react";
import { createPublicClient, http, isAddress, type Address } from "viem";
import { NetworkConfig, CustomToken, StorageService } from "../services/storageService";
import { ERC20_ABI } from "../wallet/userOpService";

interface AddTokenProps {
  network: NetworkConfig;
  onBack: () => void;
  onTokenAdded: (token: CustomToken) => void;
}

export const AddToken: React.FC<AddTokenProps> = ({ network, onBack, onTokenAdded }) => {
  const [contractAddress, setContractAddress] = useState("");
  const [symbol, setSymbol] = useState("");
  const [name, setName] = useState("");
  const [decimals, setDecimals] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fetched, setFetched] = useState(false);

  const handleAddressChange = async (val: string) => {
    const trimmed = val.trim();
    setContractAddress(trimmed);
    setError("");
    setFetched(false);
    setSymbol("");
    setName("");
    setDecimals(null);

    if (!isAddress(trimmed)) return;

    setLoading(true);
    const client = createPublicClient({ transport: http(network.rpcUrl) });

    try {
      // 1. Verify contract exists
      const bytecode = await client.getBytecode({ address: trimmed as Address });
      if (!bytecode || bytecode === "0x") {
        setError("Address is not a smart contract on this network");
        return;
      }

      // 2. Fetch ERC-20 metadata
      const sym = await client.readContract({
        address: trimmed as Address,
        abi: ERC20_ABI,
        functionName: "symbol",
      }).catch(() => "TOKEN");

      const [tokenName, tokenDecimals] = await Promise.all([
        client.readContract({
          address: trimmed as Address,
          abi: ERC20_ABI,
          functionName: "name",
        }).catch(() => sym),
        client.readContract({
          address: trimmed as Address,
          abi: ERC20_ABI,
          functionName: "decimals",
        }).catch(() => 18),
      ]);

      setSymbol(sym);
      setName(tokenName || sym);
      setDecimals(Number(tokenDecimals));
      setDecimals(tokenDecimals);
      setFetched(true);
    } catch (err: any) {
      setError("Contract does not implement the standard ERC-20 token interface");
    } finally {
      setLoading(false);
    }
  };

  const handleAddToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fetched || !symbol || decimals === null) return;

    setSaving(true);
    try {
      const existing = await StorageService.getCustomTokens(network.chainId);
      if (existing.some((t) => t.address.toLowerCase() === contractAddress.toLowerCase())) {
        setError("Token has already been added to your wallet");
        return;
      }

      const newToken: CustomToken = {
        address: contractAddress,
        symbol,
        name,
        decimals,
        chainId: network.chainId,
        addedAt: Date.now(),
      };

      await StorageService.addCustomToken(newToken);
      onTokenAdded(newToken);
      onBack();
    } catch (err: any) {
      setError(err.message || "Failed to add token");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full p-4 justify-between">
      <div>
        <div className="flex items-center gap-2 mb-4">
          <button onClick={onBack} className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-bold text-foreground">Import Custom Token</h2>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed mb-4">
          Add any ERC-20 token on {network.name} by entering its contract address. Token balances are verified directly on-chain.
        </p>

        <form onSubmit={handleAddToken} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground">Token Contract Address</label>
            <div className="relative">
              <input
                type="text"
                value={contractAddress}
                onChange={(e) => handleAddressChange(e.target.value)}
                placeholder="0x..."
                className="w-full px-3 py-2.5 rounded-xl bg-card border border-border focus:border-primary focus:outline-none text-xs font-mono text-foreground pr-8"
                required
              />
              {loading && (
                <div className="absolute right-2.5 top-3">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                </div>
              )}
            </div>
          </div>

          {fetched && (
            <div className="p-3.5 rounded-xl bg-card border border-primary/30 space-y-2 text-xs animate-in fade-in">
              <div className="flex items-center gap-2 text-primary font-semibold">
                <Coins className="w-4 h-4" />
                <span>Token Details Detected</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-border/40">
                <div>
                  <span className="text-muted-foreground">Symbol:</span>
                  <p className="font-bold text-foreground">{symbol}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Decimals:</span>
                  <p className="font-bold text-foreground">{decimals}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground">Name:</span>
                  <p className="font-medium text-foreground">{name}</p>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-1.5 p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!fetched || saving}
            className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-primary/20 mt-4"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Importing Token...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Add Token
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
