import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const CANONICAL_ENTRYPOINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";

async function main() {
  const [deployer] = await ethers.getSigners();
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

  // 1. Deploy SmartAccountFactory
  console.log("\n[1/4] Deploying SmartAccountFactory...");
  const Factory = await ethers.getContractFactory("SmartAccountFactory");
  const factory = await Factory.deploy(entryPointAddress);
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();
  const accountImplementation = await factory.accountImplementation();
  console.log(`SmartAccountFactory deployed to:       ${factoryAddress}`);
  console.log(`SmartAccount Implementation deployed to: ${accountImplementation}`);

  // 2. Deploy RecoveryModule
  console.log("\n[2/4] Deploying RecoveryModule...");
  const Recovery = await ethers.getContractFactory("RecoveryModule");
  const recovery = await Recovery.deploy();
  await recovery.waitForDeployment();
  const recoveryAddress = await recovery.getAddress();
  console.log(`RecoveryModule deployed to:            ${recoveryAddress}`);

  // 3. Deploy SpendingLimitModule
  console.log("\n[3/4] Deploying SpendingLimitModule...");
  const Spending = await ethers.getContractFactory("SpendingLimitModule");
  const spending = await Spending.deploy();
  await spending.waitForDeployment();
  const spendingAddress = await spending.getAddress();
  console.log(`SpendingLimitModule deployed to:       ${spendingAddress}`);

  // 4. Deploy BatchExecutionModule
  console.log("\n[4/4] Deploying BatchExecutionModule...");
  const Batch = await ethers.getContractFactory("BatchExecutionModule");
  const batch = await Batch.deploy();
  await batch.waitForDeployment();
  const batchAddress = await batch.getAddress();
  console.log(`BatchExecutionModule deployed to:      ${batchAddress}`);

  const deploymentData = {
    network: network.name,
    chainId: Number(chainId),
    entryPoint: entryPointAddress,
    factory: factoryAddress,
    accountImplementation,
    recoveryModule: recoveryAddress,
    spendingLimitModule: spendingAddress,
    batchExecutionModule: batchAddress,
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
  };

  // Write deployments to root
  const deploymentsPath = path.join(__dirname, "../deployments.json");
  fs.writeFileSync(deploymentsPath, JSON.stringify(deploymentData, null, 2));
  console.log(`\nDeployment saved to: ${deploymentsPath}`);

  // Sync with extension constants
  const extensionConstantsDir = path.join(__dirname, "../extension/src/constants");
  if (!fs.existsSync(extensionConstantsDir)) {
    fs.mkdirSync(extensionConstantsDir, { recursive: true });
  }
  const extensionDeploymentPath = path.join(extensionConstantsDir, "contracts.json");
  fs.writeFileSync(extensionDeploymentPath, JSON.stringify(deploymentData, null, 2));
  console.log(`Deployment synced to extension: ${extensionDeploymentPath}`);

  console.log("\n=================================================");
  console.log(" Deployment Completed Successfully!");
  console.log("=================================================");
}

main().catch((error) => {
  console.error("Deployment failed:", error);
  process.exitCode = 1;
});
