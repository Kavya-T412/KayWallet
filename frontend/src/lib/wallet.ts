import { Contract, JsonRpcProvider, formatEther, parseEther, Wallet, type HDNodeWallet } from 'ethers'

export const SMART_WALLET_ABI = [
  'function walletBalance() view returns (uint256)',
  'function withdraw(address payable recipient, uint256 amount)',
  'function transferToken(address token, address recipient, uint256 amount)',
  'function execute(address target, uint256 value, bytes data) returns (bytes)',
]

export const SMART_WALLET_FACTORY_ABI = [
  'function createWallet(address owner) returns (address wallet)',
  'event WalletCreated(address indexed owner, address indexed wallet)',
]

const STORED_WALLET_KEY = 'kay.wallet-profile'
const PASSKEY_KEY = 'kay.passkey-credential'

export type StoredWallet = {
  name: string
  ownerAddress: string
  smartWalletAddress: string | null
  encryptedJson: string
}

export function hasStoredWallet() {
  return Boolean(localStorage.getItem(STORED_WALLET_KEY))
}

export function getStoredWallet() {
  const stored = localStorage.getItem(STORED_WALLET_KEY)
  return stored ? JSON.parse(stored) as StoredWallet : null
}

export function getStoredWalletAddress() {
  return getStoredWallet()?.smartWalletAddress ?? null
}

export function saveSmartWalletAddress(smartWalletAddress: string) {
  const storedWallet = getStoredWallet()
  if (!storedWallet) return
  storedWallet.smartWalletAddress = smartWalletAddress
  localStorage.setItem(STORED_WALLET_KEY, JSON.stringify(storedWallet))
}

export async function createEmbeddedWallet(name: string, password: string) {
  const wallet = Wallet.createRandom()
  const encryptedJson = await wallet.encrypt(password)
  const smartWalletAddress = await requestSmartWalletDeployment(wallet.address)
  const storedWallet: StoredWallet = { name, ownerAddress: wallet.address, smartWalletAddress, encryptedJson }
  localStorage.setItem(STORED_WALLET_KEY, JSON.stringify(storedWallet))
  return { wallet, storedWallet }
}

export async function unlockEmbeddedWallet(password: string) {
  const stored = localStorage.getItem(STORED_WALLET_KEY)
  if (!stored) throw new Error('No Kay wallet exists on this device.')
  const { encryptedJson } = JSON.parse(stored) as StoredWallet
  return Wallet.fromEncryptedJson(encryptedJson, password)
}

export async function deploySmartWallet(owner: Wallet | HDNodeWallet) {
  return requestSmartWalletDeployment(owner.address)
}

async function requestSmartWalletDeployment(ownerAddress: string) {
  const endpoint = import.meta.env.VITE_DEPLOY_API_URL || '/.netlify/functions/deploy-wallet'
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ownerAddress }) })
  if (response.status === 404) {
    throw new Error('The Sepolia deployment function was not found. Start Kay with "npm run dev" using Netlify Dev, or deploy the site to Netlify.')
  }
  const result = await response.json() as { walletAddress?: string; error?: string }
  if (!response.ok || !result.walletAddress) throw new Error(result.error ?? 'The Kay deployment service could not create the smart wallet.')
  return result.walletAddress
}

export function forgetEmbeddedWallet() {
  localStorage.removeItem(STORED_WALLET_KEY)
}

export async function readWalletBalance(provider: JsonRpcProvider, walletAddress: string) {
  const wallet = new Contract(walletAddress, SMART_WALLET_ABI, provider)
  return formatEther(await wallet.walletBalance())
}

export async function sendNative(owner: Wallet | HDNodeWallet, walletAddress: string, recipient: string, amount: string) {
  const rpcUrl = import.meta.env.VITE_RPC_URL
  if (!rpcUrl) throw new Error('Configure VITE_RPC_URL before sending assets.')
  const provider = new JsonRpcProvider(rpcUrl, 11155111)
  const wallet = new Contract(walletAddress, SMART_WALLET_ABI, owner.connect(provider))
  const transaction = await wallet.withdraw(recipient, parseEther(amount))
  return transaction.wait()
}

export async function sendToken(owner: Wallet | HDNodeWallet, walletAddress: string, token: string, recipient: string, amount: string) {
  const rpcUrl = import.meta.env.VITE_RPC_URL
  if (!rpcUrl) throw new Error('Configure VITE_RPC_URL before sending assets.')
  const provider = new JsonRpcProvider(rpcUrl, 11155111)
  const wallet = new Contract(walletAddress, SMART_WALLET_ABI, owner.connect(provider))
  const transaction = await wallet.transferToken(token, recipient, amount)
  return transaction.wait()
}

export type LiFiQuote = { transactionRequest: { to: string; data: string; value?: string; gasLimit?: string }; estimate?: { toAmount?: string } }

export async function getLiFiQuote(fromChain: string, toChain: string, fromToken: string, toToken: string, fromAmount: string, fromAddress: string) {
  const params = new URLSearchParams({ fromChain, toChain, fromToken, toToken, fromAmount, fromAddress, toAddress: fromAddress })
  const headers: HeadersInit = {}
  if (import.meta.env.VITE_LIFI_API_KEY) headers['x-lifi-api-key'] = import.meta.env.VITE_LIFI_API_KEY
  const response = await fetch(`https://li.quest/v1/quote?${params}`, { headers })
  if (!response.ok) throw new Error(`LI.FI quote failed with status ${response.status}.`)
  return await response.json() as LiFiQuote
}

export async function executeLiFiQuote(owner: Wallet | HDNodeWallet, walletAddress: string, quote: LiFiQuote) {
  const rpcUrl = import.meta.env.VITE_RPC_URL
  if (!rpcUrl) throw new Error('Configure VITE_RPC_URL before swapping assets.')
  const provider = new JsonRpcProvider(rpcUrl, 11155111)
  const wallet = new Contract(walletAddress, SMART_WALLET_ABI, owner.connect(provider))
  const transaction = await wallet.execute(quote.transactionRequest.to, quote.transactionRequest.value ?? 0n, quote.transactionRequest.data, { gasLimit: quote.transactionRequest.gasLimit })
  return transaction.wait()
}

export async function readWalletActivity(address: string) {
  const explorerUrl = import.meta.env.VITE_SEPOLIA_EXPLORER_API_URL || 'https://eth-sepolia.blockscout.com/api/v2'
  const response = await fetch(`${explorerUrl}/addresses/${address}/transactions`)
  if (!response.ok) throw new Error('Transaction history is temporarily unavailable.')
  const data = await response.json() as { items?: Array<{ hash: string; status: string; timestamp: string; method?: string }> }
  return data.items ?? []
}

function hasWebAuthn() {
  return typeof window !== 'undefined' && 'PublicKeyCredential' in window && 'credentials' in navigator
}

export function isPasskeyRegistered() {
  return Boolean(localStorage.getItem(PASSKEY_KEY))
}

export async function registerPasskey(walletName: string, unlockSecret: string) {
  if (!hasWebAuthn()) throw new Error('Passkeys are not supported by this browser.')
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Kay Wallet' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: walletName, displayName: walletName },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
      timeout: 60000,
      attestation: 'none',
    },
  })
  if (!(credential instanceof PublicKeyCredential)) throw new Error('Passkey registration was cancelled.')
  localStorage.setItem(PASSKEY_KEY, JSON.stringify({ id: Array.from(new Uint8Array(credential.rawId)), unlockSecret }))
}

export async function authenticatePasskey() {
  if (!hasWebAuthn()) throw new Error('Passkeys are not supported by this browser.')
  const saved = localStorage.getItem(PASSKEY_KEY)
  const allowCredentials = saved ? [{ type: 'public-key' as const, id: Uint8Array.from((JSON.parse(saved) as { id: number[] }).id) }] : undefined
  const credential = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials, userVerification: 'required', timeout: 60000 } })
  if (!(credential instanceof PublicKeyCredential)) throw new Error('Passkey verification was cancelled.')
  const stored = saved ? JSON.parse(saved) as { unlockSecret?: string } : null
  if (!stored?.unlockSecret) throw new Error('This passkey has no Kay wallet unlock data. Use the wallet password once, then register the passkey again.')
  return stored.unlockSecret
}

export { formatEther, parseEther }
