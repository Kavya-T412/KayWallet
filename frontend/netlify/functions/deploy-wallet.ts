import { Contract, JsonRpcProvider, Wallet } from 'ethers'

const FACTORY_ABI = [
  'function createWallet(address owner) returns (address wallet)',
  'event WalletCreated(address indexed owner, address indexed wallet)',
]

export default async function handler(request: Request) {
  if (request.method !== 'POST') return json({ error: 'POST is required.' }, 405)
  const { ownerAddress } = await request.json() as { ownerAddress?: string }
  if (!ownerAddress || !/^0x[a-fA-F0-9]{40}$/.test(ownerAddress)) return json({ error: 'A valid owner address is required.' }, 400)

  const rpcUrl = process.env.SEPOLIA_RPC_URL
  const deployerKey = process.env.SEPOLIA_DEPLOYER_PRIVATE_KEY
  const factoryAddress = process.env.SEPOLIA_FACTORY_ADDRESS
  if (!rpcUrl || !deployerKey || !factoryAddress) return json({ error: 'The Sepolia deployment service is not configured.' }, 503)

  try {
    const provider = new JsonRpcProvider(rpcUrl, 11155111)
    const deployer = new Wallet(deployerKey, provider)
    const factory = new Contract(factoryAddress, FACTORY_ABI, deployer)
    const transaction = await factory.createWallet(ownerAddress)
    const receipt = await transaction.wait()
    const event = receipt?.logs.map((log: unknown) => {
      try { return factory.interface.parseLog(log as never) } catch { return null }
    }).find((parsed: { name?: string } | null) => parsed?.name === 'WalletCreated')
    const walletAddress = event?.args?.wallet as string | undefined
    if (!walletAddress) return json({ error: 'Deployment completed without a wallet address.' }, 502)
    return json({ walletAddress, transactionHash: receipt.hash })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Sepolia deployment failed.'
    return json({ error: message }, 502)
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } })
}
