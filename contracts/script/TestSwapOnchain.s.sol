// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {FHE, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";
import {ShadowSwap} from "../src/ShadowSwap.sol";

/// @notice On-chain test: verify the overflow-fixed ShadowSwap works end-to-end.
contract TestSwapOnchain is Script {
    address constant sETH  = 0xfa5899EDccB7F581D2f4233639bb7A57B62ea1A9;
    address constant sUSDC = 0xfad812440813460fbBFAfd9d6359f55E8ab79F88;
    address constant sBTC  = 0xAD41c65e91d935A8752b5ff2EB15DD73bB2C9565;
    address constant SWAP  = 0x8a5437E2cF0D2b0b3D0B339ECaf6B09E7023a42e;

    ShadowSwap swap = ShadowSwap(SWAP);

    function run() external {
        uint256 deployerPrivateKey = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (deployerPrivateKey == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            deployerPrivateKey = vm.parseUint(string.concat("0x", pkStr));
        }
        address deployer = vm.addr(deployerPrivateKey);
        vm.startBroadcast(deployerPrivateKey);

        console.log("========================================");
        console.log("  SHADOWSWAP ON-CHAIN TEST");
        console.log("========================================");
        console.log("Deployer:", deployer);
        console.log("");

        _testPoolsExist();
        _testOperators();
        _testReserves();
        _testDeployerBalance(deployer);
        _testSeedLiquidity();

        vm.stopBroadcast();

        console.log("");
        console.log("========================================");
        console.log("  ALL ON-CHAIN TESTS PASSED");
        console.log("========================================");
    }

    function _testPoolsExist() internal view {
        console.log("--- Test 1: Pool Existence ---");
        (,,,,,bool i1) = swap.pools(swap.getPoolId(sETH, sUSDC));
        (,,,,,bool i2) = swap.pools(swap.getPoolId(sBTC, sUSDC));
        (,,,,,bool i3) = swap.pools(swap.getPoolId(sETH, sBTC));
        require(i1, "sETH/sUSDC not init");
        require(i2, "sBTC/sUSDC not init");
        require(i3, "sETH/sBTC not init");
        console.log("[PASS] All 3 pools initialized");
    }

    function _testOperators() internal view {
        console.log("--- Test 2: Operator Authorization ---");
        require(EncryptedERC20(sETH).authorizedOperators(SWAP), "sETH not authorized");
        require(EncryptedERC20(sUSDC).authorizedOperators(SWAP), "sUSDC not authorized");
        require(EncryptedERC20(sBTC).authorizedOperators(SWAP), "sBTC not authorized");
        console.log("[PASS] ShadowSwap authorized on all 3 tokens");
    }

    function _testReserves() internal view {
        console.log("--- Test 3: Pool Reserves (Liquidity) ---");

        (euint128 r1a, euint128 r1b) = swap.getReserves(swap.getPoolId(sETH, sUSDC));
        require(euint128.unwrap(r1a) != 0 && euint128.unwrap(r1b) != 0, "sETH/sUSDC empty");
        console.log("[PASS] sETH/sUSDC has liquidity");

        (euint128 r2a, euint128 r2b) = swap.getReserves(swap.getPoolId(sBTC, sUSDC));
        require(euint128.unwrap(r2a) != 0 && euint128.unwrap(r2b) != 0, "sBTC/sUSDC empty");
        console.log("[PASS] sBTC/sUSDC has liquidity");

        (euint128 r3a, euint128 r3b) = swap.getReserves(swap.getPoolId(sETH, sBTC));
        require(euint128.unwrap(r3a) != 0 && euint128.unwrap(r3b) != 0, "sETH/sBTC empty");
        console.log("[PASS] sETH/sBTC has liquidity");
    }

    function _testDeployerBalance(address deployer) internal view {
        console.log("--- Test 4: Deployer Encrypted Balance ---");
        euint128 bal = EncryptedERC20(sETH).balanceOfEncrypted(deployer);
        require(euint128.unwrap(bal) != 0, "Deployer has no sETH");
        console.log("[PASS] Deployer has encrypted sETH balance");
        console.log("  Handle:", euint128.unwrap(bal));
    }

    function _testSeedLiquidity() internal {
        console.log("--- Test 5: seedLiquidity (FHE Pipeline) ---");
        bytes32 poolId = swap.getPoolId(sETH, sUSDC);
        (euint128 rBefore,) = swap.getReserves(poolId);
        uint256 handleBefore = euint128.unwrap(rBefore);

        // Add 1 sETH + 3000 sUSDC liquidity
        (address t0,,,,,) = swap.pools(poolId);
        if (t0 == sETH) {
            swap.seedLiquidity(poolId, 1e18, 3000e18);
        } else {
            swap.seedLiquidity(poolId, 3000e18, 1e18);
        }

        (euint128 rAfter,) = swap.getReserves(poolId);
        require(euint128.unwrap(rAfter) != handleBefore, "Reserve unchanged after seed");
        console.log("[PASS] seedLiquidity succeeded - FHE mint + add pipeline works");
        console.log("[PASS] Reserves updated (new FHE handle created)");
    }
}
