// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";
import {ShadowSwap} from "../src/ShadowSwap.sol";

/// @notice Redeploy ShadowSwap with overflow fix, create pools, and seed liquidity.
/// Existing tokens and other contracts are unchanged.
contract DeployShadowSwap is Script {
    // Current deployed token addresses (from shared/addresses.ts)
    address constant sETH  = 0xfa5899EDccB7F581D2f4233639bb7A57B62ea1A9;
    address constant sUSDC = 0xfad812440813460fbBFAfd9d6359f55E8ab79F88;
    address constant sBTC  = 0xAD41c65e91d935A8752b5ff2EB15DD73bB2C9565;

    function run() external {
        uint256 deployerPrivateKey = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (deployerPrivateKey == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            deployerPrivateKey = vm.parseUint(string.concat("0x", pkStr));
        }
        vm.startBroadcast(deployerPrivateKey);

        // ─── 1. Deploy new ShadowSwap ─────────────────────────────
        ShadowSwap swap = new ShadowSwap();
        console.log("ShadowSwap:", address(swap));

        // ─── 2. Authorize as operator on all 3 tokens ─────────────
        EncryptedERC20(sETH).setOperator(address(swap), true);
        EncryptedERC20(sUSDC).setOperator(address(swap), true);
        EncryptedERC20(sBTC).setOperator(address(swap), true);
        console.log("Operator authorization set on sETH, sUSDC, sBTC");

        // ─── 3. Create pools ──────────────────────────────────────
        swap.createPool(sETH, sUSDC);
        swap.createPool(sBTC, sUSDC);
        swap.createPool(sETH, sBTC);
        console.log("Pools created: sETH/sUSDC, sBTC/sUSDC, sETH/sBTC");

        // ─── 4. Seed liquidity ────────────────────────────────────
        // sETH/sUSDC: 100 sETH + 300,000 sUSDC (~$3000/ETH)
        bytes32 poolEthUsdc = swap.getPoolId(sETH, sUSDC);
        (address t0,) = _sorted(sETH, sUSDC);
        if (t0 == sETH) {
            swap.seedLiquidity(poolEthUsdc, 100e18, 300_000e18);
        } else {
            swap.seedLiquidity(poolEthUsdc, 300_000e18, 100e18);
        }
        console.log("Seeded sETH/sUSDC: 100 + 300,000");

        // sBTC/sUSDC: 5 sBTC + 500,000 sUSDC (~$100,000/BTC)
        bytes32 poolBtcUsdc = swap.getPoolId(sBTC, sUSDC);
        (t0,) = _sorted(sBTC, sUSDC);
        if (t0 == sBTC) {
            swap.seedLiquidity(poolBtcUsdc, 5e18, 500_000e18);
        } else {
            swap.seedLiquidity(poolBtcUsdc, 500_000e18, 5e18);
        }
        console.log("Seeded sBTC/sUSDC: 5 + 500,000");

        // sETH/sBTC: 100 sETH + 3 sBTC (~33 ETH/BTC)
        bytes32 poolEthBtc = swap.getPoolId(sETH, sBTC);
        (t0,) = _sorted(sETH, sBTC);
        if (t0 == sETH) {
            swap.seedLiquidity(poolEthBtc, 100e18, 3e18);
        } else {
            swap.seedLiquidity(poolEthBtc, 3e18, 100e18);
        }
        console.log("Seeded sETH/sBTC: 100 + 3");

        vm.stopBroadcast();

        console.log("");
        console.log("=== DONE ===");
        console.log("Update shared/addresses.ts ShadowSwap to:", address(swap));
        console.log("Update indexer/src/config.ts shadowSwap to:", address(swap));
    }

    function _sorted(address a, address b) internal pure returns (address, address) {
        return a < b ? (a, b) : (b, a);
    }
}
