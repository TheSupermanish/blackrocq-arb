// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {TestSetup} from "./TestSetup.sol";
import {FHE, InEuint128, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";

contract ShadowTransferTest is TestSetup {
    function test_createTransfer() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc = createInEuint128(500e18, alice);
        vm.prank(alice);
        uint256 transferId = shadowTransfer.createTransfer(bob, address(tokenA), enc);

        assertEq(transferId, 0);

        (address sender, address receiver, address token, bool claimed, bool reverted) = shadowTransfer.getTransfer(0);
        assertEq(sender, alice);
        assertEq(receiver, bob);
        assertEq(token, address(tokenA));
        assertFalse(claimed);
        assertFalse(reverted);

        // Alice's balance should be reduced
        assertHashValue(tokenA.balanceOfEncrypted(alice), 500e18);
        // Contract holds the tokens
        assertHashValue(tokenA.balanceOfEncrypted(address(shadowTransfer)), 500e18);
    }

    function test_claimTransfer() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc = createInEuint128(500e18, alice);
        vm.prank(alice);
        shadowTransfer.createTransfer(bob, address(tokenA), enc);

        // Bob claims
        vm.prank(bob);
        shadowTransfer.claimTransfer(0);

        (, , , bool claimed,) = shadowTransfer.getTransfer(0);
        assertTrue(claimed);

        // Bob should now have the tokens
        assertHashValue(tokenA.balanceOfEncrypted(bob), 500e18);
        assertHashValue(tokenA.balanceOfEncrypted(address(shadowTransfer)), 0);
    }

    function test_claimTransferOnlyReceiver() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc = createInEuint128(500e18, alice);
        vm.prank(alice);
        shadowTransfer.createTransfer(bob, address(tokenA), enc);

        // Charlie tries to claim
        vm.prank(charlie);
        vm.expectRevert("Not the receiver");
        shadowTransfer.claimTransfer(0);
    }

    function test_doubleClaimReverts() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc = createInEuint128(500e18, alice);
        vm.prank(alice);
        shadowTransfer.createTransfer(bob, address(tokenA), enc);

        vm.prank(bob);
        shadowTransfer.claimTransfer(0);

        vm.prank(bob);
        vm.expectRevert("Already claimed");
        shadowTransfer.claimTransfer(0);
    }

    function test_getTransferAmount() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc = createInEuint128(250e18, alice);
        vm.prank(alice);
        shadowTransfer.createTransfer(bob, address(tokenA), enc);

        euint128 amount = shadowTransfer.getTransferAmount(0);
        assertHashValue(amount, 250e18);
    }

    function test_multipleTransfers() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc1 = createInEuint128(100e18, alice);
        vm.prank(alice);
        shadowTransfer.createTransfer(bob, address(tokenA), enc1);

        InEuint128 memory enc2 = createInEuint128(200e18, alice);
        vm.prank(alice);
        shadowTransfer.createTransfer(charlie, address(tokenA), enc2);

        assertEq(shadowTransfer.transferCount(), 2);
        assertHashValue(tokenA.balanceOfEncrypted(alice), 700e18);
    }

    function test_createTransferZeroReceiver() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc = createInEuint128(100e18, alice);
        vm.prank(alice);
        vm.expectRevert("Receiver is zero address");
        shadowTransfer.createTransfer(address(0), address(tokenA), enc);
    }

    function test_revertTransfer() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc = createInEuint128(500e18, alice);
        vm.prank(alice);
        shadowTransfer.createTransfer(bob, address(tokenA), enc);

        // Alice's balance should be reduced, contract holds tokens
        assertHashValue(tokenA.balanceOfEncrypted(alice), 500e18);
        assertHashValue(tokenA.balanceOfEncrypted(address(shadowTransfer)), 500e18);

        // Alice reverts the transfer
        vm.prank(alice);
        shadowTransfer.revertTransfer(0);

        (, , , bool claimed, bool reverted) = shadowTransfer.getTransfer(0);
        assertFalse(claimed);
        assertTrue(reverted);

        // Tokens return to Alice
        assertHashValue(tokenA.balanceOfEncrypted(alice), 1000e18);
        assertHashValue(tokenA.balanceOfEncrypted(address(shadowTransfer)), 0);
    }

    function test_revertOnlySender() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc = createInEuint128(500e18, alice);
        vm.prank(alice);
        shadowTransfer.createTransfer(bob, address(tokenA), enc);

        // Bob (receiver) cannot revert
        vm.prank(bob);
        vm.expectRevert("Not the sender");
        shadowTransfer.revertTransfer(0);

        // Charlie (random) cannot revert
        vm.prank(charlie);
        vm.expectRevert("Not the sender");
        shadowTransfer.revertTransfer(0);
    }

    function test_revertAlreadyClaimed() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc = createInEuint128(500e18, alice);
        vm.prank(alice);
        shadowTransfer.createTransfer(bob, address(tokenA), enc);

        // Bob claims first
        vm.prank(bob);
        shadowTransfer.claimTransfer(0);

        // Alice tries to revert — should fail
        vm.prank(alice);
        vm.expectRevert("Already claimed");
        shadowTransfer.revertTransfer(0);
    }

    function test_claimAlreadyReverted() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc = createInEuint128(500e18, alice);
        vm.prank(alice);
        shadowTransfer.createTransfer(bob, address(tokenA), enc);

        // Alice reverts
        vm.prank(alice);
        shadowTransfer.revertTransfer(0);

        // Bob tries to claim — should fail
        vm.prank(bob);
        vm.expectRevert("Transfer reverted");
        shadowTransfer.claimTransfer(0);
    }
}
