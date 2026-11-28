import { run } from "hardhat";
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
    { name: "RecoveryModule", address: deployments.recoveryModule },
    { name: "SpendingLimitModule", address: deployments.spendingLimitModule },
    { name: "BatchExecutionModule", address: deployments.batchExecutionModule },
  ];

  for (const mod of modules) {
    try {
      console.log(`Verifying ${mod.name} at ${mod.address}...`);
      await run("verify:verify", {
        address: mod.address,
        constructorArguments: [],
      });
    } catch (err: any) {
      console.log(`${mod.name} verification:`, err.message);
    }
  }

  console.log("Verification finished.");
}

main().catch((err) => {
  console.error("Verification error:", err);
  process.exitCode = 1;
});
