import { run, ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const deploymentsPath = path.join(__dirname, "../deployments.json");
  if (!fs.existsSync(deploymentsPath)) {
    throw new Error("deployments.json not found. Run deploy script first.");
  }

  const deployments = JSON.parse(fs.readFileSync(deploymentsPath, "utf-8"));
  console.log(`Verifying contracts on network: ${deployments.network}...`);

  // Verify Factory
  try {
    console.log(`Verifying SmartAccountFactory at ${deployments.factory}...`);
    await run("verify:verify", {
      address: deployments.factory,
      constructorArguments: [deployments.entryPoint],
    });
  } catch (err: any) {
    console.log("Factory verification:", err.message);
  }

  // Verify Modules
  const modules = [
    { name: "RecoveryModule", address: deployments.recoveryModule, args: [] },
    { name: "SpendingLimitModule", address: deployments.spendingLimitModule, args: [] },
    { name: "BatchExecutionModule", address: deployments.batchExecutionModule, args: [] },
  ];

  for (const mod of modules) {
    try {
      console.log(`Verifying ${mod.name} at ${mod.address}...`);
      await run("verify:verify", {
        address: mod.address,
        constructorArguments: mod.args,
      });
    } catch (err: any) {
      console.log(`${mod.name} verification:`, err.message);
    }
  }

  // Verify KavToken
  if (deployments.kavToken) {
    try {
      console.log(`Verifying KavToken at ${deployments.kavToken}...`);
      const initialSupply = ethers.parseUnits("1000000", 18);
      await run("verify:verify", {
        address: deployments.kavToken,
        constructorArguments: [deployments.deployer, initialSupply],
      });
    } catch (err: any) {
      console.log("KavToken verification:", err.message);
    }
  }

  // Verify KavTokenReward
  if (deployments.kavTokenReward) {
    try {
      console.log(`Verifying KavTokenReward at ${deployments.kavTokenReward}...`);
      await run("verify:verify", {
        address: deployments.kavTokenReward,
        constructorArguments: [
          deployments.kavToken,
          deployments.verificationSigner || deployments.deployer,
          deployments.deployer,
        ],
      });
    } catch (err: any) {
      console.log("KavTokenReward verification:", err.message);
    }
  }

  console.log("Verification finished.");
}

main().catch((err) => {
  console.error("Verification error:", err);
  process.exitCode = 1;
});
