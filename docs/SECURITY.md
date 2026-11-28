# KayWallet Security Architecture & Threat Analysis

## 1. Threat Model & Key Vault Security

### 1.1 Key Derivation & Cryptography at Rest
KayWallet adheres strictly to non-custodial cryptographic best practices:
- **Key Material**: Generated using standard BIP-39 English 12-word recovery phrases. Private keys are derived via standard Ethereum BIP-44 path (`m/44'/60'/0'/0/0`).
- **Encryption Algorithm**: **AES-256-GCM** (Galois/Counter Mode) using the browser's native **Web Crypto API**.
- **Key Derivation Function (KDF)**: **PBKDF2** with HMAC-SHA256, a minimum of 100,000 iterations, and a unique cryptographically secure 128-bit (16-byte) random salt per encryption operation.
- **Initialization Vector (IV)**: A unique 96-bit (12-byte) cryptographically random IV is generated for each encryption operation, preventing ciphertext pattern matching and IV reuse vulnerabilities.
- **Zero Plaintext Storage**: Plaintext private keys, seed phrases, and passwords are never written to disk, chrome storage, or external logs.

### 1.2 In-Memory Lifecycle & Auto-Lock
- Decrypted keys exist strictly within the background service worker memory during an active session.
- **Auto-Lock Policy**: An inactivity timer tracks user actions. If no interaction occurs within the configured threshold (default 15 minutes), the in-memory session is destroyed, zeroizing all credential references.
- **Explicit Lock**: Users can immediately lock the wallet from the popup UI at any time.

---

## 2. On-Chain Smart Contract Security

### 2.1 Reentrancy Protection
All state-modifying functions in `SmartAccount.sol`, `RecoveryModule.sol`, and `SpendingLimitModule.sol` implement OpenZeppelin's `ReentrancyGuard` (`nonReentrant` modifier). Tests confirm that contracts attempting reentrancy attacks (e.g. `ReentrancyAttacker.sol`) are safely reverted.

### 2.2 Replay Attack Prevention
- **Chain Separation**: UserOperation hashing incorporates `chainId` and the canonical `entryPoint` address:
  $$\text{UserOpHash} = \text{keccak256}(\text{keccak256}(\text{PackedUserOp}) \mathbin{\Vert} \text{entryPoint} \mathbin{\Vert} \text{chainId})$$
  Signatures cannot be replayed across different chains or different EntryPoint deployments.
- **Nonce Invalidation**: EntryPoint v0.7 maintains nonces on-chain, preventing replay of previously executed UserOperations.
- **Hash Integrity**: Tests verify that altering any parameter (such as nonce, calldata, or target) changes the hash and causes signature validation to fail (`SIG_VALIDATION_FAILED = 1`).

### 2.3 Strict Authorization & Access Control
- `execute` and `executeBatch` are strictly restricted to `msg.sender == address(entryPoint) || msg.sender == owner || msg.sender == address(this)`. Any arbitrary caller receives custom error `OnlyEntryPointOrOwner()`.
- Modules can only execute actions via `executeFromModule` if they are explicitly registered and enabled by the account owner (`_modules[msg.sender] == true`).
- Upgrades via UUPS (`_authorizeUpgrade`) require `onlyOwner`.

### 2.4 Social Recovery & Guardian Protections
- **Timelock Delay**: A mandatory delay period (e.g. 48 hours) must elapse after threshold guardian approvals before `executeRecovery` can be triggered.
- **Owner Veto Cancellation**: If malicious or compromised guardians propose an unauthorized recovery, the legitimate owner can immediately call `cancelRecovery(account)` during the timelock window to permanently invalidate the proposal.
- **Threshold Enforcement**: Recovery cannot be finalized unless strictly $\ge \text{threshold}$ distinct guardians have registered valid approvals.

### 2.5 Spending Limits & Approval Hygiene
- Daily and per-transaction limits are enforced directly on-chain through `SpendingLimitModule`.
- Transfers exceeding single transaction or cumulative daily rolling limits revert with custom errors (`SingleTxLimitExceeded`, `DailyLimitExceeded`).

---

## 3. DApp Provider Bridge & EIP-1193 Security

- **Isolated Injected Provider**: The `window.ethereum` provider communicated via postMessage never has direct access to wallet storage or private keys.
- **Origin Validation**: Background worker strictly checks and stores per-origin permissions.
- **Explicit Confirmation**: Sensitive RPC operations (`personal_sign`, `eth_signTypedData_v4`, `eth_sendTransaction`) require explicit user authorization.
