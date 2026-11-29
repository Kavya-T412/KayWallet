// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title KavToken
 * @notice Native project ERC-20 token for KayWallet on Ethereum Sepolia
 * @dev Controlled minting restricted strictly to the contract owner and authorized reward contracts
 */
contract KavToken is ERC20, Ownable {
    address public rewardContract;

    event RewardContractUpdated(address indexed oldRewardContract, address indexed newRewardContract);
    event TokensMinted(address indexed minter, address indexed recipient, uint256 amount);

    error UnauthorizedMinter();
    error InvalidAddress();
    error ZeroAmount();

    modifier onlyAuthorizedMinter() {
        if (msg.sender != owner() && msg.sender != rewardContract) {
            revert UnauthorizedMinter();
        }
        _;
    }

    /**
     * @param initialOwner Deployer or treasury address that will own the token contract
     * @param initialSupply Initial supply minted to initialOwner (e.g. 1,000,000 KAY)
     */
    constructor(
        address initialOwner,
        uint256 initialSupply
    ) ERC20("KavToken", "KAY") Ownable(initialOwner) {
        if (initialOwner == address(0)) revert InvalidAddress();
        if (initialSupply > 0) {
            _mint(initialOwner, initialSupply);
        }
    }

    /**
     * @notice Set or update the authorized reward distribution contract
     * @param _rewardContract Address of KavTokenReward contract
     */
    function setRewardContract(address _rewardContract) external onlyOwner {
        if (_rewardContract == address(0)) revert InvalidAddress();
        address old = rewardContract;
        rewardContract = _rewardContract;
        emit RewardContractUpdated(old, _rewardContract);
    }

    /**
     * @notice Mint new KAY tokens (restricted strictly to owner or authorized reward contract)
     * @param to Recipient address
     * @param amount Token amount in wei (18 decimals)
     */
    function mint(address to, uint256 amount) external onlyAuthorizedMinter {
        if (to == address(0)) revert InvalidAddress();
        if (amount == 0) revert ZeroAmount();
        _mint(to, amount);
        emit TokensMinted(msg.sender, to, amount);
    }
}
