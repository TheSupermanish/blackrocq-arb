// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, InEuint128, euint128, ebool} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "./EncryptedERC20.sol";

/// @title SealedOrderBook — FHE-encrypted limit order trading
/// @notice Both price and amount are encrypted. Orders are matched when taker's
///         price meets maker's price, all computed under FHE so no one can
///         front-run or see the order book in plaintext.
contract SealedOrderBook {
    enum Side { Buy, Sell }

    struct Order {
        address maker;
        address tokenSell;
        address tokenBuy;
        euint128 price;      // encrypted price per unit (in tokenBuy decimals)
        euint128 amount;     // encrypted remaining amount of tokenSell
        bool active;
        Side side;
    }

    uint256 public nextOrderId;
    mapping(uint256 => Order) public orders;

    // Track user orders for enumeration
    mapping(address => uint256[]) public userOrderIds;

    event OrderPlaced(uint256 indexed orderId, address indexed maker, address tokenSell, address tokenBuy, uint8 side);
    event OrderFilled(uint256 indexed orderId, address indexed taker);
    event OrderCancelled(uint256 indexed orderId);

    /// @notice Place an encrypted limit order.
    /// @param tokenSell Token the maker is selling
    /// @param tokenBuy Token the maker wants to receive
    /// @param encPrice Encrypted price per unit
    /// @param encAmount Encrypted amount of tokenSell to sell
    /// @param side 0 = Buy, 1 = Sell
    function placeOrder(
        address tokenSell,
        address tokenBuy,
        InEuint128 calldata encPrice,
        InEuint128 calldata encAmount,
        Side side
    ) external returns (uint256 orderId) {
        require(tokenSell != tokenBuy, "Same token");

        euint128 price = FHE.asEuint128(encPrice);
        euint128 amount = FHE.asEuint128(encAmount);

        // Escrow: transfer tokenSell from maker to this contract
        FHE.allow(amount, tokenSell);
        EncryptedERC20(tokenSell).handleTransfer(msg.sender, address(this), amount);

        orderId = nextOrderId++;

        orders[orderId] = Order({
            maker: msg.sender,
            tokenSell: tokenSell,
            tokenBuy: tokenBuy,
            price: price,
            amount: amount,
            active: true,
            side: side
        });

        // Grant contract access to stored encrypted values
        FHE.allowThis(orders[orderId].price);
        FHE.allowThis(orders[orderId].amount);

        // Allow maker to view their own order values
        FHE.allow(orders[orderId].price, msg.sender);
        FHE.allow(orders[orderId].amount, msg.sender);

        userOrderIds[msg.sender].push(orderId);

        emit OrderPlaced(orderId, msg.sender, tokenSell, tokenBuy, uint8(side));
    }

    /// @notice Fill an order. Taker provides their price and amount.
    ///         If taker's price meets maker's price, the trade executes.
    ///         Otherwise it silently fails (transfers 0) for privacy.
    /// @param orderId The order to fill
    /// @param encTakerPrice Taker's encrypted price (used for price matching)
    /// @param encFillAmount Encrypted amount taker wants to fill
    function fillOrder(
        uint256 orderId,
        InEuint128 calldata encTakerPrice,
        InEuint128 calldata encFillAmount
    ) external {
        Order storage order = orders[orderId];
        require(order.active, "Order not active");
        require(msg.sender != order.maker, "Cannot fill own order");

        euint128 takerPrice = FHE.asEuint128(encTakerPrice);
        euint128 fillAmount = FHE.asEuint128(encFillAmount);

        // Price matching: for sell orders, taker (buyer) price must be >= maker price
        // For buy orders, taker (seller) price must be <= maker price
        ebool priceMatch;
        if (order.side == Side.Sell) {
            // Maker is selling, taker is buying → taker price >= maker price
            priceMatch = FHE.gte(takerPrice, order.price);
        } else {
            // Maker is buying, taker is selling → taker price <= maker price
            priceMatch = FHE.gte(order.price, takerPrice);
        }

        // Check fill amount doesn't exceed remaining order amount
        ebool amountValid = FHE.gte(order.amount, fillAmount);

        // Both conditions must hold
        ebool canFill = FHE.and(priceMatch, amountValid);

        // If conditions don't match, trade amount becomes 0 (silent fail)
        euint128 validFillAmount = FHE.select(canFill, fillAmount, FHE.asEuint128(0));

        // Calculate payment: payment = fillAmount * price
        euint128 payment = FHE.mul(validFillAmount, order.price);

        // Transfer tokenSell from escrow (this contract) to taker
        FHE.allow(validFillAmount, order.tokenSell);
        EncryptedERC20(order.tokenSell).handleTransfer(address(this), msg.sender, validFillAmount);

        // Transfer tokenBuy from taker to maker
        FHE.allow(payment, order.tokenBuy);
        EncryptedERC20(order.tokenBuy).handleTransfer(msg.sender, order.maker, payment);

        // Update remaining amount
        order.amount = FHE.sub(order.amount, validFillAmount);
        FHE.allowThis(order.amount);
        FHE.allow(order.amount, order.maker);

        // Allow taker to see the fill amount
        FHE.allow(validFillAmount, msg.sender);
        FHE.allowSender(validFillAmount);
        FHE.allow(payment, msg.sender);
        FHE.allow(payment, order.maker);

        emit OrderFilled(orderId, msg.sender);
    }

    /// @notice Cancel an open order. Returns escrowed tokens to maker.
    /// @param orderId The order to cancel
    function cancelOrder(uint256 orderId) external {
        Order storage order = orders[orderId];
        require(order.active, "Order not active");
        require(order.maker == msg.sender, "Not order maker");

        order.active = false;

        // Return remaining escrowed tokens to maker
        FHE.allow(order.amount, order.tokenSell);
        EncryptedERC20(order.tokenSell).handleTransfer(address(this), msg.sender, order.amount);

        emit OrderCancelled(orderId);
    }

    /// @notice Get the number of orders a user has placed
    function getUserOrderCount(address user) external view returns (uint256) {
        return userOrderIds[user].length;
    }

    /// @notice Get a user's order ID at a specific index
    function getUserOrderId(address user, uint256 index) external view returns (uint256) {
        return userOrderIds[user][index];
    }

    /// @notice Get order details (plaintext fields only)
    function getOrder(uint256 orderId) external view returns (
        address maker,
        address tokenSell,
        address tokenBuy,
        bool active,
        Side side
    ) {
        Order storage order = orders[orderId];
        return (order.maker, order.tokenSell, order.tokenBuy, order.active, order.side);
    }

    /// @notice Get encrypted order values (caller must have access)
    function getOrderEncrypted(uint256 orderId) external view returns (
        euint128 price,
        euint128 amount
    ) {
        Order storage order = orders[orderId];
        return (order.price, order.amount);
    }
}
