import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const KavTokenModule = buildModule("KavTokenModule", (m) => {
  const initialOwner = m.getAccount(0);
  const initialSupply = m.getParameter("initialSupply", 1_000_000n * 10n ** 18n); // 1,000,000 KAY initial treasury

  // 1. Deploy KavToken
  const kavToken = m.contract("KavToken", [initialOwner, initialSupply]);

  // 2. Deploy KavTokenReward (verification authority signer defaults to deployer)
  const verificationSigner = m.getParameter("verificationSigner", initialOwner);
  const kavTokenReward = m.contract("KavTokenReward", [
    kavToken,
    verificationSigner,
    initialOwner,
  ]);

  // 3. Authorize KavTokenReward on KavToken
  m.call(kavToken, "setRewardContract", [kavTokenReward]);

  return {
    kavToken,
    kavTokenReward,
  };
});

export default KavTokenModule;
