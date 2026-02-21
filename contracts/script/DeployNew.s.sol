// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";
import {ShadowYieldVault} from "../src/ShadowYieldVault.sol";
import {ShadowXChain} from "../src/ShadowXChain.sol";
import {ShadowXChainReceiver} from "../src/ShadowXChainReceiver.sol";

/// @notice Deploy only the NEW contracts (YieldVault + XChain) using existing token addresses
contract DeployNew is Script {
    // Already deployed on Arbitrum Sepolia
    address constant sETH  = 0xcC7f4B96B853cbC759781C402437611da62cDcb2;
    address constant sUSDC = 0xaa994EC965EdfC65B7A4c1d9f96689CA171A63F0;
    address constant sBTC  = 0x6bbfD43dF4bE7967b4B25eB5Ff02746173317dC2;

    // LayerZero V2 EndpointV2 on Arbitrum Sepolia
    address constant LZ_ENDPOINT = 0x6EDCE65403992e310A62460808c4b910D972f10f;

    function run() external {
        uint256 deployerPrivateKey = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (deployerPrivateKey == 0) {
            // Try reading as string and parsing
            string memory pkStr = vm.envString("PRIVATE_KEY");
            deployerPrivateKey = vm.parseUint(string.concat("0x", pkStr));
        }
        address deployer = vm.addr(deployerPrivateKey);
        vm.startBroadcast(deployerPrivateKey);

        // ─── ShadowYieldVault ────────────────────────────────────
        ShadowYieldVault yieldVault = new ShadowYieldVault();
        console.log("ShadowYieldVault deployed to:", address(yieldVault));

        // Authorize yield vault as operator on existing tokens
        EncryptedERC20(sETH).setOperator(address(yieldVault), true);
        EncryptedERC20(sUSDC).setOperator(address(yieldVault), true);
        EncryptedERC20(sBTC).setOperator(address(yieldVault), true);

        // Configure yield vaults with APY rates
        yieldVault.configureVault(sUSDC, 500);  // 5% APY
        yieldVault.configureVault(sETH, 300);   // 3% APY
        yieldVault.configureVault(sBTC, 200);   // 2% APY
        console.log("Yield vaults configured: sUSDC 5%, sETH 3%, sBTC 2%");

        // ─── ShadowXChain (sender on Arbitrum) ──────────────────
        ShadowXChain xchain = new ShadowXChain(LZ_ENDPOINT, deployer);
        console.log("ShadowXChain deployed to:", address(xchain));

        // ─── ShadowXChainReceiver (also deploy on Arbitrum for demo) ─
        // In production, this goes on Base/OP. For hackathon demo, deploy here too.
        ShadowXChainReceiver xchainReceiver = new ShadowXChainReceiver(LZ_ENDPOINT, deployer);
        console.log("ShadowXChainReceiver deployed to:", address(xchainReceiver));

        vm.stopBroadcast();

        console.log("");
        console.log("=== POST-DEPLOY: Wire XChain peers ===");
        console.log("On ShadowXChain, call setPeer(dstEid, receiverBytes32)");
        console.log("On ShadowXChainReceiver, call setPeer(srcEid, senderBytes32)");
    }
}
