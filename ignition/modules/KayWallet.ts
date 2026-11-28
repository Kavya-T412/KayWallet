import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const CANONICAL_ENTRYPOINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";

const KayWalletModule = buildModule("KayWalletModule", (m) => {
  const entryPointAddress = m.getParameter("entryPoint", CANONICAL_ENTRYPOINT_V07);

  // Deploy SmartAccountFactory
  const factory = m.contract("SmartAccountFactory", [entryPointAddress]);

  // Deploy Modules
  const recoveryModule = m.contract("RecoveryModule", []);
  const spendingLimitModule = m.contract("SpendingLimitModule", []);
  const batchExecutionModule = m.contract("BatchExecutionModule", []);

  return {
    factory,
    recoveryModule,
    spendingLimitModule,
    batchExecutionModule,
  };
});

export default KayWalletModule;
