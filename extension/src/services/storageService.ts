import { EncryptedPayload, WalletVaultData } from "../security/cryptoVault";

const VAULT_STORAGE_KEY = "kaywallet_vault";
const SETTINGS_STORAGE_KEY = "kaywallet_settings";
const TX_HISTORY_KEY = "kaywallet_transactions";
const DAPP_PERMISSIONS_KEY = "kaywallet_dapp_permissions";

export interface NetworkConfig {
  name: string;
  chainId: number;
  rpcUrl: string;
  bundlerUrl: string;
  paymasterUrl?: string;
  explorerUrl: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  entryPoint: string;
  factory: string;
}

export interface StoredTransaction {
  hash: string;
  userOpHash?: string;
  type: "send_eth" | "send_token" | "batch" | "contract_call";
  from: string;
  to: string;
  value: string;
  tokenSymbol?: string;
  tokenDecimals?: number;
  timestamp: number;
  status: "pending" | "success" | "reverted";
  chainId: number;
  gasFeeEth?: string;
  isSponsored?: boolean;
}

export interface DAppPermission {
  origin: string;
  title?: string;
  favicon?: string;
  connectedAccount: string;
  grantedAt: number;
}

export interface WalletSettings {
  activeChainId: number;
  autoLockMinutes: number;
  theme: "dark" | "light";
  networks: Record<number, NetworkConfig>;
}

export const SEPOLIA_CONFIG: NetworkConfig = {
  name: "Ethereum Sepolia",
  chainId: 11155111,
  rpcUrl: "https://rpc.sepolia.org",
  bundlerUrl: "https://api.pimlico.io/v2/sepolia/rpc?apikey=public",
  paymasterUrl: "https://api.pimlico.io/v2/sepolia/rpc?apikey=public",
  explorerUrl: "https://sepolia.etherscan.io",
  nativeCurrency: {
    name: "Sepolia Ether",
    symbol: "ETH",
    decimals: 18,
  },
  entryPoint: "0x0000000071727De22E5E9d8BAf0edAc6f37da032",
  factory: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
};

export const HARDHAT_CONFIG: NetworkConfig = {
  name: "Hardhat Localhost",
  chainId: 31337,
  rpcUrl: "http://127.0.0.1:8545",
  bundlerUrl: "http://127.0.0.1:8545",
  explorerUrl: "",
  nativeCurrency: {
    name: "Ether",
    symbol: "ETH",
    decimals: 18,
  },
  entryPoint: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  factory: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
};

const DEFAULT_SETTINGS: WalletSettings = {
  activeChainId: 11155111,
  autoLockMinutes: 15,
  theme: "dark",
  networks: {
    11155111: SEPOLIA_CONFIG,
    31337: HARDHAT_CONFIG,
  },
};

/**
 * Storage adapter handling both browser chrome.storage.local and window.localStorage fallback
 */
export const storage = {
  async get<T>(key: string): Promise<T | null> {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      const res = await chrome.storage.local.get(key);
      return res[key] ?? null;
    }
    const val = localStorage.getItem(key);
    return val ? JSON.parse(val) : null;
  },

  async set<T>(key: string, value: T): Promise<void> {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      await chrome.storage.local.set({ [key]: value });
      return;
    }
    localStorage.setItem(key, JSON.stringify(value));
  },

  async remove(key: string): Promise<void> {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      await chrome.storage.local.remove(key);
      return;
    }
    localStorage.removeItem(key);
  },
};

export class StorageService {
  static async hasVault(): Promise<boolean> {
    const vault = await storage.get<EncryptedPayload>(VAULT_STORAGE_KEY);
    return vault !== null;
  }

  static async getEncryptedVault(): Promise<EncryptedPayload | null> {
    return await storage.get<EncryptedPayload>(VAULT_STORAGE_KEY);
  }

  static async saveEncryptedVault(vault: EncryptedPayload): Promise<void> {
    await storage.set(VAULT_STORAGE_KEY, vault);
  }

  static async getSettings(): Promise<WalletSettings> {
    const s = await storage.get<WalletSettings>(SETTINGS_STORAGE_KEY);
    return s || DEFAULT_SETTINGS;
  }

  static async updateSettings(settings: Partial<WalletSettings>): Promise<WalletSettings> {
    const current = await this.getSettings();
    const updated = { ...current, ...settings };
    await storage.set(SETTINGS_STORAGE_KEY, updated);
    return updated;
  }

  static async getTransactions(accountAddress: string): Promise<StoredTransaction[]> {
    const all = await storage.get<Record<string, StoredTransaction[]>>(TX_HISTORY_KEY) || {};
    return all[accountAddress.toLowerCase()] || [];
  }

  static async addTransaction(tx: StoredTransaction): Promise<void> {
    const all = await storage.get<Record<string, StoredTransaction[]>>(TX_HISTORY_KEY) || {};
    const key = tx.from.toLowerCase();
    const list = all[key] || [];
    // Prepend new transaction
    list.unshift(tx);
    all[key] = list.slice(0, 50); // Store last 50 transactions per account
    await storage.set(TX_HISTORY_KEY, all);
  }

  static async getDAppPermissions(): Promise<DAppPermission[]> {
    return (await storage.get<DAppPermission[]>(DAPP_PERMISSIONS_KEY)) || [];
  }

  static async addDAppPermission(perm: DAppPermission): Promise<void> {
    const list = await this.getDAppPermissions();
    const filtered = list.filter((p) => p.origin !== perm.origin);
    filtered.push(perm);
    await storage.set(DAPP_PERMISSIONS_KEY, filtered);
  }

  static async removeDAppPermission(origin: string): Promise<void> {
    const list = await this.getDAppPermissions();
    const filtered = list.filter((p) => p.origin !== origin);
    await storage.set(DAPP_PERMISSIONS_KEY, filtered);
  }
}
