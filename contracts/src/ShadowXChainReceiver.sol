// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {OApp, Origin, MessagingFee} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title ShadowXChainReceiver — Cross-Chain FHE Proof Verifier
/// @notice Deployed on destination chains (Base Sepolia, Optimism Sepolia, etc.).
///         Receives and stores compliance proofs and transfer notifications relayed
///         from Arbitrum Sepolia via LayerZero V2.
///
/// Any contract on the destination chain can query:
///   - isProofVerified(user, token, threshold) → did this user prove balance >= threshold?
///   - getTransferNotification(transferId) → was this transfer created on Arbitrum?
contract ShadowXChainReceiver is OApp {
    // Message types (must match ShadowXChain sender)
    uint8 public constant MSG_PROOF = 1;
    uint8 public constant MSG_TRANSFER_NOTIFY = 2;

    // Compliance proof storage
    struct ComplianceProof {
        address user;
        address token;
        uint256 threshold;
        bool result;
        uint256 timestamp;
        uint32 sourceChainEid;
    }

    // Transfer notification storage
    struct TransferNotification {
        address sender;
        address receiver;
        address token;
        uint256 transferId;
        uint256 timestamp;
        uint32 sourceChainEid;
    }

    // Storage
    ComplianceProof[] public proofs;
    TransferNotification[] public transfers;

    // Lookup: keccak256(user, token, threshold) => latest proof index + 1 (0 = no proof)
    mapping(bytes32 => uint256) public proofIndex;

    // Lookup: transferId => notification index + 1 (0 = no notification)
    mapping(uint256 => uint256) public transferIndex;

    // Events
    event ProofReceived(
        address indexed user,
        address indexed token,
        uint256 threshold,
        bool result,
        uint32 sourceChainEid
    );
    event TransferNotificationReceived(
        address indexed sender,
        address indexed receiver,
        address token,
        uint256 transferId,
        uint32 sourceChainEid
    );

    constructor(address _endpoint, address _owner)
        OApp(_endpoint, _owner)
        Ownable(_owner)
    {}

    /// @notice LayerZero receive handler — decodes and stores incoming messages.
    function _lzReceive(
        Origin calldata _origin,
        bytes32,
        bytes calldata _message,
        address,
        bytes calldata
    ) internal override {
        uint8 msgType = abi.decode(_message, (uint8));

        if (msgType == MSG_PROOF) {
            _handleProof(_origin.srcEid, _message);
        } else if (msgType == MSG_TRANSFER_NOTIFY) {
            _handleTransferNotify(_origin.srcEid, _message);
        }
    }

    function _handleProof(uint32 _srcEid, bytes calldata _message) internal {
        (, address user, address token, uint256 threshold, bool result) =
            abi.decode(_message, (uint8, address, address, uint256, bool));

        ComplianceProof memory proof = ComplianceProof({
            user: user,
            token: token,
            threshold: threshold,
            result: result,
            timestamp: block.timestamp,
            sourceChainEid: _srcEid
        });

        proofs.push(proof);
        bytes32 key = keccak256(abi.encodePacked(user, token, threshold));
        proofIndex[key] = proofs.length; // 1-indexed

        emit ProofReceived(user, token, threshold, result, _srcEid);
    }

    function _handleTransferNotify(uint32 _srcEid, bytes calldata _message) internal {
        (, address sender, address receiver, address token, uint256 transferId) =
            abi.decode(_message, (uint8, address, address, address, uint256));

        TransferNotification memory notif = TransferNotification({
            sender: sender,
            receiver: receiver,
            token: token,
            transferId: transferId,
            timestamp: block.timestamp,
            sourceChainEid: _srcEid
        });

        transfers.push(notif);
        transferIndex[transferId] = transfers.length; // 1-indexed

        emit TransferNotificationReceived(sender, receiver, token, transferId, _srcEid);
    }

    // ─── Query Functions (for other contracts on this chain) ─────────

    /// @notice Check if a user has a verified compliance proof.
    /// @return verified Whether a proof exists and passed
    /// @return timestamp When the proof was received
    function isProofVerified(
        address _user,
        address _token,
        uint256 _threshold
    ) external view returns (bool verified, uint256 timestamp) {
        bytes32 key = keccak256(abi.encodePacked(_user, _token, _threshold));
        uint256 idx = proofIndex[key];
        if (idx == 0) return (false, 0);

        ComplianceProof storage proof = proofs[idx - 1];
        return (proof.result, proof.timestamp);
    }

    /// @notice Get the total number of proofs received.
    function getProofCount() external view returns (uint256) {
        return proofs.length;
    }

    /// @notice Get the total number of transfer notifications.
    function getTransferCount() external view returns (uint256) {
        return transfers.length;
    }

    /// @notice Check if a transfer notification exists.
    function hasTransferNotification(uint256 _transferId) external view returns (bool) {
        return transferIndex[_transferId] != 0;
    }

    /// @notice Get transfer notification details.
    function getTransferNotification(uint256 _transferId)
        external view
        returns (address sender, address receiver, address token, uint256 timestamp)
    {
        uint256 idx = transferIndex[_transferId];
        require(idx != 0, "Transfer not found");

        TransferNotification storage notif = transfers[idx - 1];
        return (notif.sender, notif.receiver, notif.token, notif.timestamp);
    }
}
