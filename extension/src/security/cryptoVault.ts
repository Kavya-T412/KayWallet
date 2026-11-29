import { generateMnemonic, mnemonicToAccount, privateKeyToAccount, english } from "viem/accounts";
import { type Hex, isHex } from "viem";

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  salt: string;
  iterations: number;
  version: number;
}

export interface WalletVaultData {
  mnemonic?: string;
  privateKeys?: { [address: string]: string };
  accounts: {
    address: string; // Active operational wallet address
    ownerAddress: string; // EOA owner address
    smartAccountAddress?: string; // Counterfactual Smart Account address
    index: number;
    name: string;
    salt: string;
    isDeployed?: boolean;
  }[];
  activeAccountIndex: number;
  createdAt: number;
  autoLockMinutes: number;
}

const PBKDF2_ITERATIONS = 100000;

function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Derive AES-GCM CryptoKey from password and salt using PBKDF2
 */
async function deriveKey(password: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    passwordKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypt sensitive wallet data using AES-256-GCM + PBKDF2
 */
export async function encryptVault(data: WalletVaultData, password: string): Promise<EncryptedPayload> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);

  const encoder = new TextEncoder();
  const plaintext = encoder.encode(JSON.stringify(data));

  const ciphertextBuffer = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
    },
    key,
    plaintext
  );

  return {
    ciphertext: bufferToBase64(ciphertextBuffer),
    iv: bufferToBase64(iv),
    salt: bufferToBase64(salt),
    iterations: PBKDF2_ITERATIONS,
    version: 1,
  };
}

/**
 * Decrypt wallet vault using user password
 */
export async function decryptVault(payload: EncryptedPayload, password: string): Promise<WalletVaultData> {
  const salt = base64ToBuffer(payload.salt);
  const iv = base64ToBuffer(payload.iv);
  const ciphertext = base64ToBuffer(payload.ciphertext);

  const key = await deriveKey(password, salt, payload.iterations || PBKDF2_ITERATIONS);

  try {
    const decryptedBuffer = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv as BufferSource,
      },
      key,
      ciphertext as BufferSource
    );

    const decoder = new TextDecoder();
    return JSON.parse(decoder.decode(decryptedBuffer));
  } catch (err) {
    throw new Error("Invalid password or corrupted vault");
  }
}

/**
 * Generate a new BIP-39 mnemonic (12 words)
 */
export function generateNewMnemonic(): string {
  return generateMnemonic(english);
}

/**
 * Derive owner account from mnemonic or private key
 */
export function getOwnerAccount(credential: string, index = 0) {
  if (credential.trim().split(/\s+/).length >= 12) {
    return mnemonicToAccount(credential.trim(), {
      accountIndex: index,
      addressIndex: 0,
      changeIndex: 0,
    });
  } else {
    const rawKey = credential.startsWith("0x") ? credential : `0x${credential}`;
    if (!isHex(rawKey)) {
      throw new Error("Invalid private key format");
    }
    return privateKeyToAccount(rawKey as Hex);
  }
}
