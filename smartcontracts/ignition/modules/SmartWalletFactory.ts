import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const SmartWalletFactoryModule = buildModule(
  "SmartWalletFactoryModule",
  (m) => {
    const smartWalletFactory = m.contract("SmartWalletFactory");

    return {
      smartWalletFactory,
    };
  }
);

export default SmartWalletFactoryModule;