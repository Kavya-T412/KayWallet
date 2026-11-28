// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import "@openzeppelin/contracts/utils/Create2.sol";
import "./SmartAccount.sol";

/**
 * @title SmartAccountFactory
 * @notice Factory for deterministic CREATE2 deployment of ERC-4337 SmartAccount proxies
 */
contract SmartAccountFactory {
    SmartAccount public immutable accountImplementation;

    event AccountCreated(address indexed account, address indexed owner, uint256 salt);

    error InvalidOwner();
    error AccountCreationFailed();

    constructor(IEntryPoint entryPoint) {
        accountImplementation = new SmartAccount(entryPoint);
    }

    /**
     * @notice Deploy a new SmartAccount proxy deterministically using CREATE2
     * @param owner The initial owner of the smart account
     * @param salt The unique salt allowing multiple accounts per owner
     * @return ret The deployed SmartAccount instance
     */
    function createAccount(address owner, uint256 salt) external returns (SmartAccount ret) {
        if (owner == address(0)) revert InvalidOwner();

        address addr = getAddress(owner, salt);
        uint256 codeSize = addr.code.length;
        if (codeSize > 0) {
            return SmartAccount(payable(addr));
        }

        bytes memory initData = abi.encodeCall(SmartAccount.initialize, (owner));
        bytes memory proxyBytecode = abi.encodePacked(
            type(ERC1967Proxy).creationCode,
            abi.encode(address(accountImplementation), initData)
        );

        address deployed = Create2.deploy(0, bytes32(salt), proxyBytecode);
        if (deployed != addr) revert AccountCreationFailed();

        emit AccountCreated(deployed, owner, salt);
        return SmartAccount(payable(deployed));
    }

    /**
     * @notice Calculate the counterfactual address of a SmartAccount before on-chain deployment
     * @param owner The target owner
     * @param salt The unique salt
     * @return The deterministic CREATE2 address
     */
    function getAddress(address owner, uint256 salt) public view returns (address) {
        return getAccountAddress(owner, salt);
    }

    /**
     * @notice Calculate the counterfactual address (named without collision with ethers.js BaseContract.getAddress)
     */
    function getAccountAddress(address owner, uint256 salt) public view returns (address) {
        bytes memory initData = abi.encodeCall(SmartAccount.initialize, (owner));
        bytes memory proxyBytecode = abi.encodePacked(
            type(ERC1967Proxy).creationCode,
            abi.encode(address(accountImplementation), initData)
        );
        return Create2.computeAddress(bytes32(salt), keccak256(proxyBytecode), address(this));
    }
}
