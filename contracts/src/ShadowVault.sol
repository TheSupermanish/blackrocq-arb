// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {EncryptedERC20} from "./EncryptedERC20.sol";
import {MockERC20} from "./MockERC20.sol";

/// @title ShadowVault — Privacy on-ramp / off-ramp
/// @notice Bridges regular ERC20 <-> encrypted ERC20.
/// Must be registered as an authorized operator on each EncryptedERC20.
///
/// Security note (testnet): handleBurn uses silent fail (burns 0 if insufficient).
/// The vault mints underlying regardless. In production, use async FHE.decrypt()
/// on the actual burned amount before releasing collateral.
contract ShadowVault {
    mapping(address => address) public encToUnderlying; // sUSDC -> MockUSDC
    address public owner;

    event Shielded(address indexed user, address indexed encToken, uint256 amount);
    event Unshielded(address indexed user, address indexed encToken, uint256 amount);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    /// @notice Register a pair: encrypted token <-> underlying mock token.
    function registerToken(address encToken, address underlying) external onlyOwner {
        encToUnderlying[encToken] = underlying;
    }

    /// @notice Deposit (Shield): lock underlying ERC20 and mint encrypted tokens.
    /// 1. User approves vault for underlying token (e.g., MockUSDC)
    /// 2. User calls deposit(sUSDC_address, amount)
    /// 3. Vault pulls underlying from user via transferFrom
    /// 4. Vault encrypts amount on-chain and calls EncryptedERC20.handleMint
    function deposit(address encToken, uint256 amount) external {
        address underlying = encToUnderlying[encToken];
        require(underlying != address(0), "Token not registered");

        IERC20(underlying).transferFrom(msg.sender, address(this), amount);

        euint128 encAmount = FHE.asEuint128(amount);
        FHE.allow(encAmount, encToken);
        EncryptedERC20(encToken).handleMint(msg.sender, encAmount);

        emit Shielded(msg.sender, encToken, amount);
    }

    /// @notice Withdraw (Unshield): burn encrypted tokens and return underlying ERC20.
    /// Amount is plaintext — privacy tradeoff at exit boundary.
    ///
    /// Testnet simplification: mints fresh MockERC20 tokens instead of holding
    /// collateral. Production would use real collateral + async FHE.decrypt for
    /// withdrawal verification.
    function withdraw(address encToken, uint256 amount) external {
        address underlying = encToUnderlying[encToken];
        require(underlying != address(0), "Token not registered");

        euint128 encAmount = FHE.asEuint128(amount);
        FHE.allow(encAmount, encToken);
        EncryptedERC20(encToken).handleBurn(msg.sender, encAmount);

        // Testnet: mint fresh mock tokens. Production: transfer from vault collateral.
        MockERC20(underlying).mint(msg.sender, amount);

        emit Unshielded(msg.sender, encToken, amount);
    }
}
