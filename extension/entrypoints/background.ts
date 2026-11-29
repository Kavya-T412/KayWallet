// Polyfill process for Chrome Extension MV3 service worker environment
if (typeof (globalThis as any).process === "undefined") {
  (globalThis as any).process = { env: {} };
}
if (typeof self !== "undefined" && typeof (self as any).process === "undefined") {
  (self as any).process = (globalThis as any).process;
}

import { defineBackground } from "wxt/sandbox";
import {
  StorageService,
  SEPOLIA_CONFIG,
  NetworkConfig,
} from "../src/services/storageService";
import {
  decryptVault,
  encryptVault,
  getOwnerAccount,
  WalletVaultData,
} from "../src/security/cryptoVault";
import { AccountManager } from "../src/wallet/accountManager";
import { type Address, type Hex, createWalletClient, createPublicClient, http } from "viem";

export default defineBackground(() => {
  // In-memory active session (zeroized upon locking)
  let activeVault: WalletVaultData | null = null;
  let activePassword: string | null = null;
  let lastActiveTimestamp = Date.now();
  let pendingApprovals: Map<number, any> = new Map();

  // Session activity tracker & auto-lock check
  setInterval(() => {
    if (!activeVault) return;
    const timeoutMs = (activeVault.autoLockMinutes || 15) * 60 * 1000;
    if (Date.now() - lastActiveTimestamp > timeoutMs) {
      console.log("Auto-locking wallet due to inactivity");
      lockWallet();
    }
  }, 30000);

  function touchActivity() {
    lastActiveTimestamp = Date.now();
  }

  async function lockWallet() {
    activeVault = null;
    activePassword = null;
    try {
      if (typeof chrome !== "undefined" && chrome.storage?.session) {
        await chrome.storage.session.remove(["kaywallet_session_pass", "kaywallet_session_active_at"]);
      }
    } catch {}
  }

  async function saveSession(password: string) {
    activePassword = password;
    lastActiveTimestamp = Date.now();
    try {
      if (typeof chrome !== "undefined" && chrome.storage?.session) {
        await chrome.storage.session.set({
          kaywallet_session_pass: password,
          kaywallet_session_active_at: Date.now(),
        });
      }
    } catch {}
  }

  async function getOrRestoreVault(): Promise<WalletVaultData | null> {
    if (activeVault) {
      const timeoutMs = (activeVault.autoLockMinutes || 15) * 60 * 1000;
      if (Date.now() - lastActiveTimestamp > timeoutMs) {
        await lockWallet();
        return null;
      }
      return activeVault;
    }

    if (typeof chrome !== "undefined" && chrome.storage?.session) {
      try {
        const sessionData = await chrome.storage.session.get([
          "kaywallet_session_pass",
          "kaywallet_session_active_at",
        ]);
        const sessionPass = sessionData?.kaywallet_session_pass;
        const activeAt = sessionData?.kaywallet_session_active_at || 0;

        if (sessionPass) {
          const enc = await StorageService.getEncryptedVault();
          if (enc) {
            const decrypted = await decryptVault(enc, sessionPass);
            const timeoutMs = (decrypted.autoLockMinutes || 15) * 60 * 1000;
            if (Date.now() - activeAt > timeoutMs) {
              await lockWallet();
              return null;
            }
            // Normalize operational address to owner EOA to enable direct gas payment
            let modified = false;
            for (const acc of decrypted.accounts) {
              if (acc.ownerAddress && acc.address !== acc.ownerAddress) {
                acc.smartAccountAddress = acc.address;
                acc.address = acc.ownerAddress;
                modified = true;
              }
            }
            if (modified) {
              const reEnc = await encryptVault(decrypted, sessionPass);
              await StorageService.saveEncryptedVault(reEnc);
            }
            activeVault = decrypted;
            activePassword = sessionPass;
            lastActiveTimestamp = Date.now();
            return activeVault;
          }
        }
      } catch (e) {
        console.warn("Failed to restore session from storage.session:", e);
      }
    }

    return null;
  }

  // Handle messages from both popup UI and content scripts
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    touchActivity();

    // 1. Popup internal communication
    if (message.type === "GET_STATUS") {
      (async () => {
        const vault = await getOrRestoreVault();
        const hasVault = await StorageService.hasVault();
        const settings = await StorageService.getSettings();
        const isUnlocked = vault !== null;
        const activeAccount = isUnlocked && vault
          ? vault.accounts[vault.activeAccountIndex]
          : null;

        sendResponse({
          hasVault,
          isUnlocked,
          activeAccount,
          activeChainId: settings.activeChainId,
          accounts: vault ? vault.accounts : [],
        });
      })();
      return true;
    }

    if (message.type === "UNLOCK_WALLET") {
      (async () => {
        try {
          const enc = await StorageService.getEncryptedVault();
          if (!enc) throw new Error("No wallet vault found");

          const decrypted = await decryptVault(enc, message.password);
          let modified = false;
          for (const acc of decrypted.accounts) {
            if (acc.ownerAddress && acc.address !== acc.ownerAddress) {
              acc.smartAccountAddress = acc.address;
              acc.address = acc.ownerAddress;
              modified = true;
            }
          }
          if (modified) {
            const reEnc = await encryptVault(decrypted, message.password);
            await StorageService.saveEncryptedVault(reEnc);
          }
          activeVault = decrypted;
          await saveSession(message.password);

          sendResponse({ success: true, vault: decrypted });
        } catch (err: any) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;
    }

    if (message.type === "LOCK_WALLET") {
      lockWallet().then(() => {
        sendResponse({ success: true });
      });
      return true;
    }

    if (message.type === "CREATE_VAULT" || message.type === "IMPORT_VAULT") {
      (async () => {
        try {
          const { password, credential, isImport } = message;
          const settings = await StorageService.getSettings();
          const activeNetwork = settings.networks[settings.activeChainId] || SEPOLIA_CONFIG;
          const accountMgr = new AccountManager(activeNetwork);

          // Derive owner account #0
          const owner = getOwnerAccount(credential, 0);
          const smartAccountAddr = await accountMgr.computeAccountAddress(owner.address, 0n);

          const vaultData: WalletVaultData = {
            mnemonic: credential.trim().split(/\s+/).length >= 12 ? credential.trim() : undefined,
            privateKeys: credential.trim().split(/\s+/).length < 12 ? { [owner.address]: credential } : {},
            accounts: [
              {
                address: owner.address,
                ownerAddress: owner.address,
                smartAccountAddress: smartAccountAddr,
                index: 0,
                name: "Account 1",
                salt: "0",
              },
            ],
            activeAccountIndex: 0,
            createdAt: Date.now(),
            autoLockMinutes: 15,
          };

          const encrypted = await encryptVault(vaultData, password);
          await StorageService.saveEncryptedVault(encrypted);

          activeVault = vaultData;
          await saveSession(password);

          sendResponse({ success: true, vault: vaultData });
        } catch (err: any) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;
    }

    if (message.type === "RENAME_ACCOUNT") {
      (async () => {
        try {
          const { index, address, name } = message;
          if (!name || !name.trim()) throw new Error("Account name cannot be empty");
          const activeV = await getOrRestoreVault();
          if (!activeV) throw new Error("Wallet is locked");

          // Find account by address or index
          const targetAcc = activeV.accounts.find(
            (a, i) =>
              (address && a.address.toLowerCase() === address.toLowerCase()) ||
              (address && a.ownerAddress?.toLowerCase() === address.toLowerCase()) ||
              i === index ||
              a.index === index
          );

          if (targetAcc) {
            targetAcc.name = name.trim();
          } else if (activeV.accounts[index]) {
            activeV.accounts[index].name = name.trim();
          }

          // Always get password from memory OR storage.session
          let pass = activePassword;
          if (!pass && typeof chrome !== "undefined" && chrome.storage?.session) {
            const s = await chrome.storage.session.get("kaywallet_session_pass");
            pass = s?.kaywallet_session_pass;
          }

          if (pass) {
            const enc = await encryptVault(activeV, pass);
            await StorageService.saveEncryptedVault(enc);
          }

          sendResponse({ success: true, updatedAccounts: activeV.accounts });
        } catch (err: any) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;
    }

    if (message.type === "ADD_ACCOUNT") {
      (async () => {
        try {
          const activeV = await getOrRestoreVault();
          if (!activeV) throw new Error("Wallet is locked");

          const credential =
            activeV.mnemonic ||
            (activeV.privateKeys ? Object.values(activeV.privateKeys)[0] : null);
          if (!credential) throw new Error("Credential not available in active session");

          if (!activeV.mnemonic) {
            throw new Error("Adding additional accounts requires a Secret Recovery Phrase.");
          }

          const nextIndex = activeV.accounts.length;
          const owner = getOwnerAccount(activeV.mnemonic, nextIndex);
          const settings = await StorageService.getSettings();
          const activeNetwork = settings.networks[settings.activeChainId] || SEPOLIA_CONFIG;
          const accountMgr = new AccountManager(activeNetwork);
          const smartAddr = await accountMgr.computeAccountAddress(owner.address, BigInt(nextIndex));

          const newAccount = {
            address: owner.address,
            ownerAddress: owner.address,
            smartAccountAddress: smartAddr,
            index: nextIndex,
            name: `Account ${nextIndex + 1}`,
            salt: nextIndex.toString(),
          };

          activeV.accounts.push(newAccount);
          activeV.activeAccountIndex = nextIndex;

          let pass = activePassword;
          if (!pass && typeof chrome !== "undefined" && chrome.storage?.session) {
            const s = await chrome.storage.session.get("kaywallet_session_pass");
            pass = s?.kaywallet_session_pass;
          }

          if (pass) {
            const enc = await encryptVault(activeV, pass);
            await StorageService.saveEncryptedVault(enc);
          }

          sendResponse({
            success: true,
            account: newAccount,
            accounts: activeV.accounts,
            activeAccountIndex: activeV.activeAccountIndex,
          });
        } catch (err: any) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;
    }

    if (message.type === "SWITCH_ACCOUNT") {
      (async () => {
        try {
          const { index } = message;
          const activeV = await getOrRestoreVault();
          if (!activeV) throw new Error("Wallet is locked");
          if (index < 0 || index >= activeV.accounts.length) {
            throw new Error("Invalid account index");
          }

          activeV.activeAccountIndex = index;

          let pass = activePassword;
          if (!pass && typeof chrome !== "undefined" && chrome.storage?.session) {
            const s = await chrome.storage.session.get("kaywallet_session_pass");
            pass = s?.kaywallet_session_pass;
          }

          if (pass) {
            const enc = await encryptVault(activeV, pass);
            await StorageService.saveEncryptedVault(enc);
          }

          sendResponse({
            success: true,
            activeAccount: activeV.accounts[index],
            activeAccountIndex: index,
          });
        } catch (err: any) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;
    }

    if (message.type === "GET_PENDING_APPROVALS") {
      const list = Array.from(pendingApprovals.values()).map((p) => ({
        id: p.id,
        origin: p.origin,
        title: p.title,
        type: p.type,
        params: p.params,
        createdAt: p.createdAt,
      }));
      sendResponse({ approvals: list });
      return true;
    }

    if (message.type === "RESOLVE_APPROVAL") {
      const { id, approved, error } = message;
      if (pendingApprovals.has(id)) {
        const item = pendingApprovals.get(id)!;
        pendingApprovals.delete(id);
        if (approved) {
          item.resolve(message.result);
        } else {
          item.reject(new Error(error || "User rejected transaction"));
        }
      }
      sendResponse({ success: true });
      return true;
    }

    // 2. DApp EIP-1193 RPC requests from content script
    if (message.type === "KAYWALLET_RPC_REQUEST") {
      handleDAppRpcRequest(message).then((result) => {
        sendResponse(result);
      });
      return true;
    }
  });

  async function handleDAppRpcRequest(message: any): Promise<{ result?: any; error?: any }> {
    const { origin, payload, title } = message;
    const { method, params } = payload;
    const settings = await StorageService.getSettings();
    const network = settings.networks[settings.activeChainId] || SEPOLIA_CONFIG;

    try {
      const activeV = await getOrRestoreVault();

      switch (method) {
        case "eth_chainId":
          return { result: `0x${network.chainId.toString(16)}` };

        case "net_version":
          return { result: network.chainId.toString() };

        case "eth_accounts": {
          const permissions = await StorageService.getDAppPermissions();
          const perm = permissions.find((p) => p.origin === origin);
          if (perm && activeV) {
            const acc = activeV.accounts[activeV.activeAccountIndex];
            return { result: [acc.address] };
          }
          return { result: [] };
        }

        case "eth_requestAccounts": {
          if (!activeV) {
            throw new Error("KayWallet is locked. Please unlock the extension to connect.");
          }
          const activeAcc = activeV.accounts[activeV.activeAccountIndex];

          // Check existing permission
          const permissions = await StorageService.getDAppPermissions();
          const exists = permissions.find((p) => p.origin === origin);
          if (exists) {
            return { result: [activeAcc.address] };
          }

          // Register new permission approval
          await StorageService.addDAppPermission({
            origin,
            title,
            connectedAccount: activeAcc.address,
            grantedAt: Date.now(),
          });

          return { result: [activeAcc.address] };
        }

        case "personal_sign": {
          if (!activeV) throw new Error("Wallet is locked");
          let activeAcc = activeV.accounts[activeV.activeAccountIndex];
          const reqAddress = params[1];
          if (reqAddress) {
            const fromLower = (reqAddress as string).toLowerCase();
            const matched = activeV.accounts.find(
              (a) =>
                a.address.toLowerCase() === fromLower ||
                a.ownerAddress?.toLowerCase() === fromLower
            );
            if (matched) activeAcc = matched;
          }

          const credential =
            activeV.mnemonic ||
            activeV.privateKeys?.[activeAcc.address] ||
            activeV.privateKeys?.[activeAcc.ownerAddress] ||
            (activeV.privateKeys ? Object.values(activeV.privateKeys)[0] : null);
          if (!credential) throw new Error("Credential not available");

          const owner = getOwnerAccount(credential, activeAcc.index);
          const rawMessage = params[0];

          // Sign personal message
          const signature = await owner.signMessage({
            message: rawMessage.startsWith("0x") ? { raw: rawMessage as Hex } : rawMessage,
          });

          return { result: signature };
        }

        case "eth_sendTransaction": {
          if (!activeV) throw new Error("Wallet is locked");
          const txParams = params[0];
          let activeAcc = activeV.accounts[activeV.activeAccountIndex];

          // If txParams specifies 'from', match the designated account
          if (txParams?.from) {
            const fromLower = (txParams.from as string).toLowerCase();
            const matched = activeV.accounts.find(
              (a) =>
                a.address.toLowerCase() === fromLower ||
                a.ownerAddress?.toLowerCase() === fromLower ||
                a.smartAccountAddress?.toLowerCase() === fromLower
            );
            if (matched) {
              activeAcc = matched;
            }
          }

          const credential =
            activeV.mnemonic ||
            activeV.privateKeys?.[activeAcc.address] ||
            activeV.privateKeys?.[activeAcc.ownerAddress] ||
            (activeV.privateKeys ? Object.values(activeV.privateKeys)[0] : null);
          if (!credential) throw new Error("Credential not available");

          const owner = getOwnerAccount(credential, activeAcc.index);
          const to = txParams.to as Address;
          const value = txParams.value ? BigInt(txParams.value) : 0n;
          const data = (txParams.data || "0x") as Hex;

          // Direct standard Ethereum transaction execution via Sepolia JSON-RPC (User pays gas)
          const walletClient = createWalletClient({
            account: owner,
            chain: {
              id: network.chainId,
              name: network.name,
              nativeCurrency: network.nativeCurrency,
              rpcUrls: {
                default: { http: [network.rpcUrl] },
              },
            },
            transport: http(network.rpcUrl),
          });

          const txHash = await walletClient.sendTransaction({
            to,
            value,
            data,
          });

          // Determine transaction type
          const isClaim = to.toLowerCase() === (network.kavTokenReward || "").toLowerCase();
          const isToken = data.startsWith("0xa9059cbb");
          const txType = isClaim ? "reward_claim" : isToken ? "send_token" : value > 0n ? "send_eth" : "contract_call";

          // Save pending transaction
          await StorageService.addTransaction({
            hash: txHash,
            userOpHash: txHash,
            type: txType,
            from: owner.address,
            to,
            value: value.toString(),
            timestamp: Date.now(),
            status: "pending",
            chainId: network.chainId,
          });

          // Poll receipt in background and update to confirmed
          const publicClient = createPublicClient({
            transport: http(network.rpcUrl),
          });

          publicClient.waitForTransactionReceipt({ hash: txHash }).then(async (receipt) => {
            const finalStatus = receipt.status === "success" ? "confirmed" : "failed";
            await StorageService.updateTransactionStatus(
              txHash,
              finalStatus,
              txHash
            );
            try {
              if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
                chrome.runtime.sendMessage({
                  type: "TRANSACTION_CONFIRMED",
                  txHash,
                  status: finalStatus,
                  from: owner.address,
                }).catch(() => {});
              }
            } catch {}
          }).catch((err) => {
            console.warn("Background receipt poll error:", err);
          });

          return { result: txHash };
        }

        case "eth_signTypedData":
        case "eth_signTypedData_v4": {
          if (!activeV) throw new Error("Wallet is locked");
          let activeAcc = activeV.accounts[activeV.activeAccountIndex];
          const reqAddress = params[0];
          if (reqAddress && typeof reqAddress === "string") {
            const fromLower = reqAddress.toLowerCase();
            const matched = activeV.accounts.find(
              (a) =>
                a.address.toLowerCase() === fromLower ||
                a.ownerAddress?.toLowerCase() === fromLower
            );
            if (matched) activeAcc = matched;
          }

          const credential =
            activeV.mnemonic ||
            activeV.privateKeys?.[activeAcc.address] ||
            activeV.privateKeys?.[activeAcc.ownerAddress] ||
            (activeV.privateKeys ? Object.values(activeV.privateKeys)[0] : null);
          if (!credential) throw new Error("Credential not available");

          const owner = getOwnerAccount(credential, activeAcc.index);
          const rawTypedData = typeof params[1] === "string" ? JSON.parse(params[1]) : params[1];

          const signature = await owner.signTypedData({
            domain: rawTypedData.domain,
            types: rawTypedData.types,
            primaryType: rawTypedData.primaryType,
            message: rawTypedData.message,
          });

          return { result: signature };
        }

        case "wallet_switchEthereumChain": {
          const targetChainIdHex = params[0]?.chainId;
          const targetChainId = parseInt(targetChainIdHex, 16);

          if (targetChainId === 11155111 || targetChainIdHex === "0xaa36a7") {
            return { result: null };
          }

          throw new Error(`KayWallet operates exclusively on Ethereum Sepolia (Chain ID 11155111). Network ${targetChainIdHex} is not supported.`);
        }

        default: {
          // Forward all standard Ethereum JSON-RPC queries to the Sepolia RPC
          const rpcRes = await fetch(network.rpcUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: payload.id || 1,
              method,
              params: params || [],
            }),
          });
          const rpcData = await rpcRes.json();
          if (rpcData.error) {
            return { error: rpcData.error };
          }
          return { result: rpcData.result };
        }
      }
    } catch (err: any) {
      return { error: { code: -32603, message: err.message || "Internal RPC Error" } };
    }
  }
});
