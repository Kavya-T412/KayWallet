// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract SmartWallet is Ownable {
    event Deposit(address indexed sender, uint256 amount);
    event Withdrawal(address indexed recipient, uint256 amount);
    event TokenTransfer(address indexed token, address indexed recipient, uint256 amount);
    event Executed(address indexed target, uint256 value);

    constructor(address initialOwner) Ownable(initialOwner) {}

    receive() external payable {
        emit Deposit(msg.sender, msg.value);
    }

    function withdraw(address payable recipient, uint256 amount) external onlyOwner {
        require(recipient != address(0), "Invalid recipient");
        require(amount <= address(this).balance, "Insufficient balance");
        (bool success, ) = recipient.call{value: amount}("");
        require(success, "Transfer failed");
        emit Withdrawal(recipient, amount);
    }

    function transferToken(address token, address recipient, uint256 amount) external onlyOwner {
        require(token != address(0) && recipient != address(0), "Invalid address");
        (bool success, bytes memory result) = token.call(
            abi.encodeWithSignature("transfer(address,uint256)", recipient, amount)
        );
        require(success && (result.length == 0 || abi.decode(result, (bool))), "Token transfer failed");
        emit TokenTransfer(token, recipient, amount);
    }

    function execute(address target, uint256 value, bytes calldata data)
        external
        onlyOwner
        returns (bytes memory result)
    {
        require(target != address(0), "Invalid target");
        (bool success, bytes memory response) = target.call{value: value}(data);
        require(success, "Execution failed");
        emit Executed(target, value);
        return response;
    }

    function walletBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
