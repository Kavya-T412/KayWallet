import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const SmartWalletModule = buildModule("SmartWalletModule", (m) => {
  const initialOwner = m.getAccount(0);

  const smartWallet = m.contract("SmartWallet", [initialOwner]);

  return {
    smartWallet,
  };
});

export default SmartWalletModule;