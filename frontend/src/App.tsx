import { useEffect, useState, type ReactNode } from 'react'
import {
  Activity, ArrowDownLeft, ArrowUpRight, Copy, ExternalLink, KeyRound, LockKeyhole,
  Menu, RefreshCw, Repeat2, Send, ShieldCheck, WalletCards, X,
} from 'lucide-react'
import { JsonRpcProvider } from 'ethers'
import logo from './assets/logo.png'
import {
  authenticatePasskey, createEmbeddedWallet, getStoredWallet, hasStoredWallet,
  executeLiFiQuote, getLiFiQuote, isPasskeyRegistered, readWalletActivity, readWalletBalance, registerPasskey, sendNative, sendToken, unlockEmbeddedWallet,
  type StoredWallet,
} from './lib/wallet'

type WalletSession = { owner: Awaited<ReturnType<typeof unlockEmbeddedWallet>>; profile: StoredWallet }
type View = 'overview' | 'send' | 'receive' | 'swap' | 'activity'

function App() {
  const [session, setSession] = useState<WalletSession | null>(null)
  const [walletStatus, setWalletStatus] = useState<'new' | 'locked'>(hasStoredWallet() ? 'locked' : 'new')
  const [showReceive, setShowReceive] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [view, setView] = useState<View>('overview')
  const [copied, setCopied] = useState(false)

  const openWallet = (owner: WalletSession['owner'], profile = getStoredWallet()) => {
    if (!profile) throw new Error('No Kay wallet profile exists on this device.')
    setSession({ owner, profile })
  }

  if (!session) {
    return <WalletGate hasWallet={walletStatus === 'locked'} onCreate={async (name, password) => {
      const result = await createEmbeddedWallet(name, password)
      openWallet(result.wallet, result.storedWallet)
      setWalletStatus('locked')
    }} onUnlock={async (password) => openWallet(await unlockEmbeddedWallet(password))} />
  }

  const address = session.profile.smartWalletAddress
  if (!address) return <DeploymentRequired />
  const copyTopAddress = async () => { await navigator.clipboard?.writeText(address); setCopied(true); window.setTimeout(() => setCopied(false), 1400) }
  return <main className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <div className="brand-row"><img className="brand-logo" src={logo} alt="Kay" /><strong className="brand-name">Kay</strong><button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close navigation"><X size={18} /></button></div>
      <div className="wallet-identity"><img src={logo} alt="" /><div><strong>{session.profile.name}</strong><span>Smart wallet</span></div></div>
      <nav className="main-nav" aria-label="Wallet navigation"><span className="nav-label">Wallet</span><button className={`nav-item ${view === 'overview' ? 'active' : ''}`} onClick={() => setView('overview')}><WalletCards size={17} /> Overview</button><button className={`nav-item ${view === 'send' ? 'active' : ''}`} onClick={() => setView('send')}><Send size={17} /> Send</button><button className={`nav-item ${view === 'receive' ? 'active' : ''}`} onClick={() => setView('receive')}><ArrowDownLeft size={17} /> Receive</button><button className={`nav-item ${view === 'swap' ? 'active' : ''}`} onClick={() => setView('swap')}><Repeat2 size={17} /> Swap</button><button className={`nav-item ${view === 'activity' ? 'active' : ''}`} onClick={() => setView('activity')}><Activity size={17} /> Activity</button><a className="nav-item" href="#security"><ShieldCheck size={17} /> Security</a></nav>
      <div className="sidebar-bottom"><div className="network-status"><span className="status-dot" /> Sepolia network</div><div className="sidebar-profile"><div className="profile-avatar"><KeyRound size={14} /></div><div><strong>{session.profile.name}</strong><span>{shortAddress(address)}</span></div></div></div>
    </aside>
    {mobileNav && <button className="mobile-backdrop" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    <section className="main-content">
      <header className="topbar"><div className="breadcrumb"><button className="icon-button menu-toggle" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={19} /></button><span>Kay</span><span className="slash">/</span><strong>{view[0].toUpperCase() + view.slice(1)}</strong></div><div className="connected-wallet"><span className="status-dot" /> {shortAddress(address)}<button className="top-copy" onClick={() => void copyTopAddress()} aria-label="Copy wallet address">{copied ? 'Copied' : <Copy size={14} />}</button></div></header>
      <div className="page-content">{view === 'overview' && <WalletOverview profile={session.profile} address={address} onReceive={() => setView('receive')} />} {view === 'send' && <SendPage owner={session.owner} walletAddress={address} />} {view === 'receive' && <ReceivePage address={address} onOpenQr={() => setShowReceive(true)} />} {view === 'swap' && <SwapPage owner={session.owner} walletAddress={address} />} {view === 'activity' && <ActivityPage address={address} />}</div>
    </section>
    {showReceive && <ReceiveModal address={address} onClose={() => setShowReceive(false)} />}
  </main>
}

function WalletOverview({ profile, address, onReceive }: { profile: StoredWallet; address: string; onReceive: () => void }) {
  const [balance, setBalance] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const rpcUrl = import.meta.env.VITE_RPC_URL as string | undefined

  const refreshBalance = async () => {
    if (!rpcUrl || !profile.smartWalletAddress) return
    setRefreshing(true)
    try { setBalance(await readWalletBalance(new JsonRpcProvider(rpcUrl), profile.smartWalletAddress)) } finally { setRefreshing(false) }
  }
  useEffect(() => { void refreshBalance() }, [profile.smartWalletAddress, rpcUrl])

  const copy = async () => { await navigator.clipboard?.writeText(address); setCopied(true); window.setTimeout(() => setCopied(false), 1400) }
  return <>
    <div className="page-heading"><div><p className="eyebrow"><img src={logo} alt="" /> Personal smart wallet</p><h1>{profile.name}</h1><p className="page-subtitle">Your assets, activity, and wallet controls in one place.</p></div><button className="outline-button" onClick={onReceive}><ArrowDownLeft size={16} /> Receive</button></div>
    <section className="summary-grid"><article className="balance-card"><div className="card-kicker"><span>Smart wallet balance</span><span className="live-pill"><span className="status-dot" /> Sepolia</span></div><div className="balance-value">{balance === null ? '--' : Number(balance).toFixed(4)} <small>ETH</small></div><div className="balance-meta">{balance === null ? 'Connect a Sepolia RPC to load live balance' : 'Updated from the Sepolia network'}</div><div className="balance-actions"><button className="primary-button" onClick={onReceive}><ArrowDownLeft size={16} /> Receive</button><button className="dark-outline-button" onClick={copy}><Copy size={15} /> {copied ? 'Copied' : 'Copy address'}</button></div></article><article className="address-card"><div className="card-kicker"><span>Smart contract wallet address</span><WalletCards size={17} /></div><div className="address-large">{shortAddress(address, 10, 8)}</div><p>This is your deployed smart contract wallet address.</p><button className="icon-text-button" onClick={copy}><Copy size={15} /> {copied ? 'Copied' : 'Copy full address'}</button></article></section>
    <section id="activity" className="section-heading"><div><h2>Activity</h2><p>Transactions sent to and from your smart wallet.</p></div><button className="icon-text-button" onClick={() => void refreshBalance()}><RefreshCw className={refreshing ? 'spin' : ''} size={15} /> Refresh</button></section>
    <section className="activity-panel"><div className="empty-activity"><div className="activity-icon"><Activity size={19} /></div><h3>No transactions yet</h3><p>Once this wallet receives or sends assets, transaction history will appear here.</p><a href={`https://sepolia.etherscan.io/address/${address}`} target="_blank" rel="noreferrer">View on Sepolia Etherscan <ExternalLink size={14} /></a></div></section>
    <section id="security" className="security-strip"><ShieldCheck size={20} /><div><strong>Passkey-ready security</strong><span>Register a passkey from the unlock screen for biometric wallet access on this device.</span></div><LockKeyhole size={18} /></section>
  </>
}

function WalletGate({ hasWallet, onCreate, onUnlock }: { hasWallet: boolean; onCreate: (name: string, password: string) => Promise<void>; onUnlock: (password: string) => Promise<void> }) {
  const [mode, setMode] = useState<'create' | 'unlock'>(hasWallet ? 'unlock' : 'create')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [passkeyVerified, setPasskeyVerified] = useState(false)
  const registered = isPasskeyRegistered()

  const submit = async () => {
    setError('')
    if (mode === 'create' && name.trim().length < 2) return setError('Choose a name for this wallet.')
    if (password.length < 8) return setError('Use at least 8 characters for your wallet password.')
    if (mode === 'create' && password !== confirmation) return setError('The passwords do not match.')
    setBusy(true)
    try { await (mode === 'create' ? onCreate(name.trim(), password) : onUnlock(password)) } catch (caught) { setError(caught instanceof Error ? caught.message : 'The wallet could not be unlocked.') } finally { setBusy(false) }
  }
  const verifyPasskey = async () => { setError(''); setBusy(true); try { const unlockSecret = await authenticatePasskey(); await onUnlock(unlockSecret); setPasskeyVerified(true) } catch (caught) { setError(caught instanceof Error ? caught.message : 'Passkey verification failed.') } finally { setBusy(false) } }
  const createPasskey = async () => { setError(''); if (password.length < 8) return setError('Enter your wallet password before registering a passkey.'); setBusy(true); try { await registerPasskey((getStoredWallet()?.name ?? name.trim()) || 'Kay wallet', password); setPasskeyVerified(true) } catch (caught) { setError(caught instanceof Error ? caught.message : 'Passkey registration failed.') } finally { setBusy(false) } }
  return <main className="wallet-gate"><div className="gate-panel"><div className="gate-brand"><img src={logo} alt="Kay" /><strong>Kay</strong></div><div className="gate-icon">{mode === 'create' ? <WalletCards size={22} /> : <LockKeyhole size={21} />}</div><p className="eyebrow">Self-custody wallet</p><h1>{mode === 'create' ? 'Create your Kay wallet' : 'Unlock your Kay wallet'}</h1><p className="gate-copy">{mode === 'create' ? 'Name your wallet, create its encrypted owner key, and deploy a smart contract wallet on Base.' : 'Unlock the encrypted owner key stored on this device.'}</p>{mode === 'create' && <label>Wallet name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Main wallet" /></label>}<label>Wallet password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" onKeyDown={(event) => event.key === 'Enter' && void submit()} /></label>{mode === 'create' && <label>Confirm password<input type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Repeat your password" /></label>}{error && <p className="gate-error">{error}</p>}<button className="primary-button full-button" onClick={() => void submit()} disabled={busy}>{busy ? 'Working...' : mode === 'create' ? 'Create smart wallet' : 'Unlock wallet'} <ArrowUpRight size={16} /></button>{mode === 'unlock' && registered && <button className="passkey-button" onClick={() => void verifyPasskey()} disabled={busy}><KeyRound size={16} /> {passkeyVerified ? 'Passkey verified' : 'Verify with passkey'}</button>}{mode === 'create' && <button className="passkey-button" onClick={() => void createPasskey()} disabled={busy}><KeyRound size={16} /> Register passkey after creation</button>}<p className="gate-note"><ShieldCheck size={13} /> Your password never leaves this device.</p>{hasWallet && <button className="gate-switch" onClick={() => { setMode(mode === 'create' ? 'unlock' : 'create'); setError(''); setPassword(''); setConfirmation('') }}>{mode === 'create' ? 'Unlock existing wallet' : 'Create a new wallet'}</button>}</div></main>
}

function DeploymentRequired() {
  return <main className="wallet-gate"><div className="gate-panel"><div className="gate-brand"><img src={logo} alt="Kay" /><strong>Kay</strong></div><div className="gate-icon"><ShieldCheck size={22} /></div><p className="eyebrow">Sepolia smart wallet</p><h1>Deployment required</h1><p className="gate-copy">This local wallet was created before owner-funded deployment was enabled. Create a new Kay wallet so the owner deployment service can deploy its smart contract during creation.</p></div></main>
}

function SendPage({ owner, walletAddress }: { owner: WalletSession['owner']; walletAddress: string | null }) {
  const [assetType, setAssetType] = useState<'native' | 'token'>('native')
  const [token, setToken] = useState('')
  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => { setStatus(''); if (!walletAddress) return setStatus('Deploy the smart wallet before sending assets.'); setBusy(true); try { const receipt = assetType === 'native' ? await sendNative(owner, walletAddress, recipient, amount) : await sendToken(owner, walletAddress, token, recipient, amount); setStatus(`Transfer confirmed: ${receipt.hash}`) } catch (caught) { setStatus(caught instanceof Error ? caught.message : 'Transfer failed.') } finally { setBusy(false) } }
  return <PageFrame eyebrow="Sepolia transfer" title="Send assets" subtitle="Send Sepolia ETH or ERC-20 tokens from your smart wallet."><section className="form-card single-form"><label>Asset type<select value={assetType} onChange={(event) => setAssetType(event.target.value as 'native' | 'token')}><option value="native">Sepolia ETH</option><option value="token">ERC-20 token</option></select></label>{assetType === 'token' && <label>Token contract address<input value={token} onChange={(event) => setToken(event.target.value)} placeholder="0x..." /></label>}<label>Recipient address<input value={recipient} onChange={(event) => setRecipient(event.target.value)} placeholder="0x..." /></label><label>Amount {assetType === 'native' ? 'in ETH' : 'in token base units'}<input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder={assetType === 'native' ? '0.00' : '1000000'} /></label>{status && <p className="form-status">{status}</p>}<button className="primary-button full-button" onClick={() => void submit()} disabled={busy}>{busy ? 'Confirming...' : 'Send asset'} <ArrowUpRight size={16} /></button></section></PageFrame>
}

function ReceivePage({ address, onOpenQr }: { address: string; onOpenQr: () => void }) {
  return <PageFrame eyebrow="Sepolia receive" title="Receive assets" subtitle="Share your smart wallet address to receive ETH or supported tokens."><section className="form-card receive-page"><div className="address-large">{address}</div><button className="primary-button" onClick={onOpenQr}><ArrowDownLeft size={16} /> Open receive QR</button><button className="icon-text-button" onClick={() => void navigator.clipboard?.writeText(address)}><Copy size={15} /> Copy wallet address</button></section></PageFrame>
}

function SwapPage({ owner, walletAddress }: { owner: WalletSession['owner']; walletAddress: string | null }) {
  const [fromChain, setFromChain] = useState('11155111')
  const [toChain, setToChain] = useState('11155111')
  const [fromToken, setFromToken] = useState('0x0000000000000000000000000000000000000000')
  const [toToken, setToToken] = useState('0x0000000000000000000000000000000000000000')
  const [amount, setAmount] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => { setStatus(''); if (!walletAddress) return setStatus('Deploy the smart wallet before swapping assets.'); setBusy(true); try { const quote = await getLiFiQuote(fromChain, toChain, fromToken, toToken, amount, walletAddress); const receipt = await executeLiFiQuote(owner, walletAddress, quote); setStatus(`LI.FI swap confirmed: ${receipt.hash}`) } catch (caught) { setStatus(caught instanceof Error ? caught.message : 'Swap failed.') } finally { setBusy(false) } }
  return <PageFrame eyebrow="LI.FI aggregator" title="Swap tokens" subtitle="Request routes across supported chains through LI.FI. Sepolia is enabled for this testnet build."><section className="form-card single-form"><div className="field-row"><label>From chain<select value={fromChain} onChange={(event) => setFromChain(event.target.value)}><option value="11155111">Sepolia</option><option value="1">Ethereum</option><option value="137">Polygon</option><option value="42161">Arbitrum</option></select></label><label>To chain<select value={toChain} onChange={(event) => setToChain(event.target.value)}><option value="11155111">Sepolia</option><option value="1">Ethereum</option><option value="137">Polygon</option><option value="42161">Arbitrum</option></select></label></div><div className="field-row"><label>From token<input value={fromToken} onChange={(event) => setFromToken(event.target.value)} placeholder="Token address" /></label><label>To token<input value={toToken} onChange={(event) => setToToken(event.target.value)} placeholder="Token address" /></label></div><label>Amount in smallest token units<input value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="100000000000000000" /></label>{status && <p className="form-status">{status}</p>}<button className="primary-button full-button" onClick={() => void submit()} disabled={busy}>{busy ? 'Finding route...' : 'Get LI.FI quote and swap'} <Repeat2 size={16} /></button></section></PageFrame>
}

function ActivityPage({ address }: { address: string }) {
  const [items, setItems] = useState<Array<{ hash: string; status: string; timestamp: string; method?: string }>>([])
  const [status, setStatus] = useState('Loading transaction history...')
  useEffect(() => { void readWalletActivity(address).then((next) => { setItems(next); setStatus(next.length ? '' : 'No transactions found yet.') }).catch((caught) => setStatus(caught instanceof Error ? caught.message : 'Transaction history is unavailable.')) }, [address])
  return <PageFrame eyebrow="Sepolia history" title="Activity" subtitle="Track transactions for this smart wallet."><section className="activity-panel history-panel">{status && <p>{status}</p>}{items.map((item) => <a className="history-row" key={item.hash} href={`https://sepolia.etherscan.io/tx/${item.hash}`} target="_blank" rel="noreferrer"><span><strong>{item.method || 'Transaction'}</strong><small>{new Date(item.timestamp).toLocaleString()}</small></span><span>{item.status}<ExternalLink size={14} /></span></a>)}</section></PageFrame>
}

function PageFrame({ eyebrow, title, subtitle, children }: { eyebrow: string; title: string; subtitle: string; children: ReactNode }) {
  return <><div className="page-heading"><div><p className="eyebrow"><img src={logo} alt="" /> {eyebrow}</p><h1>{title}</h1><p className="page-subtitle">{subtitle}</p></div></div>{children}</>
}

function ReceiveModal({ address, onClose }: { address: string; onClose: () => void }) {
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => { let active = true; import('qrcode').then(({ default: QRCode }) => QRCode.toDataURL(address, { errorCorrectionLevel: 'H', margin: 4, width: 280, color: { dark: '#273b16', light: '#fffdf4' } })).then((data) => { if (active) setQr(data) }); return () => { active = false } }, [address])
  const copy = async () => { await navigator.clipboard?.writeText(address); setCopied(true); window.setTimeout(() => setCopied(false), 1400) }
  return <div className="modal-backdrop" onClick={onClose}><div className="receive-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close icon-button" onClick={onClose} aria-label="Close receive dialog"><X size={18} /></button><img className="modal-logo" src={logo} alt="Kay" /><p className="eyebrow">Receive assets</p><h2>Scan your wallet address</h2><p>Use this QR with a Sepolia-compatible wallet.</p><div className="qr-code">{qr ? <img src={qr} alt="QR code for the Kay wallet address" /> : <span>Generating QR...</span>}</div><div className="address-box"><span>{address}</span><button onClick={() => void copy}>{copied ? 'Copied' : <Copy size={16} />}</button></div><p className="modal-warning">Only send assets on the Sepolia network to this address.</p></div></div>
}

function shortAddress(address: string, start = 6, end = 4) { return address ? `${address.slice(0, start)}...${address.slice(-end)}` : 'Not deployed' }

export default App
