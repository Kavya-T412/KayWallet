import React, { useState, useEffect } from "react";
import { Navbar } from "../../src/components/Navbar";
import { Navigation, TabType } from "../../src/components/Navigation";
import { Welcome } from "../../src/pages/Welcome";
import { CreateWallet } from "../../src/pages/CreateWallet";
import { VerifyMnemonic } from "../../src/pages/VerifyMnemonic";
import { ImportWallet } from "../../src/pages/ImportWallet";
import { Unlock } from "../../src/pages/Unlock";
import { Dashboard } from "../../src/pages/Dashboard";
import { SendPage } from "../../src/pages/Send";
import { Receive } from "../../src/pages/Receive";
import { BatchSend } from "../../src/pages/BatchSend";
import { Activity } from "../../src/pages/Activity";
import { SecurityDashboard } from "../../src/pages/SecurityDashboard";
import { DApps } from "../../src/pages/DApps";
import { Settings } from "../../src/pages/Settings";
import {
  StorageService,
  SEPOLIA_CONFIG,
  HARDHAT_CONFIG,
  NetworkConfig,
  StoredTransaction,
  DAppPermission,
} from "../../src/services/storageService";
import { AccountManager } from "../../src/wallet/accountManager";
import { UserOpService, ERC20_ABI } from "../../src/wallet/userOpService";
import { getOwnerAccount, decryptVault } from "../../src/security/cryptoVault";
import { type Address, type Hex, parseEther, parseUnits, formatUnits, encodeFunctionData } from "viem";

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
    31337: HARDHAT_CONFIG,
  });

  // UI Navigation Flow
  const [view, setView] = useState<
    "welcome" | "create" | "verify" | "import" | "unlock" | "main"
  >("welcome");
  const [currentTab, setCurrentTab] = useState<TabType>("wallet");
  const [subView, setSubView] = useState<"send" | "receive" | "batch" | null>(null);

  // Setup state for new wallet creation
  const [pendingMnemonic, setPendingMnemonic] = useState("");
  const [pendingPassword, setPendingPassword] = useState("");

  // Blockchain balances & stats
  const [ethBalance, setEthBalance] = useState<bigint>(0n);
  const [tokenBalances, setTokenBalances] = useState<
    { symbol: string; balance: string; address: string; decimals: number }[]
  >([]);
  const [isDeployed, setIsDeployed] = useState(false);
  const [transactions, setTransactions] = useState<StoredTransaction[]>([]);
  const [dappPermissions, setDappPermissions] = useState<DAppPermission[]>([]);
  const [autoLockMinutes, setAutoLockMinutes] = useState(15);

  useEffect(() => {
    initWalletState();
  }, []);

  useEffect(() => {
    if (isUnlocked && activeAccount) {
      loadAccountData();
    }
  }, [isUnlocked, activeAccount, network]);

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
    const accountMgr = new AccountManager(network);

    try {
      // 1. Balance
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
    } catch (err) {
      console.warn("Failed loading account data:", err);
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
  }) => {
    if (!activeAccount) throw new Error("No active account");

    const enc = await StorageService.getEncryptedVault();
    if (!enc) throw new Error("Vault not found");

    // Fetch credential from background or vault
    const userOpService = new UserOpService(network);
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

    // Refresh balances
    loadAccountData();

    return {
      txHash: res.result,
      isSponsored: false,
    };
  };

  const handleExecuteBatch = async (items: { recipient: string; amount: string }[]) => {
    if (!activeAccount) throw new Error("No active account");

    const dests = items.map((it) => it.recipient as Address);
    const values = items.map((it) => parseEther(it.amount));
    const funcs = items.map(() => "0x" as Hex);

    const userOpService = new UserOpService(network);
    const userOp = await userOpService.buildBatchUserOp(
      activeAccount.address as Address,
      activeAccount.ownerAddress as Address,
      dests,
      values,
      funcs,
      BigInt(activeAccount.salt || "0")
    );

    const res = await chrome.runtime.sendMessage({
      type: "KAYWALLET_RPC_REQUEST",
      origin: "kaywallet-internal",
      payload: {
        method: "eth_sendTransaction",
        params: [
          {
            from: activeAccount.address,
            to: dests[0],
            value: values[0].toString(),
            data: "0x",
          },
        ],
      },
    });

    if (res.error) throw new Error(res.error.message);
    loadAccountData();
    return { txHash: res.result };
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
    // In production, execute against SpendingLimitModule contract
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

  const handleSwitchAccount = (index: number) => {
    if (accounts[index]) {
      setActiveAccount(accounts[index]);
    }
  };

  const handleAddAccount = async () => {
    const accountMgr = new AccountManager(network);
    const nextIndex = accounts.length;
    const nextSalt = BigInt(nextIndex);

    const newSmartAddress = await accountMgr.computeAccountAddress(
      activeAccount!.ownerAddress as Address,
      nextSalt
    );

    const newAcc = {
      address: newSmartAddress,
      ownerAddress: activeAccount!.ownerAddress,
      index: nextIndex,
      name: `Smart Account ${nextIndex + 1}`,
      salt: nextSalt.toString(),
    };

    const updated = [...accounts, newAcc];
    setAccounts(updated);
    setActiveAccount(newAcc);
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
      <div className="flex items-center justify-center h-full bg-background text-primary">
        <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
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
        ethBalance={ethBalance}
        tokenBalances={tokenBalances}
        onBack={() => setSubView(null)}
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
        isDeployed={isDeployed}
        onBack={() => setSubView(null)}
      />
    );
  }

  return (
    <div className="flex flex-col h-full bg-background select-none overflow-hidden">
      <Navbar
        network={network}
        account={activeAccount}
        onLock={handleLock}
        onOpenNetworks={() => setCurrentTab("settings")}
        onOpenAccounts={() => setCurrentTab("settings")}
      />

      <main className="flex-1 overflow-y-auto">
        {currentTab === "wallet" && (
          <Dashboard
            account={activeAccount!}
            network={network}
            ethBalance={ethBalance}
            tokenBalances={tokenBalances}
            isDeployed={isDeployed}
            onRefresh={loadAccountData}
            onSend={() => setSubView("send")}
            onReceive={() => setSubView("receive")}
            onBatchSend={() => setSubView("batch")}
            onSecurity={() => setCurrentTab("security")}
          />
        )}

        {currentTab === "activity" && (
          <Activity transactions={transactions} network={network} />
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
          />
        )}
      </main>

      <Navigation currentTab={currentTab} onChangeTab={setCurrentTab} />
    </div>
  );
};
