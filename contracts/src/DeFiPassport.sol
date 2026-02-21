// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {OApp, Origin, MessagingFee} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title DeFiPassport — Cross-Chain Privacy-Preserving Credit Registry
/// @notice Deployed on destination chains (Base Sepolia, etc.).
///         Receives credit tiers from Arbitrum's ShadowCreditScore via LayerZero.
///         Any DeFi protocol on this chain can query a user's credit tier
///         without knowing their actual balances on Arbitrum.
///
///         Use cases:
///           - ShadowLend: borrow limits based on tier
///           - AirdropVault: claim amounts based on tier
///           - Any protocol: gated access based on verified on-chain credit
contract DeFiPassport is OApp {
    // ─── Credit Profile ──────────────────────────────────────────────
    struct CreditProfile {
        uint8 tier;           // 0=None, 1=Bronze, 2=Silver, 3=Gold
        uint256 timestamp;    // When the tier was verified on source chain
        uint256 receivedAt;   // When this chain received the proof
        uint32 sourceChainEid; // Which chain computed the tier (e.g. 40231 = Arb Sepolia)
        bool verified;        // Whether a valid tier has been received
    }

    // Storage
    mapping(address => CreditProfile) public profiles;
    address[] public verifiedUsers;
    uint256 public totalVerified;

    // Tier names for display
    string[4] public tierNames = ["None", "Bronze", "Silver", "Gold"];

    // Events
    event CreditTierReceived(
        address indexed user,
        uint8 tier,
        uint32 sourceChainEid,
        uint256 timestamp
    );

    constructor(address _endpoint, address _owner)
        OApp(_endpoint, _owner)
        Ownable(_owner)
    {}

    // ─── LayerZero Receive ───────────────────────────────────────────
    function _lzReceive(
        Origin calldata _origin,
        bytes32,
        bytes calldata _message,
        address,
        bytes calldata
    ) internal override {
        (uint8 tier, address user, uint256 timestamp) =
            abi.decode(_message, (uint8, address, uint256));

        bool isNew = !profiles[user].verified;

        profiles[user] = CreditProfile({
            tier: tier,
            timestamp: timestamp,
            receivedAt: block.timestamp,
            sourceChainEid: _origin.srcEid,
            verified: true
        });

        if (isNew) {
            verifiedUsers.push(user);
            totalVerified++;
        }

        emit CreditTierReceived(user, tier, _origin.srcEid, timestamp);
    }

    // ─── Query Functions (for ShadowLend, AirdropVault, etc.) ────────

    /// @notice Get a user's credit tier. Returns 0 if not verified.
    function getTier(address _user) external view returns (uint8) {
        return profiles[_user].tier;
    }

    /// @notice Check if a user has a verified credit tier.
    function isVerified(address _user) external view returns (bool) {
        return profiles[_user].verified;
    }

    /// @notice Get full credit profile.
    function getProfile(address _user)
        external
        view
        returns (
            uint8 tier,
            string memory tierName,
            uint256 timestamp,
            uint256 receivedAt,
            uint32 sourceChain,
            bool verified
        )
    {
        CreditProfile storage p = profiles[_user];
        return (
            p.tier,
            tierNames[p.tier],
            p.timestamp,
            p.receivedAt,
            p.sourceChainEid,
            p.verified
        );
    }

    /// @notice Check if user meets a minimum tier requirement.
    /// @param _user The user to check
    /// @param _minTier Minimum tier required (1=Bronze, 2=Silver, 3=Gold)
    function meetsTier(address _user, uint8 _minTier) external view returns (bool) {
        return profiles[_user].verified && profiles[_user].tier >= _minTier;
    }
}
