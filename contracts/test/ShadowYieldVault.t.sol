// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {CoFheTest} from "@fhenixprotocol/cofhe-mock-contracts/CoFheTest.sol";
import {FHE, InEuint128, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";
import {ShadowYieldVault} from "../src/ShadowYieldVault.sol";

contract ShadowYieldVaultTest is Test, CoFheTest {
    EncryptedERC20 public sUSDC;
    ShadowYieldVault public yieldVault;

    address public owner;
    address public alice;
    address public bob;

    function setUp() public {
        owner = address(this);
        alice = makeAddr("alice");
        bob = makeAddr("bob");

        sUSDC = new EncryptedERC20("Shadow USDC", "sUSDC");

        yieldVault = new ShadowYieldVault();

        // Authorize yield vault as operator
        sUSDC.setOperator(address(yieldVault), true);

        // Configure vault: 5% APY (500 bps)
        yieldVault.configureVault(address(sUSDC), 500);
    }

    function _mintTokens(address to, uint128 amount) internal {
        InEuint128 memory enc = createInEuint128(amount, owner);
        sUSDC.mint(to, enc);
    }

    function test_configureVault() public view {
        assertEq(yieldVault.getYieldBps(address(sUSDC)), 500);
        assertEq(yieldVault.getSupportedTokenCount(), 1);
    }

    function test_configureVaultOnlyOwner() public {
        vm.prank(alice);
        vm.expectRevert("Not owner");
        yieldVault.configureVault(address(sUSDC), 1000);
    }

    function test_configureVaultMaxYield() public {
        vm.expectRevert("Yield too high");
        yieldVault.configureVault(address(sUSDC), 5001);
    }

    function test_deposit() public {
        _mintTokens(alice, 10_000e18);

        vm.startPrank(alice);
        InEuint128 memory encAmount = createInEuint128(5_000e18, alice);
        yieldVault.deposit(address(sUSDC), encAmount);
        vm.stopPrank();

        // Alice deposited 5000 sUSDC
        assertHashValue(yieldVault.getDeposited(address(sUSDC), alice), 5_000e18);
        assertTrue(yieldVault.hasPosition(address(sUSDC), alice));

        // Alice's sUSDC balance decreased
        assertHashValue(sUSDC.balanceOfEncrypted(alice), 5_000e18);
    }

    function test_depositInactiveVaultReverts() public {
        EncryptedERC20 sETH = new EncryptedERC20("Shadow ETH", "sETH");

        vm.prank(alice);
        InEuint128 memory encAmount = createInEuint128(100e18, alice);
        vm.expectRevert("Vault not active");
        yieldVault.deposit(address(sETH), encAmount);
    }

    function test_withdrawWithYield() public {
        _mintTokens(alice, 10_000e18);

        // Alice deposits
        vm.startPrank(alice);
        InEuint128 memory encAmount = createInEuint128(10_000e18, alice);
        yieldVault.deposit(address(sUSDC), encAmount);
        vm.stopPrank();

        // Fast forward 1 year
        vm.warp(block.timestamp + 365 days);

        // Alice withdraws
        vm.prank(alice);
        yieldVault.withdraw(address(sUSDC));

        // Alice should get 10000 + 5% yield = 10500 sUSDC
        assertHashValue(sUSDC.balanceOfEncrypted(alice), 10_500e18);

        // Position should be cleared
        assertFalse(yieldVault.hasPosition(address(sUSDC), alice));
    }

    function test_withdrawPartialYear() public {
        _mintTokens(alice, 10_000e18);

        vm.startPrank(alice);
        InEuint128 memory encAmount = createInEuint128(10_000e18, alice);
        yieldVault.deposit(address(sUSDC), encAmount);
        vm.stopPrank();

        // Fast forward 6 months (half year)
        vm.warp(block.timestamp + 182.5 days);

        vm.prank(alice);
        yieldVault.withdraw(address(sUSDC));

        // ~2.5% yield for half year = 10000 + 250 = 10250
        // Exact: 10000 * 500 * 15768000 / (31536000 * 10000) = 250e18
        assertHashValue(sUSDC.balanceOfEncrypted(alice), 10_250e18);
    }

    function test_claimYieldWithoutWithdraw() public {
        _mintTokens(alice, 10_000e18);

        vm.startPrank(alice);
        InEuint128 memory encAmount = createInEuint128(10_000e18, alice);
        yieldVault.deposit(address(sUSDC), encAmount);
        vm.stopPrank();

        // Fast forward 1 year
        vm.warp(block.timestamp + 365 days);

        // Claim yield only
        vm.prank(alice);
        yieldVault.claimYield(address(sUSDC));

        // Alice gets 500 sUSDC yield
        assertHashValue(sUSDC.balanceOfEncrypted(alice), 500e18);

        // Position still active with original principal
        assertTrue(yieldVault.hasPosition(address(sUSDC), alice));
        assertHashValue(yieldVault.getDeposited(address(sUSDC), alice), 10_000e18);
    }

    function test_withdrawNoPositionReverts() public {
        vm.prank(alice);
        vm.expectRevert("No position");
        yieldVault.withdraw(address(sUSDC));
    }

    function test_multipleDeposits() public {
        _mintTokens(alice, 20_000e18);

        // First deposit
        vm.startPrank(alice);
        InEuint128 memory enc1 = createInEuint128(10_000e18, alice);
        yieldVault.deposit(address(sUSDC), enc1);

        // Fast forward 1 year, then deposit more (should accrue yield first)
        vm.warp(block.timestamp + 365 days);

        InEuint128 memory enc2 = createInEuint128(5_000e18, alice);
        yieldVault.deposit(address(sUSDC), enc2);
        vm.stopPrank();

        // After second deposit:
        // - Yield accrued on first 10k: 500 sUSDC (minted + transferred to alice)
        // - New principal: 10000 + 5000 = 15000
        assertHashValue(yieldVault.getDeposited(address(sUSDC), alice), 15_000e18);

        // Alice balance: 20000 - 10000 - 5000 + 500 (yield) = 5500
        assertHashValue(sUSDC.balanceOfEncrypted(alice), 5_500e18);
    }

    function test_multipleUsers() public {
        _mintTokens(alice, 10_000e18);
        _mintTokens(bob, 5_000e18);

        vm.startPrank(alice);
        InEuint128 memory encAlice = createInEuint128(10_000e18, alice);
        yieldVault.deposit(address(sUSDC), encAlice);
        vm.stopPrank();

        vm.startPrank(bob);
        InEuint128 memory encBob = createInEuint128(5_000e18, bob);
        yieldVault.deposit(address(sUSDC), encBob);
        vm.stopPrank();

        // Fast forward 1 year
        vm.warp(block.timestamp + 365 days);

        // Both withdraw
        vm.prank(alice);
        yieldVault.withdraw(address(sUSDC));

        vm.prank(bob);
        yieldVault.withdraw(address(sUSDC));

        // Alice: 10000 + 500 = 10500
        assertHashValue(sUSDC.balanceOfEncrypted(alice), 10_500e18);
        // Bob: 5000 + 250 = 5250
        assertHashValue(sUSDC.balanceOfEncrypted(bob), 5_250e18);
    }

    function test_zeroTimeYield() public {
        _mintTokens(alice, 10_000e18);

        vm.startPrank(alice);
        InEuint128 memory encAmount = createInEuint128(10_000e18, alice);
        yieldVault.deposit(address(sUSDC), encAmount);

        // Withdraw immediately (same block)
        yieldVault.withdraw(address(sUSDC));
        vm.stopPrank();

        // No yield accrued, get back exactly 10000
        assertHashValue(sUSDC.balanceOfEncrypted(alice), 10_000e18);
    }
}
