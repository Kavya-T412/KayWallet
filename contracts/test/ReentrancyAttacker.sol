// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "../interfaces/ISmartAccount.sol";

contract ReentrancyAttacker {
    ISmartAccount public targetAccount;
    bool public attacked;

    constructor(address _targetAccount) {
        targetAccount = ISmartAccount(_targetAccount);
    }

    // Called when ETH is sent to this contract
    receive() external payable {
        if (!attacked) {
            attacked = true;
            // Attempt to re-enter targetAccount.execute while inside execution
            targetAccount.execute(msg.sender, 0, "");
        }
    }
}
