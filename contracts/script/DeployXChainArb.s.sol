// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {ShadowXChain} from "../src/ShadowXChain.sol";

/// @notice Deploy the trustless ShadowXChain on Arb Sepolia.
///         After this, deploy receiver on Base, then call SetPeers script.
contract DeployXChainArb is Script {
    address constant LZ_ENDPOINT = 0x6EDCE65403992e310A62460808c4b910D972f10f;

    function run() external {
        uint256 pk = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (pk == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            pk = vm.parseUint(string.concat("0x", pkStr));
        }
        address deployer = vm.addr(pk);
        vm.startBroadcast(pk);

        console.log("========================================");
        console.log("  DEPLOY SHADOWXCHAIN (Arb Sepolia)");
        console.log("========================================");
        console.log("Deployer:", deployer);

        ShadowXChain xchain = new ShadowXChain(LZ_ENDPOINT, deployer);
        console.log("ShadowXChain deployed:", address(xchain));

        vm.stopBroadcast();

        console.log("");
        console.log("Next: Deploy receiver on Base Sepolia,");
        console.log("then run SetXChainPeers with both addresses.");
    }
}
