# KayWallet Architecture & Security Design

## 1. Overview
KayWallet is a production-quality, non-custodial Smart Contract Wallet Chrome Extension built on Ethereum Account Abstraction (ERC-4337 v0.7). It bridges standard browser extension ergonomics (EIP-1193) with contract wallet security, modular recovery, deterministic address calculation (CREATE2), and batched operations.

```
+-----------------------------------------------------------------------------------------+
|                                    Chrome Extension                                     |
|  +--------------------+   +-----------------------+   +-------------------------------+  |
|  |  UI (React, WXT,   |   |   Background Worker   |   |        Injected Provider      |  |
|  |   Shadcn, Lucide)  |   |  - Key Vault (AES-GCM)|   |     (EIP-1193 Compatible)     |  |
|  |  - Dashboard       |   |  - State Management   |   |  - window.ethereum            |  |
|  |  - Send ETH / ERC20|   |  - Bundler Client     |   |  - Request proxy to background|  |
|  |  - Security & Limits|  |  - EIP-1193 Broker    |   |                               |  |
|  +---------+----------+   +-----------+-----------+   +---------------+---------------+  |
+------------|--------------------------|-------------------------------|-----------------+
             |                          | RPC / UserOp                  | postMessage
             +--------------------------v-------------------------------+
                                 JSON-RPC / Bundler
                                        |
+---------------------------------------v-------------------------------------------------+
|                                 Ethereum Network                                        |
|  +-----------------------------------------------------------------------------------+  |
|  |                         Canonical EntryPoint (v0.7)                               |  |
|  |                       0x0000000071727De22E5E9d8BAf0edAc6f37da032                 |  |
|  +------------------------------------+----------------------------------------------+  |
|                                       | executes UserOps                                |
|         +-----------------------------+-----------------------------+                   |
|         v                                                           v                   |
|  +---------------------------+                             +-------------------------+  |
|  |    SmartAccountFactory    | CREATE2                     |       SmartAccount      |  |
|  |  - getAddress(owner,salt) |---------------------------->|  - validateUserOp()     |  |
|  |  - createAccount(...)     |                             |  - execute()            |  |
|  +---------------------------+                             |  - executeBatch()       |  |
|                                                            |  - Module Management    |  |
|                                                            +------------+------------+  |
|                                                                         |               |
|                                       +---------------------------------+               |
|                                       | delegates / calls checks                        |
|                                       v                                                 |
|       +-------------------------------+-------------------------------+                 |
|       |                               |                               |                 |
|       v                               v                               v                 |
|  +---------------------+   +---------------------+   +---------------------+            |
|  |   RecoveryModule    |   | SpendingLimitModule |   | BatchExecutionModule|            |
|  | - Social Guardians  |   | - Daily & Per-Tx    |   | - Atomic Multicall  |            |
|  | - Time-locked Delay |   | - Token & ETH limits|   | - Revert protection |            |
|  +---------------------+   +---------------------+   +---------------------+            |
+-----------------------------------------------------------------------------------------+
```

## 2. Smart Contract Architecture

### 2.1 Core Contracts
1. **`SmartAccount.sol`**:
   - Implements `IAccount` (ERC-4337 v0.7 `validateUserOp(PackedUserOperation calldata userOp, bytes32 userOpHash, uint256 missingAccountFunds)`).
   - EIP-1271 compatible signature verification (`isValidSignature`).
   - Secure execution:
     - `execute(address dest, uint256 value, bytes calldata func)`: Only callable by EntryPoint or Self.
     - `executeBatch(address[] calldata dests, uint256[] calldata values, bytes[] calldata funcs)`: Atomic batch execution.
   - Module Management:
     - Allows authorized modular extensions (Recovery, Spending Limits, Batch Execution).
   - Replay protection: EntryPoint managed nonces + contract domain-separated authorization.

2. **`SmartAccountFactory.sol`**:
   - Deterministic CREATE2 deployment using standard proxy / minimal clone pattern.
   - `getAddress(address owner, uint256 salt)` calculates the counterfactual smart account address before deployment.
   - `createAccount(address owner, uint256 salt)` deploys only when needed, or directly through the UserOperation `initCode`.

3. **`RecoveryModule.sol`**:
   - Guardian-based recovery with configurable time-lock (e.g., 48 hours security delay).
   - Guardian proposal, threshold verification, and execution.
   - Owner cancellation mechanism during the delay window if unauthorized.

4. **`SpendingLimitModule.sol`**:
   - Per-transaction and rolling daily limits for ETH and registered ERC-20 tokens.
   - Pre-execution validation hook enforcing that transactions exceeding allowances require multi-factor / guardian approval or are rejected.

5. **`BatchExecutionModule.sol`**:
   - Bundled operations enabling atomic approval + swap, multi-recipient transfers, and token distributions in a single on-chain transaction.

## 3. Cryptography & Vault Security
- **Seed & Key Generation**: Standard BIP-39 mnemonic generation (12/24 words) and BIP-44 path derivation (`m/44'/60'/0'/0/0`).
- **Encryption at Rest**:
  - Key material encrypted using **AES-256-GCM** with a unique 96-bit IV per encryption.
  - Encryption key derived using **PBKDF2** with SHA-256 (600,000 iterations) or WebCrypto Argon2/PBKDF2, using a cryptographically secure random 128-bit salt.
- **In-Memory Security**:
  - Secrets are zeroized upon wallet locking.
  - Auto-lock timer triggers after inactivity (configurable, default 15 minutes).
  - Private keys never leak to dApps or content scripts.

## 4. DApp Provider Bridge (EIP-1193)
- An isolated in-page script injects `window.ethereum`.
- Communicates with the extension's content script via standard `window.postMessage` with origin and nonce verification.
- Content script proxies requests to the background service worker via Chrome runtime messaging.
- Sensitive requests (`eth_sendTransaction`, `personal_sign`, `eth_signTypedData_v4`) invoke the popup approval window before any UserOp is crafted or signed.
