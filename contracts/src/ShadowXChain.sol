// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {OApp, Origin, MessagingFee, MessagingReceipt} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import {OptionsBuilder} from "@layerzerolabs/oapp-evm/contracts/oapp/libs/OptionsBuilder.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {EncryptedERC20} from "./EncryptedERC20.sol";

/// @title ShadowXChain — Cross-Chain FHE Proof Relay
/// @notice Deployed on Arbitrum Sepolia (FHE chain). Relays compliance proofs
///         and transfer notifications to destination chains via LayerZero V2.
///
/// Architecture:
///   Arbitrum (FHE)                     Base/Optimism (destination)
///   ┌─────────────────┐               ┌──────────────────┐
///   │ ShadowXChain    │  LayerZero    │ ShadowXChainRecv │
///   │ (OApp Sender)   │──────────────▶│ (OApp Receiver)  │
///   │                 │   message     │                  │
///   │ sendProof()     │               │ Stores verified  │
///   │ sendTransfer()  │               │ proofs + events  │
///   └─────────────────┘               └──────────────────┘
contract ShadowXChain is OApp {
    using OptionsBuilder for bytes;

    // Message types
    uint8 public constant MSG_PROOF = 1;
    uint8 public constant MSG_TRANSFER_NOTIFY = 2;

    // Default gas for destination execution
    uint128 public constant DST_GAS = 500_000;

    // Events
    event ProofRelayed(
        uint32 indexed dstEid,
        address indexed user,
        address indexed token,
        uint256 threshold,
        bool result
    );
    event TransferNotified(
        uint32 indexed dstEid,
        address indexed sender,
        address indexed receiver,
        address token,
        uint256 transferId
    );

    constructor(address _endpoint, address _owner)
        OApp(_endpoint, _owner)
        Ownable(_owner)
    {}

    /// @notice Relay a compliance proof result to a destination chain.
    /// @dev Reads the proof trustlessly from EncryptedERC20.getVerifiedProof().
    ///      The user must have called proveBalanceAbove() on the token first and
    ///      waited for CoFHE decryption to complete.
    /// @param _dstEid Destination LayerZero Endpoint ID (e.g. 40245 for Base Sepolia)
    /// @param _token The encrypted token address the proof was about
    /// @param _threshold The threshold that was proved against
    function sendProof(
        uint32 _dstEid,
        address _token,
        uint256 _threshold
    ) external payable returns (MessagingReceipt memory receipt) {
        // Read proof trustlessly from the token contract — user cannot lie
        (bool _result, bool ready) = EncryptedERC20(_token).getVerifiedProof(msg.sender, _threshold);
        require(ready, "Proof not yet decrypted");

        bytes memory payload = abi.encode(
            MSG_PROOF,
            msg.sender,
            _token,
            _threshold,
            _result
        );

        bytes memory options = OptionsBuilder.newOptions()
            .addExecutorLzReceiveOption(DST_GAS, 0);

        receipt = _lzSend(
            _dstEid,
            payload,
            options,
            MessagingFee(msg.value, 0),
            payable(msg.sender)
        );

        emit ProofRelayed(_dstEid, msg.sender, _token, _threshold, _result);
    }

    /// @notice Notify a destination chain about a private transfer.
    /// @dev The actual encrypted amount stays on Arbitrum. Only metadata is sent.
    /// @param _dstEid Destination LayerZero Endpoint ID
    /// @param _sender The transfer sender
    /// @param _receiver The transfer receiver
    /// @param _token The encrypted token
    /// @param _transferId The ShadowTransfer ID on Arbitrum
    function sendTransferNotify(
        uint32 _dstEid,
        address _sender,
        address _receiver,
        address _token,
        uint256 _transferId
    ) external payable returns (MessagingReceipt memory receipt) {
        bytes memory payload = abi.encode(
            MSG_TRANSFER_NOTIFY,
            _sender,
            _receiver,
            _token,
            _transferId
        );

        bytes memory options = OptionsBuilder.newOptions()
            .addExecutorLzReceiveOption(DST_GAS, 0);

        receipt = _lzSend(
            _dstEid,
            payload,
            options,
            MessagingFee(msg.value, 0),
            payable(msg.sender)
        );

        emit TransferNotified(_dstEid, _sender, _receiver, _token, _transferId);
    }

    /// @notice Quote the fee for sending a proof cross-chain.
    function quoteProof(
        uint32 _dstEid,
        address _token,
        uint256 _threshold
    ) external view returns (MessagingFee memory fee) {
        // Use placeholder values for fee estimation (payload size is the same)
        bytes memory payload = abi.encode(MSG_PROOF, msg.sender, _token, _threshold, true);
        bytes memory options = OptionsBuilder.newOptions()
            .addExecutorLzReceiveOption(DST_GAS, 0);
        fee = _quote(_dstEid, payload, options, false);
    }

    /// @notice Quote the fee for sending a transfer notification.
    function quoteTransferNotify(
        uint32 _dstEid,
        address _sender,
        address _receiver,
        address _token,
        uint256 _transferId
    ) external view returns (MessagingFee memory fee) {
        bytes memory payload = abi.encode(MSG_TRANSFER_NOTIFY, _sender, _receiver, _token, _transferId);
        bytes memory options = OptionsBuilder.newOptions()
            .addExecutorLzReceiveOption(DST_GAS, 0);
        fee = _quote(_dstEid, payload, options, false);
    }

    /// @notice This contract only sends, never receives.
    function _lzReceive(
        Origin calldata,
        bytes32,
        bytes calldata,
        address,
        bytes calldata
    ) internal override {
        revert("ShadowXChain: receive not supported");
    }
}
