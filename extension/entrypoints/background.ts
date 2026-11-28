import { defineBackground } from "wxt/sandbox";
import { StorageService, SEPOLIA_CONFIG, HARDHAT_CONFIG, NetworkConfig, StoredTransaction } from "../src/services/storageService";
import { decryptVault, encryptVault, getOwnerAccount, WalletVaultData } from "../src/security/cryptoVault";
import { UserOpService } from "../src/wallet/userOpService";
import { AccountManager } from "../src/wallet/accountManager";
import { type Address, type Hex, toHex } from "viem";

export interface PendingApproval {
  id: number;
  origin: string;
  title?: string;
  type: "connect" | "sign_message" | "sign_typed_data" | "send_transaction";
  params: any;
  createdAt: number;
  resolve: (value: any) => void;
  reject: (err: any) => void;
}

export default defineBackground(() => {
  // In-memory active session (zeroized upon locking)
  let activeVault: WalletVaultData | null = null;
  let activePassword: string | null = null;
  let lastActiveTimestamp = Date.now();
  let pendingApprovals: Map<number, PendingApproval> = new Map();
  let nextApprovalId = 1;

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

  function lockWallet() {
    activeVault = null;
    activePassword = null;
  }

  // Handle messages from both popup UI and content scripts
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    touchActivity();

    // 1. Popup internal communication
    if (message.type === "GET_STATUS") {
      (async () => {
        const hasVault = await StorageService.hasVault();
        const settings = await StorageService.getSettings();
        const isUnlocked = activeVault !== null;
        const activeAccount = isUnlocked && activeVault
          ? activeVault.accounts[activeVault.activeAccountIndex]
          : null;

        sendResponse({
          hasVault,
          isUnlocked,
          activeAccount,
          activeChainId: settings.activeChainId,
          accounts: activeVault ? activeVault.accounts : [],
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
          activeVault = decrypted;
          activePassword = message.password;

          sendResponse({ success: true, vault: decrypted });
        } catch (err: any) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true;
    }

    if (message.type === "LOCK_WALLET") {
      lockWallet();
      sendResponse({ success: true });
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
            privateKeys: credential.trim().split(/\s+/).length < 12 ? { [smartAccountAddr]: credential } : {},
            accounts: [
              {
                address: smartAccountAddr,
                ownerAddress: owner.address,
                index: 0,
                name: "Smart Account 1",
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
          activePassword = password;

          sendResponse({ success: true, vault: vaultData });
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
      switch (method) {
        case "eth_chainId":
          return { result: toHex(network.chainId) };

        case "net_version":
          return { result: String(network.chainId) };

        case "eth_accounts": {
          const permissions = await StorageService.getDAppPermissions();
          const perm = permissions.find((p) => p.origin === origin);
          if (perm && activeVault) {
            const acc = activeVault.accounts[activeVault.activeAccountIndex];
            return { result: [acc.address] };
          }
          return { result: [] };
        }

        case "eth_requestAccounts": {
          if (!activeVault) {
            throw new Error("KayWallet is locked. Please unlock the extension to connect.");
          }
          const activeAcc = activeVault.accounts[activeVault.activeAccountIndex];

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
          if (!activeVault) throw new Error("Wallet is locked");
          const activeAcc = activeVault.accounts[activeVault.activeAccountIndex];
          const credential = activeVault.mnemonic || activeVault.privateKeys?.[activeAcc.address];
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
          if (!activeVault) throw new Error("Wallet is locked");
          const activeAcc = activeVault.accounts[activeVault.activeAccountIndex];
          const credential = activeVault.mnemonic || activeVault.privateKeys?.[activeAcc.address];
          if (!credential) throw new Error("Credential not available");

          const owner = getOwnerAccount(credential, activeAcc.index);
          const txParams = params[0];
          const to = txParams.to as Address;
          const value = txParams.value ? BigInt(txParams.value) : 0n;
          const data = (txParams.data || "0x") as Hex;

          const userOpService = new UserOpService(network);
          const userOp = await userOpService.buildUserOp(
            activeAcc.address as Address,
            owner.address,
            to,
            value,
            data,
            BigInt(activeAcc.salt || "0")
          );

          // Sign UserOp Hash
          const userOpHash = userOpService.computeUserOpHash(userOp);
          userOp.signature = await owner.signMessage({
            message: { raw: userOpHash },
          });

          // Submit to bundler
          const sentUserOpHash = await userOpService.sendUserOperation(userOp);

          // Save pending transaction
          await StorageService.addTransaction({
            hash: sentUserOpHash,
            userOpHash: sentUserOpHash,
            type: "contract_call",
            from: activeAcc.address,
            to,
            value: value.toString(),
            timestamp: Date.now(),
            status: "pending",
            chainId: network.chainId,
          });

          return { result: sentUserOpHash };
        }

        case "wallet_switchEthereumChain": {
          const targetChainIdHex = params[0]?.chainId;
          const targetChainId = parseInt(targetChainIdHex, 16);

          if (!settings.networks[targetChainId]) {
            throw new Error(`Chain ID ${targetChainId} not configured in KayWallet`);
          }

          await StorageService.updateSettings({ activeChainId: targetChainId });

          // Broadcast chain change to tabs
          chrome.tabs.query({}, (tabs) => {
            tabs.forEach((tab) => {
              if (tab.id) {
                chrome.tabs.sendMessage(tab.id, {
                  type: "KAYWALLET_EVENT",
                  event: "chainChanged",
                  data: targetChainIdHex,
                }).catch(() => {});
              }
            });
          });

          return { result: null };
        }

        default:
          throw new Error(`Unsupported RPC method: ${method}`);
      }
    } catch (err: any) {
      return { error: { message: err.message || "RPC Error" } };
    }
  }
});
