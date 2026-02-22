// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {TestSetup} from "./TestSetup.sol";
import {FHE, InEuint128, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {SealedOrderBook} from "../src/SealedOrderBook.sol";

contract SealedOrderBookTest is TestSetup {
    SealedOrderBook public orderBook;

    function setUp() public override {
        super.setUp();
        orderBook = new SealedOrderBook();

        // Authorize order book as operator on both tokens
        tokenA.setOperator(address(orderBook), true);
        tokenB.setOperator(address(orderBook), true);
    }

    function test_placeOrder() public {
        _mintTokens(tokenA, alice, 1000);

        InEuint128 memory encPrice = createInEuint128(5, alice);
        InEuint128 memory encAmount = createInEuint128(100, alice);

        vm.prank(alice);
        uint256 orderId = orderBook.placeOrder(
            address(tokenA),
            address(tokenB),
            encPrice,
            encAmount,
            SealedOrderBook.Side.Sell
        );

        assertEq(orderId, 0);
        assertEq(orderBook.nextOrderId(), 1);

        (address maker, address tokenSell, address tokenBuy, bool active, SealedOrderBook.Side side) = orderBook.getOrder(0);
        assertEq(maker, alice);
        assertEq(tokenSell, address(tokenA));
        assertEq(tokenBuy, address(tokenB));
        assertTrue(active);
        assertEq(uint8(side), uint8(SealedOrderBook.Side.Sell));
    }

    function test_placeOrderIncrementsId() public {
        _mintTokens(tokenA, alice, 1000);

        InEuint128 memory encPrice1 = createInEuint128(5, alice);
        InEuint128 memory encAmount1 = createInEuint128(50, alice);
        vm.prank(alice);
        uint256 id1 = orderBook.placeOrder(address(tokenA), address(tokenB), encPrice1, encAmount1, SealedOrderBook.Side.Sell);

        InEuint128 memory encPrice2 = createInEuint128(6, alice);
        InEuint128 memory encAmount2 = createInEuint128(50, alice);
        vm.prank(alice);
        uint256 id2 = orderBook.placeOrder(address(tokenA), address(tokenB), encPrice2, encAmount2, SealedOrderBook.Side.Sell);

        assertEq(id1, 0);
        assertEq(id2, 1);
        assertEq(orderBook.nextOrderId(), 2);
    }

    function test_placeOrderSameToken() public {
        InEuint128 memory encPrice = createInEuint128(5, alice);
        InEuint128 memory encAmount = createInEuint128(100, alice);

        vm.prank(alice);
        vm.expectRevert("Same token");
        orderBook.placeOrder(address(tokenA), address(tokenA), encPrice, encAmount, SealedOrderBook.Side.Sell);
    }

    function test_fillOrderMatchingPrice() public {
        // Alice places sell order: 100 tokenA at price 5 (expects 500 tokenB)
        _mintTokens(tokenA, alice, 1000);
        _mintTokens(tokenB, bob, 5000);

        InEuint128 memory encPrice = createInEuint128(5, alice);
        InEuint128 memory encAmount = createInEuint128(100, alice);

        vm.prank(alice);
        uint256 orderId = orderBook.placeOrder(
            address(tokenA), address(tokenB), encPrice, encAmount, SealedOrderBook.Side.Sell
        );

        // Bob fills at price 5 (exact match), fill 100 units
        InEuint128 memory takerPrice = createInEuint128(5, bob);
        InEuint128 memory fillAmount = createInEuint128(100, bob);

        vm.prank(bob);
        orderBook.fillOrder(orderId, takerPrice, fillAmount);

        // Bob should have received 100 tokenA
        euint128 bobBalA = tokenA.balanceOfEncrypted(bob);
        assertHashValue(bobBalA, 100);

        // Alice should have received 500 tokenB (100 * 5)
        euint128 aliceBalB = tokenB.balanceOfEncrypted(alice);
        assertHashValue(aliceBalB, 500);
    }

    function test_fillOrderPriceMismatch() public {
        // Alice places sell order: 100 tokenA at price 10
        _mintTokens(tokenA, alice, 1000);
        _mintTokens(tokenB, bob, 5000);

        InEuint128 memory encPrice = createInEuint128(10, alice);
        InEuint128 memory encAmount = createInEuint128(100, alice);

        vm.prank(alice);
        uint256 orderId = orderBook.placeOrder(
            address(tokenA), address(tokenB), encPrice, encAmount, SealedOrderBook.Side.Sell
        );

        // Bob tries to fill at price 5 (too low) → silent fail
        InEuint128 memory takerPrice = createInEuint128(5, bob);
        InEuint128 memory fillAmount = createInEuint128(100, bob);

        vm.prank(bob);
        orderBook.fillOrder(orderId, takerPrice, fillAmount);

        // Bob should have received 0 tokenA (price didn't match)
        euint128 bobBalA = tokenA.balanceOfEncrypted(bob);
        assertHashValue(bobBalA, 0);

        // Alice should have received 0 tokenB
        euint128 aliceBalB = tokenB.balanceOfEncrypted(alice);
        assertHashValue(aliceBalB, 0);
    }

    function test_fillOrderPartial() public {
        // Alice places sell order: 100 tokenA at price 5
        _mintTokens(tokenA, alice, 1000);
        _mintTokens(tokenB, bob, 5000);

        InEuint128 memory encPrice = createInEuint128(5, alice);
        InEuint128 memory encAmount = createInEuint128(100, alice);

        vm.prank(alice);
        uint256 orderId = orderBook.placeOrder(
            address(tokenA), address(tokenB), encPrice, encAmount, SealedOrderBook.Side.Sell
        );

        // Bob fills only 40 units
        InEuint128 memory takerPrice = createInEuint128(5, bob);
        InEuint128 memory fillAmount = createInEuint128(40, bob);

        vm.prank(bob);
        orderBook.fillOrder(orderId, takerPrice, fillAmount);

        // Bob should have 40 tokenA
        euint128 bobBalA = tokenA.balanceOfEncrypted(bob);
        assertHashValue(bobBalA, 40);

        // Order should have 60 remaining
        (euint128 price, euint128 remaining) = orderBook.getOrderEncrypted(orderId);
        assertHashValue(remaining, 60);

        // Order still active
        (, , , bool active, ) = orderBook.getOrder(orderId);
        assertTrue(active);
    }

    function test_cancelOrder() public {
        _mintTokens(tokenA, alice, 1000);

        InEuint128 memory encPrice = createInEuint128(5, alice);
        InEuint128 memory encAmount = createInEuint128(100, alice);

        vm.prank(alice);
        uint256 orderId = orderBook.placeOrder(
            address(tokenA), address(tokenB), encPrice, encAmount, SealedOrderBook.Side.Sell
        );

        // Alice's tokenA balance should be 900 after escrowing 100
        euint128 aliceBalBefore = tokenA.balanceOfEncrypted(alice);
        assertHashValue(aliceBalBefore, 900);

        // Cancel
        vm.prank(alice);
        orderBook.cancelOrder(orderId);

        // Order should be inactive
        (, , , bool active, ) = orderBook.getOrder(orderId);
        assertFalse(active);

        // Alice's tokenA should be restored to 1000
        euint128 aliceBalAfter = tokenA.balanceOfEncrypted(alice);
        assertHashValue(aliceBalAfter, 1000);
    }

    function test_cancelOrderNotMaker() public {
        _mintTokens(tokenA, alice, 1000);

        InEuint128 memory encPrice = createInEuint128(5, alice);
        InEuint128 memory encAmount = createInEuint128(100, alice);

        vm.prank(alice);
        uint256 orderId = orderBook.placeOrder(
            address(tokenA), address(tokenB), encPrice, encAmount, SealedOrderBook.Side.Sell
        );

        // Bob tries to cancel Alice's order
        vm.prank(bob);
        vm.expectRevert("Not order maker");
        orderBook.cancelOrder(orderId);
    }

    function test_fillCancelledOrder() public {
        _mintTokens(tokenA, alice, 1000);
        _mintTokens(tokenB, bob, 5000);

        InEuint128 memory encPrice = createInEuint128(5, alice);
        InEuint128 memory encAmount = createInEuint128(100, alice);

        vm.prank(alice);
        uint256 orderId = orderBook.placeOrder(
            address(tokenA), address(tokenB), encPrice, encAmount, SealedOrderBook.Side.Sell
        );

        vm.prank(alice);
        orderBook.cancelOrder(orderId);

        // Bob tries to fill cancelled order
        InEuint128 memory takerPrice = createInEuint128(5, bob);
        InEuint128 memory fillAmount = createInEuint128(100, bob);

        vm.prank(bob);
        vm.expectRevert("Order not active");
        orderBook.fillOrder(orderId, takerPrice, fillAmount);
    }

    function test_cannotFillOwnOrder() public {
        _mintTokens(tokenA, alice, 1000);

        InEuint128 memory encPrice = createInEuint128(5, alice);
        InEuint128 memory encAmount = createInEuint128(100, alice);

        vm.prank(alice);
        uint256 orderId = orderBook.placeOrder(
            address(tokenA), address(tokenB), encPrice, encAmount, SealedOrderBook.Side.Sell
        );

        InEuint128 memory takerPrice = createInEuint128(5, alice);
        InEuint128 memory fillAmount = createInEuint128(100, alice);

        vm.prank(alice);
        vm.expectRevert("Cannot fill own order");
        orderBook.fillOrder(orderId, takerPrice, fillAmount);
    }

    function test_userOrderTracking() public {
        _mintTokens(tokenA, alice, 1000);

        InEuint128 memory encPrice1 = createInEuint128(5, alice);
        InEuint128 memory encAmount1 = createInEuint128(50, alice);
        vm.prank(alice);
        orderBook.placeOrder(address(tokenA), address(tokenB), encPrice1, encAmount1, SealedOrderBook.Side.Sell);

        InEuint128 memory encPrice2 = createInEuint128(6, alice);
        InEuint128 memory encAmount2 = createInEuint128(50, alice);
        vm.prank(alice);
        orderBook.placeOrder(address(tokenA), address(tokenB), encPrice2, encAmount2, SealedOrderBook.Side.Sell);

        assertEq(orderBook.getUserOrderCount(alice), 2);
        assertEq(orderBook.getUserOrderId(alice, 0), 0);
        assertEq(orderBook.getUserOrderId(alice, 1), 1);
    }

    function test_buyOrderFill() public {
        // Alice places buy order: escrows 100 tokenB at price 2
        // Meaning: for each tokenB she gives, she wants 2 tokenA back
        // Total: she gives 100 tokenB, expects 200 tokenA
        _mintTokens(tokenB, alice, 500);
        _mintTokens(tokenA, bob, 1000);

        InEuint128 memory encPrice = createInEuint128(2, alice);
        InEuint128 memory encAmount = createInEuint128(100, alice); // 100 tokenB escrowed

        vm.prank(alice);
        uint256 orderId = orderBook.placeOrder(
            address(tokenB),   // tokenSell (she's escrowing tokenB)
            address(tokenA),   // tokenBuy (she wants tokenA)
            encPrice,
            encAmount,
            SealedOrderBook.Side.Buy
        );

        // Bob fills 100 units at price 2 (matches because maker price >= taker price)
        InEuint128 memory takerPrice = createInEuint128(2, bob);
        InEuint128 memory fillAmount = createInEuint128(100, bob);

        vm.prank(bob);
        orderBook.fillOrder(orderId, takerPrice, fillAmount);

        // Bob should have received 100 tokenB from escrow
        euint128 bobBalB = tokenB.balanceOfEncrypted(bob);
        assertHashValue(bobBalB, 100);

        // Alice should have received 200 tokenA (100 * 2)
        euint128 aliceBalA = tokenA.balanceOfEncrypted(alice);
        assertHashValue(aliceBalA, 200);
    }
}
