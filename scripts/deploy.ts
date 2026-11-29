import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const CANONICAL_ENTRYPOINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function retry<T>(fn: () => Promise<T>, retries = 5, delay = 5000): Promise<T> {
  let lastError: any;
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      console.warn(`Attempt ${i + 1} failed: ${err.message || err}. Retrying in ${delay / 1000}s...`);
      await sleep(delay);
    }
  }
  throw lastError;
}

async function main() {
  const signers = await ethers.getSigners();
  if (!signers || signers.length === 0) {
    throw new Error(
      `No deployer account found for network "${network.name}". Please ensure PRIVATE_KEY is set in your .env file.`
    );
  }
  const deployer = signers[0];
  const chainId = (await ethers.provider.getNetwork()).chainId;

  console.log("=================================================");
  console.log(" KayWallet Smart Contract Deployment Pipeline");
  console.log("=================================================");
  console.log(`Network:   ${network.name} (Chain ID: ${chainId})`);
  console.log(`Deployer:  ${deployer.address}`);
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Balance:   ${ethers.formatEther(balance)} ETH\n`);

  let entryPointAddress = process.env.ENTRYPOINT_V07_ADDRESS || CANONICAL_ENTRYPOINT_V07;

  // On local networks, verify EntryPoint code or deploy a local instance
  if (chainId === 31337n) {
    const code = await ethers.provider.getCode(entryPointAddress);
    if (code === "0x") {
      console.log("Local network detected: EntryPoint v0.7 not found, deploying local EntryPoint...");
      const EntryPointFactory = await ethers.getContractFactory("MockEntryPoint");
      const entryPoint = await EntryPointFactory.deploy();
      await entryPoint.waitForDeployment();
      entryPointAddress = await entryPoint.getAddress();
      console.log(`Local EntryPoint deployed to: ${entryPointAddress}`);
    }
  }

  console.log(`Using EntryPoint v0.7: ${entryPointAddress}`);

  // 1. Deploy or reuse SmartAccountFactory
  let factoryAddress = "";
  let accountImplementation = "";
  if (chainId === 11155111n) {
    const existingFactory = "0x7b0BBac0340Aa84c13c28A8F34a6B8e220121313";
    const code = await ethers.provider.getCode(existingFactory);
    if (code !== "0x") {
      console.log(`\n[1/6] SmartAccountFactory already deployed at: ${existingFactory}`);
      factoryAddress = existingFactory;
      const Factory = await ethers.getContractFactory("SmartAccountFactory");
      const factoryContract = Factory.attach(existingFactory) as any;
      accountImplementation = await factoryContract.accountImplementation();
      console.log(`SmartAccount Implementation:           ${accountImplementation}`);
    }
  }

  if (!factoryAddress) {
    console.log("\n[1/6] Deploying SmartAccountFactory...");
    const Factory = await ethers.getContractFactory("SmartAccountFactory");
    const factory = await retry(async () => {
      const f = await Factory.deploy(entryPointAddress);
      await f.waitForDeployment();
      return f;
    });
    factoryAddress = await factory.getAddress();
    accountImplementation = await factory.accountImplementation();
    console.log(`SmartAccountFactory deployed to:       ${factoryAddress}`);
    console.log(`SmartAccount Implementation deployed to: ${accountImplementation}`);
    await sleep(4000);
  }

  // 2. Deploy RecoveryModule
  console.log("\n[2/6] Deploying RecoveryModule...");
  const Recovery = await ethers.getContractFactory("RecoveryModule");
  const recovery = await retry(async () => {
    const r = await Recovery.deploy();
    await r.waitForDeployment();
    return r;
  });
  const recoveryAddress = await recovery.getAddress();
  console.log(`RecoveryModule deployed to:            ${recoveryAddress}`);
  await sleep(4000);

  // 3. Deploy SpendingLimitModule
  console.log("\n[3/6] Deploying SpendingLimitModule...");
  const Spending = await ethers.getContractFactory("SpendingLimitModule");
  const spending = await retry(async () => {
    const s = await Spending.deploy();
    await s.waitForDeployment();
    return s;
  });
  const spendingAddress = await spending.getAddress();
  console.log(`SpendingLimitModule deployed to:       ${spendingAddress}`);
  await sleep(4000);

  // 4. Deploy BatchExecutionModule
  console.log("\n[4/6] Deploying BatchExecutionModule...");
  const Batch = await ethers.getContractFactory("BatchExecutionModule");
  const batch = await retry(async () => {
    const b = await Batch.deploy();
    await b.waitForDeployment();
    return b;
  });
  const batchAddress = await batch.getAddress();
  console.log(`BatchExecutionModule deployed to:      ${batchAddress}`);
  await sleep(4000);

  // 5. Deploy KavToken (KAY)
  console.log("\n[5/6] Deploying KavToken (KAY)...");
  const initialSupply = ethers.parseUnits("1000000", 18); // 1,000,000 KAY
  const KavTokenFactory = await ethers.getContractFactory("KavToken");
  const kavToken = await retry(async () => {
    const kt = await KavTokenFactory.deploy(deployer.address, initialSupply);
    await kt.waitForDeployment();
    return kt;
  });
  const kavTokenAddress = await kavToken.getAddress();
  console.log(`KavToken (KAY) deployed to:            ${kavTokenAddress}`);
  await sleep(4000);

  // 6. Deploy KavTokenReward
  console.log("\n[6/6] Deploying KavTokenReward...");
  const verificationSigner = process.env.VERIFICATION_SIGNER_ADDRESS || deployer.address;
  const RewardFactory = await ethers.getContractFactory("KavTokenReward");
  const kavTokenReward = await retry(async () => {
    const kr = await RewardFactory.deploy(
      kavTokenAddress,
      verificationSigner,
      deployer.address
    );
    await kr.waitForDeployment();
    return kr;
  });
  const kavTokenRewardAddress = await kavTokenReward.getAddress();
  console.log(`KavTokenReward deployed to:            ${kavTokenRewardAddress}`);
  console.log(`Verification Signer set to:            ${verificationSigner}`);
  await sleep(4000);

  // Authorize KavTokenReward contract on KavToken
  console.log("\nAuthorizing KavTokenReward contract to mint on KavToken...");
  await retry(async () => {
    const authTx = await kavToken.setRewardContract(kavTokenRewardAddress);
    await authTx.wait();
  });
  console.log("KavToken.setRewardContract confirmed!");

  const deploymentData = {
    network: network.name,
    chainId: Number(chainId),
    entryPoint: entryPointAddress,
    factory: factoryAddress,
    accountImplementation,
    recoveryModule: recoveryAddress,
    spendingLimitModule: spendingAddress,
    batchExecutionModule: batchAddress,
    kavToken: kavTokenAddress,
    kavTokenReward: kavTokenRewardAddress,
    verificationSigner,
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
  };

  // 1. Write to deployments.json
  const deploymentsFile = path.join(__dirname, "..", "deployments.json");
  fs.writeFileSync(deploymentsFile, JSON.stringify(deploymentData, null, 2));
  console.log(`\nDeployment saved to: ${deploymentsFile}`);

  // 2. Sync to extension contracts.json
  const extensionContractsFile = path.join(
    __dirname,
    "..",
    "extension",
    "src",
    "constants",
    "contracts.json"
  );
  fs.writeFileSync(extensionContractsFile, JSON.stringify(deploymentData, null, 2));
  console.log(`Deployment synced to extension: ${extensionContractsFile}`);

  console.log("\n=================================================");
  console.log(" Deployment Pipeline Completed Successfully!");
  console.log("=================================================");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Deployment failed:", error);
    process.exit(1);
  });
