import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const CANONICAL_ENTRYPOINT_V07 = "0x0000000071727De22E5E9d8BAf0edAc6f37da032";

const KayWalletModule = buildModule("KayWalletModule", (m) => {
  const initialOwner = m.getAccount(0);
  const entryPointAddress = m.getParameter("entryPoint", CANONICAL_ENTRYPOINT_V07);
  const initialKavSupply = m.getParameter("initialKavSupply", 1_000_000n * 10n ** 18n);
  const verificationSigner = m.getParameter("verificationSigner", initialOwner);

  // 1. Core Smart Account Infrastructure
  const factory = m.contract("SmartAccountFactory", [entryPointAddress]);
  const recoveryModule = m.contract("RecoveryModule", []);
  const spendingLimitModule = m.contract("SpendingLimitModule", []);
  const batchExecutionModule = m.contract("BatchExecutionModule", []);

  // 2. KavToken & Welcome Reward Infrastructure
  const kavToken = m.contract("KavToken", [initialOwner, initialKavSupply]);
  const kavTokenReward = m.contract("KavTokenReward", [
    kavToken,
    verificationSigner,
    initialOwner,
  ]);

  // Authorize reward contract to mint on KavToken
  m.call(kavToken, "setRewardContract", [kavTokenReward]);

  return {
    factory,
    recoveryModule,
    spendingLimitModule,
    batchExecutionModule,
    kavToken,
    kavTokenReward,
  };
});

export default KayWalletModule;
