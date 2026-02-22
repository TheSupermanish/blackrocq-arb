// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, InEuint128, euint128, ebool} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "./EncryptedERC20.sol";

contract ShadowSwap {
    struct Pool {
        address tokenA;
        address tokenB;
        euint128 reserveA;
        euint128 reserveB;
        euint128 totalShares;
        bool initialized;
    }

    mapping(bytes32 => Pool) public pools;
    mapping(bytes32 => mapping(address => euint128)) public lpShares;

    event PoolCreated(bytes32 indexed poolId, address tokenA, address tokenB);
    event LiquidityAdded(bytes32 indexed poolId, address indexed provider);
    event LiquidityRemoved(bytes32 indexed poolId, address indexed provider);
    event Swap(bytes32 indexed poolId, address indexed swapper, address tokenIn);

    function getPoolId(address tokenA, address tokenB) public pure returns (bytes32) {
        (address t0, address t1) = tokenA < tokenB ? (tokenA, tokenB) : (tokenB, tokenA);
        return keccak256(abi.encodePacked(t0, t1));
    }

    function createPool(address tokenA, address tokenB) external returns (bytes32 poolId) {
        require(tokenA != tokenB, "Identical tokens");
        poolId = getPoolId(tokenA, tokenB);
        require(!pools[poolId].initialized, "Pool exists");

        (address t0, address t1) = tokenA < tokenB ? (tokenA, tokenB) : (tokenB, tokenA);
        pools[poolId] = Pool({
            tokenA: t0,
            tokenB: t1,
            reserveA: FHE.asEuint128(0),
            reserveB: FHE.asEuint128(0),
            totalShares: FHE.asEuint128(0),
            initialized: true
        });

        FHE.allowThis(pools[poolId].reserveA);
        FHE.allowThis(pools[poolId].reserveB);
        FHE.allowThis(pools[poolId].totalShares);

        emit PoolCreated(poolId, t0, t1);
    }

    function addLiquidity(
        bytes32 poolId,
        InEuint128 calldata encAmountA,
        InEuint128 calldata encAmountB
    ) external {
        Pool storage pool = pools[poolId];
        require(pool.initialized, "Pool not found");

        euint128 amountA = FHE.asEuint128(encAmountA);
        euint128 amountB = FHE.asEuint128(encAmountB);

        // Grant token contracts access to the amount handles
        FHE.allow(amountA, pool.tokenA);
        FHE.allow(amountB, pool.tokenB);

        // Transfer tokens from user to this contract
        EncryptedERC20(pool.tokenA).handleTransfer(msg.sender, address(this), amountA);
        EncryptedERC20(pool.tokenB).handleTransfer(msg.sender, address(this), amountB);

        // For simplicity in the prototype, shares = amountA (first depositor sets the ratio)
        euint128 shares = amountA;

        // Update reserves
        pool.reserveA = FHE.add(pool.reserveA, amountA);
        FHE.allowThis(pool.reserveA);

        pool.reserveB = FHE.add(pool.reserveB, amountB);
        FHE.allowThis(pool.reserveB);

        // Update shares
        pool.totalShares = FHE.add(pool.totalShares, shares);
        FHE.allowThis(pool.totalShares);

        lpShares[poolId][msg.sender] = FHE.add(lpShares[poolId][msg.sender], shares);
        FHE.allowThis(lpShares[poolId][msg.sender]);
        FHE.allow(lpShares[poolId][msg.sender], msg.sender);

        emit LiquidityAdded(poolId, msg.sender);
    }

    function removeLiquidity(
        bytes32 poolId,
        InEuint128 calldata encShares
    ) external {
        Pool storage pool = pools[poolId];
        require(pool.initialized, "Pool not found");

        euint128 shares = FHE.asEuint128(encShares);

        // Check user has enough shares
        ebool hasShares = FHE.gte(lpShares[poolId][msg.sender], shares);
        euint128 validShares = FHE.select(hasShares, shares, FHE.asEuint128(0));

        // Calculate amounts to return: amountX = (shares * reserveX) / totalShares
        // Scale down shares and totalShares by 1e12 before multiplying to prevent
        // uint128 overflow (shares * reserve can exceed 2^128 with 18-decimal tokens)
        euint128 SCALE_RL = FHE.asEuint128(1e12);
        euint128 scaledShares = FHE.div(validShares, SCALE_RL);
        euint128 scaledTotal = FHE.div(pool.totalShares, SCALE_RL);
        euint128 amountA = FHE.div(FHE.mul(scaledShares, pool.reserveA), scaledTotal);
        euint128 amountB = FHE.div(FHE.mul(scaledShares, pool.reserveB), scaledTotal);

        // Update reserves
        pool.reserveA = FHE.sub(pool.reserveA, amountA);
        FHE.allowThis(pool.reserveA);

        pool.reserveB = FHE.sub(pool.reserveB, amountB);
        FHE.allowThis(pool.reserveB);

        // Update shares
        pool.totalShares = FHE.sub(pool.totalShares, validShares);
        FHE.allowThis(pool.totalShares);

        lpShares[poolId][msg.sender] = FHE.sub(lpShares[poolId][msg.sender], validShares);
        FHE.allowThis(lpShares[poolId][msg.sender]);
        FHE.allow(lpShares[poolId][msg.sender], msg.sender);

        // Grant token contracts access to computed amount handles
        FHE.allow(amountA, pool.tokenA);
        FHE.allow(amountB, pool.tokenB);

        // Transfer tokens back to user
        EncryptedERC20(pool.tokenA).handleTransfer(address(this), msg.sender, amountA);
        EncryptedERC20(pool.tokenB).handleTransfer(address(this), msg.sender, amountB);

        emit LiquidityRemoved(poolId, msg.sender);
    }

    function swap(
        bytes32 poolId,
        address tokenIn,
        InEuint128 calldata encAmountIn
    ) external {
        Pool storage pool = pools[poolId];
        require(pool.initialized, "Pool not found");
        require(tokenIn == pool.tokenA || tokenIn == pool.tokenB, "Invalid token");

        euint128 amountIn = FHE.asEuint128(encAmountIn);
        bool isTokenA = tokenIn == pool.tokenA;
        address tokenOut = isTokenA ? pool.tokenB : pool.tokenA;

        // Constant product AMM with 0.3% fee
        // amountOut = (amountIn * 9970 * reserveOut) / (reserveIn * 10000 + amountIn * 9970)
        // Block-scoped to avoid stack-too-deep; scaled by 1e12 to prevent uint128 overflow
        euint128 amountOut;
        {
            euint128 reserveIn = isTokenA ? pool.reserveA : pool.reserveB;
            euint128 reserveOut = isTokenA ? pool.reserveB : pool.reserveA;
            euint128 amtFee = FHE.mul(amountIn, FHE.asEuint128(9970));
            euint128 denom = FHE.add(FHE.mul(reserveIn, FHE.asEuint128(10000)), amtFee);
            amountOut = FHE.div(
                FHE.mul(FHE.div(amtFee, FHE.asEuint128(1e12)), reserveOut),
                FHE.div(denom, FHE.asEuint128(1e12))
            );
        }

        // Grant token contracts access to the handles
        FHE.allow(amountIn, tokenIn);
        FHE.allow(amountOut, tokenOut);

        // Transfer tokenIn from user to pool
        EncryptedERC20(tokenIn).handleTransfer(msg.sender, address(this), amountIn);

        // Transfer tokenOut from pool to user
        EncryptedERC20(tokenOut).handleTransfer(address(this), msg.sender, amountOut);

        // Update reserves
        if (isTokenA) {
            pool.reserveA = FHE.add(pool.reserveA, amountIn);
            pool.reserveB = FHE.sub(pool.reserveB, amountOut);
        } else {
            pool.reserveB = FHE.add(pool.reserveB, amountIn);
            pool.reserveA = FHE.sub(pool.reserveA, amountOut);
        }
        FHE.allowThis(pool.reserveA);
        FHE.allowThis(pool.reserveB);

        // Allow user to see the output amount
        FHE.allow(amountOut, msg.sender);
        FHE.allowSender(amountOut);

        emit Swap(poolId, msg.sender, tokenIn);
    }

    /// @notice Seed a pool with liquidity by minting encrypted tokens directly.
    /// Testnet-only helper — ShadowSwap must be an operator on both tokens.
    function seedLiquidity(bytes32 poolId, uint128 amountA, uint128 amountB) external {
        Pool storage pool = pools[poolId];
        require(pool.initialized, "Pool not found");

        euint128 encA = FHE.asEuint128(amountA);
        euint128 encB = FHE.asEuint128(amountB);

        // Mint tokens directly to pool (ShadowSwap is an authorized operator)
        FHE.allow(encA, pool.tokenA);
        FHE.allow(encB, pool.tokenB);
        EncryptedERC20(pool.tokenA).handleMint(address(this), encA);
        EncryptedERC20(pool.tokenB).handleMint(address(this), encB);

        // Update reserves
        pool.reserveA = FHE.add(pool.reserveA, encA);
        FHE.allowThis(pool.reserveA);
        pool.reserveB = FHE.add(pool.reserveB, encB);
        FHE.allowThis(pool.reserveB);

        // Update shares (shares = amountA for simplicity)
        euint128 shares = encA;
        pool.totalShares = FHE.add(pool.totalShares, shares);
        FHE.allowThis(pool.totalShares);

        lpShares[poolId][msg.sender] = FHE.add(lpShares[poolId][msg.sender], shares);
        FHE.allowThis(lpShares[poolId][msg.sender]);
        FHE.allow(lpShares[poolId][msg.sender], msg.sender);

        emit LiquidityAdded(poolId, msg.sender);
    }

    function getReserves(bytes32 poolId) external view returns (euint128 reserveA, euint128 reserveB) {
        Pool storage pool = pools[poolId];
        return (pool.reserveA, pool.reserveB);
    }

    function getShares(bytes32 poolId, address provider) external view returns (euint128) {
        return lpShares[poolId][provider];
    }
}
