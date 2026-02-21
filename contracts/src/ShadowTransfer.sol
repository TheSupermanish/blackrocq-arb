// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, InEuint128, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "./EncryptedERC20.sol";

contract ShadowTransfer {
    struct Transfer {
        address sender;
        address receiver;
        address token;
        euint128 amount;
        bool claimed;
        bool reverted;
    }

    mapping(uint256 => Transfer) public transfers;
    uint256 public transferCount;

    event TransferCreated(uint256 indexed transferId, address indexed sender, address indexed receiver, address token);
    event TransferClaimed(uint256 indexed transferId, address indexed receiver);
    event TransferReverted(uint256 indexed transferId, address indexed sender);

    function createTransfer(
        address receiver,
        address token,
        InEuint128 calldata encAmount
    ) external returns (uint256 transferId) {
        require(receiver != address(0), "Receiver is zero address");

        euint128 amount = FHE.asEuint128(encAmount);

        // Grant the token contract access to this handle so it can use it in _transfer
        FHE.allow(amount, token);

        // Transfer tokens from sender to this contract (escrow) via handleTransfer
        EncryptedERC20(token).handleTransfer(msg.sender, address(this), amount);

        transferId = transferCount++;
        transfers[transferId] = Transfer({
            sender: msg.sender,
            receiver: receiver,
            token: token,
            amount: amount,
            claimed: false,
            reverted: false
        });

        // Allow contract, sender, and receiver to access the encrypted amount
        FHE.allowThis(amount);
        FHE.allow(amount, msg.sender);
        FHE.allow(amount, receiver);

        emit TransferCreated(transferId, msg.sender, receiver, token);
    }

    function claimTransfer(uint256 transferId) external {
        Transfer storage t = transfers[transferId];
        require(t.receiver == msg.sender, "Not the receiver");
        require(!t.claimed, "Already claimed");
        require(!t.reverted, "Transfer reverted");

        t.claimed = true;

        // Grant the token contract access to the amount handle for the transfer
        FHE.allow(t.amount, t.token);

        // Transfer tokens from this contract to receiver via handleTransfer
        EncryptedERC20(t.token).handleTransfer(address(this), msg.sender, t.amount);

        emit TransferClaimed(transferId, msg.sender);
    }

    function revertTransfer(uint256 transferId) external {
        Transfer storage t = transfers[transferId];
        require(t.sender == msg.sender, "Not the sender");
        require(!t.claimed, "Already claimed");
        require(!t.reverted, "Already reverted");

        t.reverted = true;

        // Grant the token contract access to the amount handle
        FHE.allow(t.amount, t.token);

        // Transfer tokens from escrow back to sender
        EncryptedERC20(t.token).handleTransfer(address(this), msg.sender, t.amount);

        emit TransferReverted(transferId, msg.sender);
    }

    function getTransferAmount(uint256 transferId) external view returns (euint128) {
        return transfers[transferId].amount;
    }

    function getTransfer(uint256 transferId) external view returns (
        address sender,
        address receiver,
        address token,
        bool claimed,
        bool reverted
    ) {
        Transfer storage t = transfers[transferId];
        return (t.sender, t.receiver, t.token, t.claimed, t.reverted);
    }
}
