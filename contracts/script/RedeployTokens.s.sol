// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";
import {ShadowSwap} from "../src/ShadowSwap.sol";
import {ShadowVault} from "../src/ShadowVault.sol";
import {ShadowYieldVault} from "../src/ShadowYieldVault.sol";

/// @notice Redeploy EncryptedERC20 tokens with getVerifiedProof support.
///         Sets up all operators, pools, liquidity, vault mappings, yield vaults.
contract RedeployTokens is Script {
    // Existing protocol contracts (unchanged)
    address constant SWAP     = 0x8a5437E2cF0D2b0b3D0B339ECaf6B09E7023a42e;
    address constant TRANSFER = 0x4Cf651a64c30280c2C7DD4Bdead231D2D94903F8;
    address constant VAULT    = 0x9717e2E2a090066aC4bD5a3cD4588948F4D7c142;
    address constant YIELD    = 0x4F8C5dF8342f06E45174C91C66300FEb7Aa392aF;
    address constant XCHAIN   = 0x872b4BbE1f499F1d164B5eAeDC092fa9DA41d36C;

    // Mock tokens (unchanged)
    address constant mUSDC = 0x2FBF9484f8884147Ae4Af7c78670Ea668C76F20b;
    address constant mWETH = 0x23A8f9592DD1B9B792Fa44202Db68d3B1Ceb6050;
    address constant mWBTC = 0x1c482a4339de85b47b168eEE5705556c0c501b4a;

    function run() external {
        uint256 pk = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (pk == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            pk = vm.parseUint(string.concat("0x", pkStr));
        }
        address deployer = vm.addr(pk);
        vm.startBroadcast(pk);

        console.log("========================================");
        console.log("  REDEPLOY TOKENS + FULL SETUP");
        console.log("========================================");
        console.log("Deployer:", deployer);
        console.log("");

        // Step 1: Deploy new EncryptedERC20 tokens
        console.log("--- Step 1: Deploy Tokens ---");
        EncryptedERC20 sETH = new EncryptedERC20("Shadow ETH", "sETH");
        EncryptedERC20 sUSDC = new EncryptedERC20("Shadow USDC", "sUSDC");
        EncryptedERC20 sBTC = new EncryptedERC20("Shadow BTC", "sBTC");
        console.log("sETH:", address(sETH));
        console.log("sUSDC:", address(sUSDC));
        console.log("sBTC:", address(sBTC));
        console.log("");

        // Step 2: Set operators on all 3 tokens
        console.log("--- Step 2: Set Operators ---");
        address[5] memory operators = [SWAP, TRANSFER, VAULT, YIELD, XCHAIN];
        EncryptedERC20[3] memory tokens = [sETH, sUSDC, sBTC];

        for (uint256 i = 0; i < tokens.length; i++) {
            for (uint256 j = 0; j < operators.length; j++) {
                tokens[i].setOperator(operators[j], true);
            }
        }
        console.log("[DONE] 15 operator authorizations set");
        console.log("");

        // Step 3: Create pools on ShadowSwap + seed liquidity
        console.log("--- Step 3: Create Pools + Seed Liquidity ---");
        ShadowSwap swap = ShadowSwap(SWAP);

        bytes32 pool1 = swap.createPool(address(sETH), address(sUSDC));
        swap.seedLiquidity(pool1, 100e18, 300_000e18);
        console.log("sETH/sUSDC: 100 + 300K seeded");

        bytes32 pool2 = swap.createPool(address(sBTC), address(sUSDC));
        swap.seedLiquidity(pool2, 5e18, 500_000e18);
        console.log("sBTC/sUSDC: 5 + 500K seeded");

        bytes32 pool3 = swap.createPool(address(sETH), address(sBTC));
        swap.seedLiquidity(pool3, 100e18, 3e18);
        console.log("sETH/sBTC: 100 + 3 seeded");
        console.log("");

        // Step 4: Register vault mappings
        console.log("--- Step 4: Register Vault Mappings ---");
        ShadowVault vault = ShadowVault(VAULT);
        vault.registerToken(address(sETH), mWETH);
        vault.registerToken(address(sUSDC), mUSDC);
        vault.registerToken(address(sBTC), mWBTC);
        console.log("[DONE] 3 vault mappings registered");
        console.log("");

        // Step 5: Configure yield vaults
        console.log("--- Step 5: Configure Yield Vaults ---");
        ShadowYieldVault yieldVault = ShadowYieldVault(YIELD);
        yieldVault.configureVault(address(sETH), 300);  // 3% APY
        yieldVault.configureVault(address(sUSDC), 500); // 5% APY
        yieldVault.configureVault(address(sBTC), 200);  // 2% APY
        console.log("[DONE] 3 yield vaults configured");

        vm.stopBroadcast();

        console.log("");
        console.log("========================================");
        console.log("  ALL DONE - UPDATE ADDRESSES:");
        console.log("========================================");
        console.log("sETH:  ", address(sETH));
        console.log("sUSDC: ", address(sUSDC));
        console.log("sBTC:  ", address(sBTC));
    }
}
