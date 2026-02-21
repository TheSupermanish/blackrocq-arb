// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {OApp, Origin, MessagingFee, MessagingReceipt} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import {OptionsBuilder} from "@layerzerolabs/oapp-evm/contracts/oapp/libs/OptionsBuilder.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {FHE, ebool} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "./EncryptedERC20.sol";

/// @title ShadowCreditScore — Privacy-Preserving Cross-Chain Credit Tier
/// @notice Deployed on Arbitrum Sepolia (FHE chain). Users prove their encrypted
///         balances meet tier thresholds using FHE proofs, then the contract
///         relays ONLY the tier (Gold/Silver/Bronze) cross-chain via LayerZero.
///
///         Architecture:
///           User proves:  sETH >= X, sUSDC >= Y, sBTC >= Z  (all encrypted, on Arb)
///           Contract sends: "User is GOLD tier" (plaintext tier, to Base/OP/Polygon)
///           Result: DeFi on other chains knows creditworthiness, NOT actual balances
contract ShadowCreditScore is OApp {
    using OptionsBuilder for bytes;

    // ─── Tier Levels ───────────────────────────────────────────────
    uint8 public constant TIER_NONE   = 0;
    uint8 public constant TIER_BRONZE = 1;
    uint8 public constant TIER_SILVER = 2;
    uint8 public constant TIER_GOLD   = 3;

    // ─── Tier Thresholds (minimum balance per token, 18 decimals) ──
    struct TierThreshold {
        uint256 ethMin;
        uint256 usdcMin;
        uint256 btcMin;
    }

    // Token addresses on Arbitrum Sepolia
    address public immutable sETH;
    address public immutable sUSDC;
    address public immutable sBTC;

    // Tier configs
    TierThreshold public goldThreshold;
    TierThreshold public silverThreshold;
    TierThreshold public bronzeThreshold;

    // User proof handles (submitted after calling proveBalanceAbove on each token)
    mapping(address => ebool) public ethProofs;
    mapping(address => ebool) public usdcProofs;
    mapping(address => ebool) public btcProofs;
    mapping(address => uint8) public targetTiers;

    // Computed tiers
    mapping(address => uint8) public userTiers;
    mapping(address => uint256) public tierTimestamps;

    // LZ config
    uint128 public constant DST_GAS = 500_000;

    // Events
    event ProofsSubmitted(address indexed user, uint8 targetTier);
    event CreditTierComputed(address indexed user, uint8 tier);
    event CreditTierRelayed(uint32 indexed dstEid, address indexed user, uint8 tier);

    constructor(
        address _endpoint,
        address _owner,
        address _sETH,
        address _sUSDC,
        address _sBTC
    ) OApp(_endpoint, _owner) Ownable(_owner) {
        sETH = _sETH;
        sUSDC = _sUSDC;
        sBTC = _sBTC;

        // Gold: 5 ETH, 10k USDC, 0.5 BTC
        goldThreshold = TierThreshold(5 ether, 10_000 ether, 0.5 ether);
        // Silver: 1 ETH, 1k USDC, 0.1 BTC
        silverThreshold = TierThreshold(1 ether, 1_000 ether, 0.1 ether);
        // Bronze: 0.1 ETH, 100 USDC, 0.01 BTC
        bronzeThreshold = TierThreshold(0.1 ether, 100 ether, 0.01 ether);
    }

    // ─── Step 1: User submits proof handles ─────────────────────────
    /// @notice After calling proveBalanceAbove() on each token at your target
    ///         tier's thresholds, submit the proof handles here.
    /// @param _targetTier 1=Bronze, 2=Silver, 3=Gold
    /// @param _ethProof ebool from sETH.proveBalanceAbove(threshold)
    /// @param _usdcProof ebool from sUSDC.proveBalanceAbove(threshold)
    /// @param _btcProof ebool from sBTC.proveBalanceAbove(threshold)
    function submitProofs(
        uint8 _targetTier,
        ebool _ethProof,
        ebool _usdcProof,
        ebool _btcProof
    ) external {
        require(_targetTier >= TIER_BRONZE && _targetTier <= TIER_GOLD, "Invalid tier");

        ethProofs[msg.sender] = _ethProof;
        usdcProofs[msg.sender] = _usdcProof;
        btcProofs[msg.sender] = _btcProof;
        targetTiers[msg.sender] = _targetTier;

        emit ProofsSubmitted(msg.sender, _targetTier);
    }

    // ─── Step 2: Compute tier and relay cross-chain ──────────────────
    /// @notice Once FHE proofs are decrypted, compute the tier and relay to
    ///         the destination chain's DeFi Passport.
    function computeAndRelay(uint32 _dstEid)
        external
        payable
        returns (MessagingReceipt memory receipt)
    {
        require(targetTiers[msg.sender] > 0, "No proofs submitted");

        // Read decrypted results from each token contract
        (bool ethOk, bool ethReady) = EncryptedERC20(sETH).getProofResult(ethProofs[msg.sender]);
        (bool usdcOk, bool usdcReady) = EncryptedERC20(sUSDC).getProofResult(usdcProofs[msg.sender]);
        (bool btcOk, bool btcReady) = EncryptedERC20(sBTC).getProofResult(btcProofs[msg.sender]);

        require(ethReady && usdcReady && btcReady, "FHE proofs still decrypting");

        // All 3 must pass for the claimed tier
        uint8 tier = TIER_NONE;
        if (ethOk && usdcOk && btcOk) {
            tier = targetTiers[msg.sender];
        }

        userTiers[msg.sender] = tier;
        tierTimestamps[msg.sender] = block.timestamp;

        emit CreditTierComputed(msg.sender, tier);

        // Relay cross-chain
        receipt = _relayCreditTier(_dstEid, msg.sender, tier);
    }

    // ─── Owner: Direct relay for testing/demo ────────────────────────
    /// @notice Owner can relay a tier directly (for demo/testing without FHE wait)
    function directRelay(
        uint32 _dstEid,
        address _user,
        uint8 _tier
    ) external payable onlyOwner returns (MessagingReceipt memory receipt) {
        require(_tier <= TIER_GOLD, "Invalid tier");
        userTiers[_user] = _tier;
        tierTimestamps[_user] = block.timestamp;
        emit CreditTierComputed(_user, _tier);
        receipt = _relayCreditTier(_dstEid, _user, _tier);
    }

    // ─── View: Get tier thresholds ───────────────────────────────────
    function getThresholds(uint8 _tier)
        external
        view
        returns (uint256 ethMin, uint256 usdcMin, uint256 btcMin)
    {
        if (_tier == TIER_GOLD) return (goldThreshold.ethMin, goldThreshold.usdcMin, goldThreshold.btcMin);
        if (_tier == TIER_SILVER) return (silverThreshold.ethMin, silverThreshold.usdcMin, silverThreshold.btcMin);
        if (_tier == TIER_BRONZE) return (bronzeThreshold.ethMin, bronzeThreshold.usdcMin, bronzeThreshold.btcMin);
        return (0, 0, 0);
    }

    // ─── View: Quote LZ fee ──────────────────────────────────────────
    function quoteCreditTier(uint32 _dstEid, address _user, uint8 _tier)
        external
        view
        returns (MessagingFee memory fee)
    {
        bytes memory payload = abi.encode(_tier, _user, block.timestamp);
        bytes memory options = OptionsBuilder.newOptions()
            .addExecutorLzReceiveOption(DST_GAS, 0);
        fee = _quote(_dstEid, payload, options, false);
    }

    // ─── Internal ────────────────────────────────────────────────────
    function _relayCreditTier(
        uint32 _dstEid,
        address _user,
        uint8 _tier
    ) internal returns (MessagingReceipt memory receipt) {
        bytes memory payload = abi.encode(_tier, _user, block.timestamp);
        bytes memory options = OptionsBuilder.newOptions()
            .addExecutorLzReceiveOption(DST_GAS, 0);

        receipt = _lzSend(
            _dstEid,
            payload,
            options,
            MessagingFee(msg.value, 0),
            payable(msg.sender)
        );

        emit CreditTierRelayed(_dstEid, _user, _tier);
    }

    /// @notice This contract only sends, never receives.
    function _lzReceive(
        Origin calldata,
        bytes32,
        bytes calldata,
        address,
        bytes calldata
    ) internal pure override {
        revert("ShadowCreditScore: send only");
    }
}
