import React, { useState, useEffect, useRef } from "react";
import { Navbar } from "../../src/components/Navbar";
import { Navigation, TabType } from "../../src/components/Navigation";
import { Welcome } from "../../src/pages/Welcome";
import { CreateWallet } from "../../src/pages/CreateWallet";
import { VerifyMnemonic } from "../../src/pages/VerifyMnemonic";
import { ImportWallet } from "../../src/pages/ImportWallet";
import { Unlock } from "../../src/pages/Unlock";
import { Dashboard, TokenItem } from "../../src/pages/Dashboard";
import { SendPage } from "../../src/pages/Send";
import { Receive } from "../../src/pages/Receive";
import { BatchSend } from "../../src/pages/BatchSend";
import { AddToken } from "../../src/pages/AddToken";
import { Activity } from "../../src/pages/Activity";
import { SecurityDashboard } from "../../src/pages/SecurityDashboard";
import { DApps } from "../../src/pages/DApps";
import { Settings } from "../../src/pages/Settings";
import {
  StorageService,
  SEPOLIA_CONFIG,
  NetworkConfig,
  StoredTransaction,
  DAppPermission,
} from "../../src/services/storageService";
import { VerificationService, REWARD_ABI } from "../../src/services/verificationService";
import { AccountManager } from "../../src/wallet/accountManager";
import { ERC20_ABI } from "../../src/wallet/userOpService";
import { decryptVault } from "../../src/security/cryptoVault";
import {
  createPublicClient,
  http,
  type Address,
  type Hex,
  parseEther,
  parseUnits,
  formatUnits,
  encodeFunctionData,
} from "viem";

export const App: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [hasVault, setHasVault] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [activeAccount, setActiveAccount] = useState<{
    address: string;
    ownerAddress: string;
    name: string;
    index: number;
    salt: string;
  } | null>(null);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [activeChainId, setActiveChainId] = useState(11155111);
  const [network, setNetwork] = useState<NetworkConfig>(SEPOLIA_CONFIG);
  const [allNetworks, setAllNetworks] = useState<Record<number, NetworkConfig>>({
    11155111: SEPOLIA_CONFIG,
  });

  // UI Navigation Flow
  const [view, setView] = useState<
    "welcome" | "create" | "verify" | "import" | "unlock" | "main"
  >("welcome");
  const [currentTab, setCurrentTab] = useState<TabType>("wallet");
  const [settingsTab, setSettingsTab] = useState<"network" | "accounts" | "export">("network");
  const [subView, setSubView] = useState<"send" | "receive" | "batch" | "addToken" | null>(null);
  const [sendDefaultToken, setSendDefaultToken] = useState<string | undefined>(undefined);

  // Setup state for new wallet creation
  const [pendingMnemonic, setPendingMnemonic] = useState("");
  const [pendingPassword, setPendingPassword] = useState("");

  // Blockchain balances & stats
  const [ethBalance, setEthBalance] = useState<bigint>(0n);
  const [tokens, setTokens] = useState<TokenItem[]>([]);
  const [isDeployed, setIsDeployed] = useState(false);
  const [transactions, setTransactions] = useState<StoredTransaction[]>([]);
  const [dappPermissions, setDappPermissions] = useState<DAppPermission[]>([]);
  const [autoLockMinutes, setAutoLockMinutes] = useState(15);

  // Reward System State
  const [rewardStatus, setRewardStatus] = useState<
    "unclaimed" | "verifying" | "verified" | "processing" | "received" | "failed"
  >("unclaimed");
  const [rewardTxHash, setRewardTxHash] = useState<string | undefined>(undefined);

  const loadingDataRef = useRef(false);

  useEffect(() => {
    initWalletState();
  }, []);

  // Automatic live balance updates: polls every 5s and listens for background confirmations
  useEffect(() => {
    if (!isUnlocked || !activeAccount) return;

    loadAccountData();

    const intervalId = setInterval(() => {
      loadAccountData();
    }, 5000);

    const handleRuntimeMessage = (message: any) => {
      if (
        message?.type === "TRANSACTION_CONFIRMED" ||
        message?.type === "REFRESH_BALANCE" ||
        message?.type === "TX_STATUS_UPDATED"
      ) {
        loadAccountData();
      }
    };

    if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.addListener(handleRuntimeMessage);
    }

    return () => {
      clearInterval(intervalId);
      if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
        chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
      }
    };
  }, [isUnlocked, activeAccount?.address, network?.chainId, network?.rpcUrl]);

  const initWalletState = async () => {
    try {
      const settings = await StorageService.getSettings();
      setAllNetworks(settings.networks);
      setActiveChainId(settings.activeChainId);
      setNetwork(settings.networks[settings.activeChainId] || SEPOLIA_CONFIG);
      setAutoLockMinutes(settings.autoLockMinutes || 15);

      const status = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
      setHasVault(status.hasVault);
      setIsUnlocked(status.isUnlocked);

      if (!status.hasVault) {
        setView("welcome");
      } else if (!status.isUnlocked) {
        setView("unlock");
      } else {
        setActiveAccount(status.activeAccount);
        setAccounts(status.accounts);
        setView("main");
      }
    } catch {
      setView("welcome");
    } finally {
      setLoading(false);
    }
  };

  const loadAccountData = async () => {
    if (!activeAccount) return;
    if (loadingDataRef.current) return;
    loadingDataRef.current = true;
    const accountMgr = new AccountManager(network);
    const client = createPublicClient({ transport: http(network.rpcUrl) });

    try {
      // 1. ETH Balance
      const bal = await accountMgr.getBalance(activeAccount.address as Address);
      setEthBalance(bal);

      // 2. Deployment status
      const deployed = await accountMgr.isAccountDeployed(activeAccount.address as Address);
      setIsDeployed(deployed);

      // 3. Transactions
      const txs = await StorageService.getTransactions(activeAccount.address);
      setTransactions(txs);

      // 4. DApp permissions
      const perms = await StorageService.getDAppPermissions();
      setDappPermissions(perms);

      // 5. Token balances: Native KAY + Custom Tokens
      const tokenList: TokenItem[] = [];

      // KavToken (KAY)
      if (network.kavToken) {
        try {
          const rawKayBal = await client.readContract({
            address: network.kavToken as Address,
            abi: ERC20_ABI,
            functionName: "balanceOf",
            args: [activeAccount.address as Address],
          });
          tokenList.push({
            symbol: "KAY",
            name: "KavToken",
            balance: formatUnits(rawKayBal as bigint, 18),
            address: network.kavToken,
            decimals: 18,
            isCustom: false,
          });
        } catch (e) {
          console.warn("Failed to load KAY balance:", e);
          tokenList.push({
            symbol: "KAY",
            name: "KavToken",
            balance: "0.0",
            address: network.kavToken,
            decimals: 18,
            isCustom: false,
          });
        }
      }

      // Custom Tokens from storage
      const customTokens = await StorageService.getCustomTokens(network.chainId);
      for (const ct of customTokens) {
        try {
          const rawBal = await client.readContract({
            address: ct.address as Address,
            abi: ERC20_ABI,
            functionName: "balanceOf",
            args: [activeAccount.address as Address],
          });
          tokenList.push({
            symbol: ct.symbol,
            name: ct.name,
            balance: formatUnits(rawBal as bigint, ct.decimals),
            address: ct.address,
            decimals: ct.decimals,
            isCustom: true,
          });
        } catch (e) {
          console.warn(`Failed to load balance for token ${ct.symbol}:`, e);
          tokenList.push({
            symbol: ct.symbol,
            name: ct.name,
            balance: "0.0",
            address: ct.address,
            decimals: ct.decimals,
            isCustom: true,
          });
        }
      }

      setTokens(tokenList);

      // 6. Check Welcome Reward Claim Status
      if (network.kavTokenReward) {
        try {
          const hasClaimed = await VerificationService.checkHasClaimed(
            network,
            activeAccount.address as Address
          );
          if (hasClaimed) {
            setRewardStatus("received");
          } else if (rewardStatus !== "processing" && rewardStatus !== "verifying") {
            setRewardStatus("unclaimed");
          }
        } catch (e) {
          console.warn("Failed checking reward status:", e);
        }
      }
    } catch (err) {
      console.warn("Failed loading account data:", err);
    } finally {
      loadingDataRef.current = false;
    }
  };

  // --- WALLET CREATION & RESTORE HANDLERS ---
  const handleProceedToVerify = (mnemonic: string, password: string) => {
    setPendingMnemonic(mnemonic);
    setPendingPassword(password);
    setView("verify");
  };

  const handleVerifiedMnemonic = async () => {
    setLoading(true);
    try {
      const res = await chrome.runtime.sendMessage({
        type: "CREATE_VAULT",
        credential: pendingMnemonic,
        password: pendingPassword,
        isImport: false,
      });

      if (res.success) {
        setIsUnlocked(true);
        setHasVault(true);
        setActiveAccount(res.vault.accounts[0]);
        setAccounts(res.vault.accounts);
        setView("main");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleImportCredential = async (credential: string, password: string) => {
    setLoading(true);
    try {
      const res = await chrome.runtime.sendMessage({
        type: "IMPORT_VAULT",
        credential,
        password,
        isImport: true,
      });

      if (res.success) {
        setIsUnlocked(true);
        setHasVault(true);
        setActiveAccount(res.vault.accounts[0]);
        setAccounts(res.vault.accounts);
        setView("main");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUnlock = async (password: string): Promise<boolean> => {
    const res = await chrome.runtime.sendMessage({
      type: "UNLOCK_WALLET",
      password,
    });

    if (res.success) {
      setIsUnlocked(true);
      setActiveAccount(res.vault.accounts[res.vault.activeAccountIndex || 0]);
      setAccounts(res.vault.accounts);
      setView("main");
      return true;
    }
    return false;
  };

  const handleLock = async () => {
    await chrome.runtime.sendMessage({ type: "LOCK_WALLET" });
    setIsUnlocked(false);
    setView("unlock");
  };

  // --- TRANSACTION HANDLERS ---
  const handleExecuteSend = async (params: {
    recipient: string;
    amount: string;
    tokenAddress?: string;
    decimals: number;
    tokenSymbol?: string;
  }) => {
    if (!activeAccount) throw new Error("No active account");

    const isToken = !!params.tokenAddress;
    const value = isToken ? 0n : parseEther(params.amount);
    const dest = (isToken ? params.tokenAddress : params.recipient) as Address;

    const funcData = isToken
      ? encodeFunctionData({
          abi: ERC20_ABI,
          functionName: "transfer",
          args: [params.recipient as Address, parseUnits(params.amount, params.decimals)],
        })
      : "0x";

    const res = await chrome.runtime.sendMessage({
      type: "KAYWALLET_RPC_REQUEST",
      origin: "kaywallet-internal",
      payload: {
        method: "eth_sendTransaction",
        params: [
          {
            from: activeAccount.address,
            to: dest,
            value: value.toString(),
            data: funcData,
          },
        ],
      },
    });

    if (res.error) {
      throw new Error(res.error.message);
    }

    // Refresh balances immediately and schedule stepped polls to catch block inclusion
    loadAccountData();
    setTimeout(() => loadAccountData(), 2500);
    setTimeout(() => loadAccountData(), 6000);
    setTimeout(() => loadAccountData(), 12000);

    return {
      txHash: res.result,
      isSponsored: false,
    };
  };

  const handleExecuteBatch = async (items: { recipient: string; amount: string }[]) => {
    if (!activeAccount) throw new Error("No active account");
    let lastHash = "";
    for (const it of items) {
      const res = await handleExecuteSend({
        recipient: it.recipient,
        amount: it.amount,
        decimals: 18,
        tokenSymbol: "ETH",
      });
      lastHash = res.txHash;
    }
    await loadAccountData();
    return { txHash: lastHash };
  };

  // --- REWARD CLAIM HANDLER ---
  const handleClaimReward = async () => {
    if (!activeAccount || !network.kavTokenReward) return;
    try {
      setRewardStatus("verifying");
      // 1. Authorize eligibility and generate verification voucher
      const voucher = await VerificationService.authorizeRewardClaim(
        network,
        activeAccount.address as Address
      );
      setRewardStatus("verified");

      // 2. Submit claim transaction directly on Sepolia (User pays gas)
      setRewardStatus("processing");
      const funcData = encodeFunctionData({
        abi: REWARD_ABI,
        functionName: "claimReward",
        args: [voucher.amount, voucher.expiry, voucher.nonce, voucher.signature],
      });

      const res = await chrome.runtime.sendMessage({
        type: "KAYWALLET_RPC_REQUEST",
        origin: "kaywallet-internal",
        payload: {
          method: "eth_sendTransaction",
          params: [
            {
              from: activeAccount.address,
              to: network.kavTokenReward,
              value: "0",
              data: funcData,
            },
          ],
        },
      });

      if (res.error) {
        throw new Error(res.error.message);
      }

      const txHash = res.result;
      setRewardTxHash(txHash);
      setRewardStatus("received");

      // Record transaction
      await StorageService.addTransaction({
        hash: txHash,
        userOpHash: txHash,
        type: "reward_claim",
        from: network.kavTokenReward,
        to: activeAccount.address,
        value: "10000000000000000000",
        tokenSymbol: "KAY",
        tokenDecimals: 18,
        timestamp: Date.now(),
        status: "confirmed",
        chainId: network.chainId,
      });

      // Refresh balances immediately and schedule stepped polls to catch block inclusion
      loadAccountData();
      setTimeout(() => loadAccountData(), 2500);
      setTimeout(() => loadAccountData(), 6000);
      setTimeout(() => loadAccountData(), 12000);
    } catch (err: any) {
      console.error("Reward claim failed:", err);
      const msg = err?.message || String(err) || "";
      if (
        msg.includes("insufficient funds") ||
        msg.toLowerCase().includes("balance") ||
        msg.includes("exceeds allowance")
      ) {
        alert("Insufficient Sepolia ETH for gas. Please fund your wallet address with Sepolia ETH first to claim rewards.");
      } else {
        alert(`Reward claim failed: ${msg}`);
      }
      setRewardStatus("unclaimed");
    }
  };

  // --- SWAP INTEGRATION HANDLER ---
  const handleSwap = () => {
    const swapUrl = "https://kayswapp.netlify.app/";
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: swapUrl });
    } else {
      window.open(swapUrl, "_blank", "noopener,noreferrer");
    }
  };

  // --- TOKEN REMOVAL HANDLER ---
  const handleRemoveToken = async (tokenAddress: string) => {
    await StorageService.removeCustomToken(network.chainId, tokenAddress);
    await loadAccountData();
  };

  // --- SECURITY POLICY HANDLERS ---
  const handleSaveSpendingLimit = async ({
    token,
    singleLimit,
    dailyLimit,
  }: {
    token: string;
    singleLimit: string;
    dailyLimit: string;
  }) => {
    console.log("Saving spending limit:", token, singleLimit, dailyLimit);
  };

  const handleSetupGuardians = async ({
    guardians,
    threshold,
    delaySeconds,
  }: {
    guardians: string[];
    threshold: number;
    delaySeconds: number;
  }) => {
    console.log("Setting up guardians:", guardians, threshold, delaySeconds);
  };

  const handleCancelRecovery = async () => {
    console.log("Cancelling recovery proposal");
  };

  // --- NETWORK & ACCOUNT SWITCHING ---
  const handleSwitchNetwork = async (chainId: number) => {
    const net = allNetworks[chainId];
    if (net) {
      setActiveChainId(chainId);
      setNetwork(net);
      await StorageService.updateSettings({ activeChainId: chainId });
    }
  };

  const handleSwitchAccount = async (index: number) => {
    if (accounts[index]) {
      setActiveAccount(accounts[index]);
      try {
        const res = await chrome.runtime.sendMessage({
          type: "SWITCH_ACCOUNT",
          index,
        });
        if (res && res.success) {
          setActiveAccount(res.activeAccount);
        }
      } catch (e) {
        console.warn("Failed to notify background about switch account:", e);
      }
    }
  };

  const handleAddAccount = async () => {
    try {
      const res = await chrome.runtime.sendMessage({
        type: "ADD_ACCOUNT",
      });
      if (res && res.success) {
        setAccounts(res.accounts);
        setActiveAccount(res.account);
      } else {
        alert("Failed to add account: " + (res?.error || "Unknown error"));
      }
    } catch (err: any) {
      alert("Failed to create new account: " + err.message);
    }
  };

  const handleRenameAccount = async (index: number, newName: string, address?: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    try {
      const res = await chrome.runtime.sendMessage({
        type: "RENAME_ACCOUNT",
        index,
        address: address || activeAccount?.address,
        name: trimmed,
      });
      if (res?.success) {
        if (res.updatedAccounts && Array.isArray(res.updatedAccounts)) {
          setAccounts(res.updatedAccounts);
          const currentActive = res.updatedAccounts.find(
            (a: any) =>
              (address && a.address.toLowerCase() === address.toLowerCase()) ||
              a.index === index ||
              (activeAccount && a.address.toLowerCase() === activeAccount.address.toLowerCase())
          );
          if (currentActive) {
            setActiveAccount(currentActive);
          }
        } else {
          setAccounts((prev) =>
            prev.map((acc, i) =>
              i === index || (address && acc.address.toLowerCase() === address.toLowerCase())
                ? { ...acc, name: trimmed }
                : acc
            )
          );
          if (
            activeAccount &&
            (activeAccount.index === index ||
              (address && activeAccount.address.toLowerCase() === address.toLowerCase()))
          ) {
            setActiveAccount((prev) => (prev ? { ...prev, name: trimmed } : null));
          }
        }
      }
    } catch (err) {
      console.error("Failed to rename account:", err);
    }
  };

  const handleExportSecret = async (password: string): Promise<string> => {
    const enc = await StorageService.getEncryptedVault();
    if (!enc) throw new Error("Vault not found");
    const decrypted = await decryptVault(enc, password);
    return decrypted.mnemonic || decrypted.privateKeys?.[activeAccount?.address || ""] || "No secret found";
  };

  const handleRevokeDApp = async (origin: string) => {
    await StorageService.removeDAppPermission(origin);
    const updated = await StorageService.getDAppPermissions();
    setDappPermissions(updated);
  };

  // RENDER ROUTING
  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-[#1A163B] text-[#FF653F]">
        <div className="w-8 h-8 rounded-full border-2 border-[#FF653F] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (view === "welcome") {
    return (
      <Welcome
        onCreateNew={() => setView("create")}
        onImport={() => setView("import")}
      />
    );
  }

  if (view === "create") {
    return (
      <CreateWallet
        onBack={() => setView("welcome")}
        onProceedToVerify={handleProceedToVerify}
      />
    );
  }

  if (view === "verify") {
    return (
      <VerifyMnemonic
        mnemonic={pendingMnemonic}
        onBack={() => setView("create")}
        onVerified={handleVerifiedMnemonic}
      />
    );
  }

  if (view === "import") {
    return (
      <ImportWallet
        onBack={() => setView("welcome")}
        onImport={handleImportCredential}
      />
    );
  }

  if (view === "unlock") {
    return (
      <Unlock
        onUnlock={handleUnlock}
        onReset={() => setView("welcome")}
      />
    );
  }

  // Subview modal overrides
  if (subView === "send") {
    return (
      <SendPage
        network={network}
        userAddress={activeAccount?.address}
        ethBalance={ethBalance}
        tokens={tokens}
        defaultTokenAddress={sendDefaultToken}
        onBack={() => {
          setSendDefaultToken(undefined);
          setSubView(null);
        }}
        onExecuteSend={handleExecuteSend}
      />
    );
  }

  if (subView === "batch") {
    return (
      <BatchSend
        network={network}
        ethBalance={ethBalance}
        onBack={() => setSubView(null)}
        onExecuteBatch={handleExecuteBatch}
      />
    );
  }

  if (subView === "receive") {
    return (
      <Receive
        account={activeAccount!}
        network={network}
        onBack={() => setSubView(null)}
      />
    );
  }

  if (subView === "addToken") {
    return (
      <AddToken
        network={network}
        onBack={() => setSubView(null)}
        onTokenAdded={async () => {
          setSubView(null);
          await loadAccountData();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#1A163B] select-none overflow-hidden">
      <Navbar
        network={network}
        account={activeAccount}
        onLock={handleLock}
        onOpenNetworks={() => {
          setSettingsTab("network");
          setCurrentTab("settings");
        }}
        onOpenAccounts={() => {
          setSettingsTab("accounts");
          setCurrentTab("settings");
        }}
      />

      <main className="flex-1 overflow-y-auto">
        {currentTab === "wallet" && (
          <Dashboard
            account={activeAccount!}
            network={network}
            ethBalance={ethBalance}
            tokens={tokens}
            recentTransactions={transactions}
            rewardStatus={rewardStatus}
            rewardTxHash={rewardTxHash}
            onRefresh={loadAccountData}
            onSend={(defaultToken) => {
              setSendDefaultToken(defaultToken);
              setSubView("send");
            }}
            onReceive={() => setSubView("receive")}
            onSwap={handleSwap}
            onAddToken={() => setSubView("addToken")}
            onRemoveToken={handleRemoveToken}
            onClaimReward={handleClaimReward}
            onOpenTransactionDetails={() => setCurrentTab("activity")}
            onRenameAccount={handleRenameAccount}
          />
        )}

        {currentTab === "activity" && (
          <Activity
            transactions={transactions}
            network={network}
            account={activeAccount!}
          />
        )}

        {currentTab === "security" && (
          <SecurityDashboard
            account={activeAccount!}
            network={network}
            autoLockMinutes={autoLockMinutes}
            onUpdateAutoLock={async (mins) => {
              setAutoLockMinutes(mins);
              await StorageService.updateSettings({ autoLockMinutes: mins });
            }}
            onSaveSpendingLimit={handleSaveSpendingLimit}
            onSetupGuardians={handleSetupGuardians}
            onCancelRecovery={handleCancelRecovery}
          />
        )}

        {currentTab === "dapps" && (
          <DApps
            permissions={dappPermissions}
            onRevoke={handleRevokeDApp}
          />
        )}

        {currentTab === "settings" && (
          <Settings
            currentNetwork={network}
            allNetworks={allNetworks}
            onSwitchNetwork={handleSwitchNetwork}
            accounts={accounts}
            activeAccountIndex={activeAccount?.index || 0}
            onSwitchAccount={handleSwitchAccount}
            onAddAccount={handleAddAccount}
            onExportSecret={handleExportSecret}
            onRenameAccount={handleRenameAccount}
            initialTab={settingsTab}
          />
        )}
      </main>

      <Navigation currentTab={currentTab} onChangeTab={setCurrentTab} />
    </div>
  );
};
