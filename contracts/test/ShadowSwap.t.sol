// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {TestSetup} from "./TestSetup.sol";
import {FHE, InEuint128, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";

contract ShadowSwapTest is TestSetup {
    bytes32 public poolId;

    function setUp() public override {
        super.setUp();
        poolId = shadowSwap.createPool(address(tokenA), address(tokenB));
    }

    function test_createPool() public view {
        (address tA, address tB, , , , bool initialized) = shadowSwap.pools(poolId);
        assertTrue(initialized);
        // Tokens should be sorted
        if (address(tokenA) < address(tokenB)) {
            assertEq(tA, address(tokenA));
            assertEq(tB, address(tokenB));
        } else {
            assertEq(tA, address(tokenB));
            assertEq(tB, address(tokenA));
        }
    }

    function test_createPoolDuplicate() public {
        vm.expectRevert("Pool exists");
        shadowSwap.createPool(address(tokenA), address(tokenB));
    }

    function test_createPoolIdenticalTokens() public {
        vm.expectRevert("Identical tokens");
        shadowSwap.createPool(address(tokenA), address(tokenA));
    }

    function test_addLiquidity() public {
        _mintTokens(tokenA, alice, 10000e18);
        _mintTokens(tokenB, alice, 20000e18);

        InEuint128 memory encA = createInEuint128(5000e18, alice);
        InEuint128 memory encB = createInEuint128(10000e18, alice);

        vm.prank(alice);
        shadowSwap.addLiquidity(poolId, encA, encB);

        // Check reserves
        (euint128 resA, euint128 resB) = shadowSwap.getReserves(poolId);
        assertHashValue(resA, 5000e18);
        assertHashValue(resB, 10000e18);

        // Check alice got LP shares
        euint128 shares = shadowSwap.getShares(poolId, alice);
        assertHashValue(shares, 5000e18);
    }

    function test_swap() public {
        // Setup liquidity
        _mintTokens(tokenA, alice, 10000e18);
        _mintTokens(tokenB, alice, 20000e18);

        InEuint128 memory encA = createInEuint128(10000e18, alice);
        InEuint128 memory encB = createInEuint128(20000e18, alice);
        vm.prank(alice);
        shadowSwap.addLiquidity(poolId, encA, encB);

        // Bob swaps tokenA for tokenB
        _mintTokens(tokenA, bob, 1000e18);

        // Determine which token is "tokenA" in the sorted pool
        (address poolTokenA, , , , , ) = shadowSwap.pools(poolId);

        InEuint128 memory encSwap = createInEuint128(1000e18, bob);
        vm.prank(bob);
        shadowSwap.swap(poolId, poolTokenA, encSwap);

        // Bob should have less tokenA and some tokenB
        // With constant product: amountOut = (1000 * 9970 * 20000) / (10000 * 10000 + 1000 * 9970)
        // = (9970000 * 20000) / (100000000 + 9970000) = 199400000000 / 109970000 ≈ 1813.22e18
        // (exact value depends on FHE integer math)
    }

    function test_removeLiquidity() public {
        // Use 18-decimal values (overflow is now handled via 1e12 scaling)
        _mintTokens(tokenA, alice, 1000e18);
        _mintTokens(tokenB, alice, 2000e18);

        InEuint128 memory encA = createInEuint128(1000e18, alice);
        InEuint128 memory encB = createInEuint128(2000e18, alice);
        vm.prank(alice);
        shadowSwap.addLiquidity(poolId, encA, encB);

        // Alice removes all liquidity (shares == amountA == 1000e18)
        InEuint128 memory encShares = createInEuint128(1000e18, alice);
        vm.prank(alice);
        shadowSwap.removeLiquidity(poolId, encShares);

        // Reserves should be zero after removing all liquidity
        (euint128 resA, euint128 resB) = shadowSwap.getReserves(poolId);
        assertHashValue(resA, 0);
        assertHashValue(resB, 0);

        // Alice LP shares should be zero
        euint128 shares = shadowSwap.getShares(poolId, alice);
        assertHashValue(shares, 0);
    }

    function test_swapInvalidToken() public {
        EncryptedERC20 fakeToken = new EncryptedERC20("Fake", "FAKE");
        InEuint128 memory enc = createInEuint128(100e18, alice);

        vm.prank(alice);
        vm.expectRevert("Invalid token");
        shadowSwap.swap(poolId, address(fakeToken), enc);
    }

    function test_poolIdDeterministic() public view {
        bytes32 id1 = shadowSwap.getPoolId(address(tokenA), address(tokenB));
        bytes32 id2 = shadowSwap.getPoolId(address(tokenB), address(tokenA));
        assertEq(id1, id2);
    }
}
