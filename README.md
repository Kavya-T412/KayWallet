# Kay Smart Wallet

Kay is a self-custody smart contract wallet with a browser extension-style interface on the Sepolia testnet. Users choose the wallet name, create an encrypted owner key, and receive a dedicated `SmartWallet` contract deployed by the application owner during wallet creation. They can then view the smart-wallet address and balance, send and receive assets, swap through LI.FI, track activity, and share a high-contrast QR address.

## Structure

- `frontend/` React + Vite wallet UI, ethers helpers, QR generation, and optional passkey verification
- `frontend/netlify/functions/` owner-funded serverless deployment function
- `smartcontracts/` Hardhat project with the `SmartWallet` Solidity contract

## Run the frontend

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

Set these variables in `frontend/.env` before creating a wallet:

```env
VITE_RPC_URL=https://sepolia.infura.io/v3/your_project_id
VITE_FACTORY_ADDRESS=deployed_sepolia_factory_address
VITE_DEPLOY_API_URL=/.netlify/functions/deploy-wallet
VITE_SEPOLIA_EXPLORER_API_URL=https://eth-sepolia.blockscout.com/api/v2
VITE_LIFI_API_KEY=your_lifi_api_key_optional
```

Set these Netlify environment variables for the owner deployment function:

```env
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/your_project_id
SEPOLIA_DEPLOYER_PRIVATE_KEY=owner_deployer_private_key
SEPOLIA_FACTORY_ADDRESS=deployed_sepolia_factory_address
```

`VITE_RPC_URL` reads Sepolia balances. The private owner key is encrypted with the password and stored only in the browser's local storage. Passkeys verify the user and then unlock the stored wallet session. LI.FI uses `https://li.quest/v1/quote`; `VITE_LIFI_API_KEY` is optional and should be proxied server-side for production deployments.

The owner deployer pays deployment gas during wallet creation. Configure these secrets only in Netlify Functions, never as `VITE_` variables: `SEPOLIA_RPC_URL`, `SEPOLIA_DEPLOYER_PRIVATE_KEY`, and `SEPOLIA_FACTORY_ADDRESS`. The deployer account must hold Sepolia ETH. Users do not fund deployment or perform a second deployment step.

For Netlify, set the same `VITE_RPC_URL` and `VITE_FACTORY_ADDRESS` environment variables in Site configuration and use:

```text
Base directory: frontend
Build command: npm run build
Publish directory: frontend/dist
```

Set the Netlify Functions environment variables above, deploy the factory to Sepolia, and put its address in `VITE_FACTORY_ADDRESS`. The Send and Swap pages require the smart wallet to be deployed and funded with Sepolia ETH or tokens.

## Compile the contract

```bash
cd smartcontracts
npm install
npm run build
```

The contract supports native ETH deposits, owner-authorized withdrawals, ERC20 transfers, and owner-authorized router execution for swaps. `SmartWalletFactory.sol` creates one contract wallet per generated owner address. Add transaction simulation, token allowlists, LI.FI route allowlisting, rate limits/authentication on the deployment function, and server-side transaction indexing before production use. Browser local storage is suitable for a prototype, not a production custody system.
