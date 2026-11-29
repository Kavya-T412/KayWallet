// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "./KavToken.sol";

/**
 * @title KavTokenReward
 * @notice Distributes 10 KAY welcome rewards to verified KayWallet accounts
 * @dev Enforces backend-authorized cryptographic verification, single-claim policy, and replay protection
 */
contract KavTokenReward is Ownable, ReentrancyGuard {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    KavToken public immutable kavToken;
    address public verificationSigner;

    uint256 public constant REWARD_AMOUNT = 10 * 10 ** 18; // Exactly 10 KAY

    mapping(address => bool) public hasClaimed;
    mapping(bytes32 => bool) public isNonceUsed;

    event RewardClaimed(address indexed user, uint256 amount);
    event VerificationSignerUpdated(address indexed oldSigner, address indexed newSigner);

    error InvalidAddress();
    error AlreadyClaimed();
    error InvalidRewardAmount();
    error AuthorizationExpired();
    error NonceAlreadyUsed();
    error InvalidVerificationSignature();

    constructor(
        address _kavToken,
        address _verificationSigner,
        address _initialOwner
    ) Ownable(_initialOwner) {
        if (_kavToken == address(0) || _verificationSigner == address(0) || _initialOwner == address(0)) {
            revert InvalidAddress();
        }
        kavToken = KavToken(_kavToken);
        verificationSigner = _verificationSigner;
    }

    /**
     * @notice Update trusted verification authority signer
     */
    function setVerificationSigner(address newSigner) external onlyOwner {
        if (newSigner == address(0)) revert InvalidAddress();
        address old = verificationSigner;
        verificationSigner = newSigner;
        emit VerificationSignerUpdated(old, newSigner);
    }

    /**
     * @notice Claim 10 KAY welcome reward with trusted verification authorization
     * @param amount Must equal REWARD_AMOUNT (10 KAY)
     * @param expiry Unix timestamp until authorization remains valid
     * @param nonce Cryptographic unique salt preventing replay
     * @param signature Cryptographic signature by verification authority
     */
    function claimReward(
        uint256 amount,
        uint256 expiry,
        bytes32 nonce,
        bytes calldata signature
    ) external nonReentrant {
        if (hasClaimed[msg.sender]) revert AlreadyClaimed();
        if (amount != REWARD_AMOUNT) revert InvalidRewardAmount();
        if (block.timestamp > expiry) revert AuthorizationExpired();
        if (isNonceUsed[nonce]) revert NonceAlreadyUsed();

        // Construct cryptographic verification hash bound to wallet, chain, contract, amount, expiry, and nonce
        bytes32 messageHash = keccak256(
            abi.encodePacked(
                msg.sender,
                amount,
                block.chainid,
                address(this),
                expiry,
                nonce
            )
        );

        bytes32 ethSignedHash = messageHash.toEthSignedMessageHash();
        (address recovered, ECDSA.RecoverError err, ) = ethSignedHash.tryRecover(signature);
        if (err != ECDSA.RecoverError.NoError || recovered != verificationSigner) {
            revert InvalidVerificationSignature();
        }

        // Effects
        hasClaimed[msg.sender] = true;
        isNonceUsed[nonce] = true;

        // Interaction
        kavToken.mint(msg.sender, REWARD_AMOUNT);

        emit RewardClaimed(msg.sender, REWARD_AMOUNT);
    }
}
