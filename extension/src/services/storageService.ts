import { EncryptedPayload, WalletVaultData } from "../security/cryptoVault";
import contractsMetadata from "../constants/contracts.json";

const VAULT_STORAGE_KEY = "kaywallet_vault";
const SETTINGS_STORAGE_KEY = "kaywallet_settings";
const TX_HISTORY_KEY = "kaywallet_transactions";
const DAPP_PERMISSIONS_KEY = "kaywallet_dapp_permissions";
const CUSTOM_TOKENS_KEY = "kaywallet_custom_tokens";

export interface NetworkConfig {
  name: string;
  chainId: number;
  rpcUrl: string;
  bundlerUrl?: string;
  paymasterUrl?: string;
  explorerUrl: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  entryPoint: string;
  factory: string;
  kavToken: string;
  kavTokenReward: string;
}

export interface CustomToken {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  chainId: number;
  addedAt: number;
}

export interface StoredTransaction {
  hash: string;
  userOpHash?: string;
  type: "send_eth" | "send_token" | "batch" | "contract_call" | "reward_claim";
  from: string;
  to: string;
  value: string;
  tokenSymbol?: string;
  tokenDecimals?: number;
  timestamp: number;
  status: "pending" | "processing" | "confirmed" | "failed";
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
  rpcUrl: "https://eth-sepolia.g.alchemy.com/v2/ivn1pyvI9XKDlq_0bKxTj",
  explorerUrl: "https://sepolia.etherscan.io",
  nativeCurrency: {
    name: "Sepolia Ether",
    symbol: "ETH",
    decimals: 18,
  },
  entryPoint: "0x0000000071727De22E5E9d8BAf0edAc6f37da032",
  factory: contractsMetadata.factory || "0x7b0BBac0340Aa84c13c28A8F34a6B8e220121313",
  kavToken: contractsMetadata.kavToken || "0xCc25D6d77d1b0B1a75C0Dd4C6F0f74B4523a9659",
  kavTokenReward: contractsMetadata.kavTokenReward || "0x66Dc096bdB7061842D281D60b289Ee99DEe4D8EA",
};

export const HARDHAT_CONFIG: NetworkConfig = {
  name: "Hardhat Localhost",
  chainId: 31337,
  rpcUrl: "http://127.0.0.1:8545",
  explorerUrl: "",
  nativeCurrency: {
    name: "Ether",
    symbol: "ETH",
    decimals: 18,
  },
  entryPoint: contractsMetadata.entryPoint || "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  factory: contractsMetadata.factory || "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
  kavToken: contractsMetadata.kavToken || "0x5FC8d32690cc91D4c39d9d3abcBD16989F875707",
  kavTokenReward: contractsMetadata.kavTokenReward || "0x0165878A594ca255338adfa4d48449f69242Eb8F",
};

export const DEFAULT_SETTINGS: WalletSettings = {
  activeChainId: 11155111, // Dedicated Ethereum Sepolia network
  autoLockMinutes: 15,
  theme: "dark",
  networks: {
    11155111: SEPOLIA_CONFIG,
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
    if (!s) return DEFAULT_SETTINGS;
    return {
      ...s,
      activeChainId: 11155111,
      networks: {
        11155111: {
          ...SEPOLIA_CONFIG,
          ...(s.networks?.[11155111] || {}),
          factory: SEPOLIA_CONFIG.factory,
          kavToken: SEPOLIA_CONFIG.kavToken,
          kavTokenReward: SEPOLIA_CONFIG.kavTokenReward,
          entryPoint: SEPOLIA_CONFIG.entryPoint,
          bundlerUrl: SEPOLIA_CONFIG.bundlerUrl,
          paymasterUrl: SEPOLIA_CONFIG.paymasterUrl,
        },
      },
    };
  }

  static async updateSettings(settings: Partial<WalletSettings>): Promise<WalletSettings> {
    const current = await this.getSettings();
    const updated = {
      ...current,
      ...settings,
      activeChainId: 11155111,
      networks: {
        11155111: current.networks[11155111] || SEPOLIA_CONFIG,
      },
    };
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

  static async updateTransactionStatus(hash: string, status: "pending" | "processing" | "confirmed" | "failed", actualTxHash?: string): Promise<void> {
    const all = await storage.get<Record<string, StoredTransaction[]>>(TX_HISTORY_KEY) || {};
    for (const key of Object.keys(all)) {
      const tx = all[key].find((t) => t.hash === hash || t.userOpHash === hash);
      if (tx) {
        tx.status = status;
        if (actualTxHash) {
          tx.hash = actualTxHash;
        }
        break;
      }
    }
    await storage.set(TX_HISTORY_KEY, all);
  }

  static async getCustomTokens(chainId: number): Promise<CustomToken[]> {
    const all = await storage.get<Record<number, CustomToken[]>>(CUSTOM_TOKENS_KEY) || {};
    return all[chainId] || [];
  }

  static async addCustomToken(token: CustomToken): Promise<void> {
    const all = await storage.get<Record<number, CustomToken[]>>(CUSTOM_TOKENS_KEY) || {};
    const list = all[token.chainId] || [];
    const exists = list.some((t) => t.address.toLowerCase() === token.address.toLowerCase());
    if (!exists) {
      list.push(token);
      all[token.chainId] = list;
      await storage.set(CUSTOM_TOKENS_KEY, all);
    }
  }

  static async removeCustomToken(chainId: number, tokenAddress: string): Promise<void> {
    const all = await storage.get<Record<number, CustomToken[]>>(CUSTOM_TOKENS_KEY) || {};
    if (all[chainId]) {
      all[chainId] = all[chainId].filter((t) => t.address.toLowerCase() !== tokenAddress.toLowerCase());
      await storage.set(CUSTOM_TOKENS_KEY, all);
    }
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
