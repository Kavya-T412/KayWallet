// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {SmartWallet} from "./SmartWallet.sol";

contract SmartWalletFactory {
    event WalletCreated(address indexed owner, address indexed wallet);

    function createWallet(address owner) external returns (address wallet) {
        require(owner != address(0), "Invalid owner");
        wallet = address(new SmartWallet(owner));
        emit WalletCreated(owner, wallet);
    }
}
