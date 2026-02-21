// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {TestSetup} from "./TestSetup.sol";
import {FHE, InEuint128, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";

contract EncryptedERC20Test is TestSetup {
    function test_mint() public {
        _mintTokens(tokenA, alice, 1000e18);
        euint128 balance = tokenA.balanceOfEncrypted(alice);
        assertHashValue(balance, 1000e18);
    }

    function test_mintUpdatesTotalSupply() public {
        _mintTokens(tokenA, alice, 500e18);
        _mintTokens(tokenA, bob, 300e18);
        euint128 supply = tokenA.totalSupplyEncrypted();
        assertHashValue(supply, 800e18);
    }

    function test_mintOnlyOwner() public {
        InEuint128 memory enc = createInEuint128(100e18, alice);
        vm.prank(alice);
        vm.expectRevert();
        tokenA.mint(alice, enc);
    }

    function test_transferEncrypted() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory enc = createInEuint128(250e18, alice);
        vm.prank(alice);
        tokenA.transferEncrypted(bob, enc);

        assertHashValue(tokenA.balanceOfEncrypted(alice), 750e18);
        assertHashValue(tokenA.balanceOfEncrypted(bob), 250e18);
    }

    function test_transferExceedingBalanceSilentFails() public {
        _mintTokens(tokenA, alice, 100e18);

        InEuint128 memory enc = createInEuint128(200e18, alice);
        vm.prank(alice);
        tokenA.transferEncrypted(bob, enc);

        // Balance unchanged (silent fail)
        assertHashValue(tokenA.balanceOfEncrypted(alice), 100e18);
        assertHashValue(tokenA.balanceOfEncrypted(bob), 0);
    }

    function test_approveAndTransferFrom() public {
        _mintTokens(tokenA, alice, 1000e18);

        // Alice approves bob
        InEuint128 memory encApproval = createInEuint128(500e18, alice);
        vm.prank(alice);
        tokenA.approveEncrypted(bob, encApproval);

        assertHashValue(tokenA.allowanceEncrypted(alice, bob), 500e18);

        // Bob transfers from alice to charlie
        InEuint128 memory encTransfer = createInEuint128(300e18, bob);
        vm.prank(bob);
        tokenA.transferFromEncrypted(alice, charlie, encTransfer);

        assertHashValue(tokenA.balanceOfEncrypted(alice), 700e18);
        assertHashValue(tokenA.balanceOfEncrypted(charlie), 300e18);
        assertHashValue(tokenA.allowanceEncrypted(alice, bob), 200e18);
    }

    function test_transferFromExceedingAllowanceSilentFails() public {
        _mintTokens(tokenA, alice, 1000e18);

        InEuint128 memory encApproval = createInEuint128(100e18, alice);
        vm.prank(alice);
        tokenA.approveEncrypted(bob, encApproval);

        // Bob tries to transfer more than allowance
        InEuint128 memory encTransfer = createInEuint128(200e18, bob);
        vm.prank(bob);
        tokenA.transferFromEncrypted(alice, charlie, encTransfer);

        // Silent fail - balances unchanged
        assertHashValue(tokenA.balanceOfEncrypted(alice), 1000e18);
        assertHashValue(tokenA.balanceOfEncrypted(charlie), 0);
    }

    function test_handleTransferOnlyOperator() public {
        // Non-operator (alice) should not be able to call handleTransfer
        euint128 zeroAmount = FHE.asEuint128(0);

        vm.prank(alice);
        vm.expectRevert("Not authorized operator");
        tokenA.handleTransfer(alice, bob, zeroAmount);
    }

    function test_setOperator() public {
        address newOp = makeAddr("newOp");
        tokenA.setOperator(newOp, true);
        assertTrue(tokenA.authorizedOperators(newOp));

        tokenA.setOperator(newOp, false);
        assertFalse(tokenA.authorizedOperators(newOp));
    }

    function test_metadata() public view {
        assertEq(tokenA.name(), "Shadow ETH");
        assertEq(tokenA.symbol(), "sETH");
        assertEq(tokenA.decimals(), 18);
    }

    function test_fuzz_mintAndTransfer(uint128 mintAmount, uint128 transferAmount) public {
        vm.assume(mintAmount > 0);
        vm.assume(transferAmount <= mintAmount);

        _mintTokens(tokenA, alice, mintAmount);

        InEuint128 memory enc = createInEuint128(transferAmount, alice);
        vm.prank(alice);
        tokenA.transferEncrypted(bob, enc);

        assertHashValue(tokenA.balanceOfEncrypted(alice), mintAmount - transferAmount);
        assertHashValue(tokenA.balanceOfEncrypted(bob), transferAmount);
    }
}
