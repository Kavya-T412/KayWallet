export type UniswapQuote = {
  quote: string
  route: string
}

const UNISWAP_API_URL = 'https://trade-api.gateway.uniswap.org/v1/quote'

export async function getUniswapQuote(inputToken: string, outputToken: string, amount: string): Promise<UniswapQuote> {
  const apiKey = import.meta.env.VITE_UNISWAP_API_KEY
  if (!apiKey) {
    throw new Error('Add VITE_UNISWAP_API_KEY to request live Uniswap quotes.')
  }

  const response = await fetch(UNISWAP_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
    body: JSON.stringify({
      type: 'EXACT_INPUT',
      amount,
      tokenIn: inputToken,
      tokenOut: outputToken,
      chainId: 8453,
      swapper: '0x0000000000000000000000000000000000000000',
    }),
  })

  if (!response.ok) throw new Error(`Uniswap quote failed with status ${response.status}.`)
  const data = await response.json() as { quote?: string; routing?: string }
  return { quote: data.quote ?? '0', route: data.routing ?? 'CLASSIC' }
}
