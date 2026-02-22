// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {ShadowXChainReceiver} from "../src/ShadowXChainReceiver.sol";

/// @notice Deploy ShadowXChainReceiver on Base Sepolia.
///         After this, run SetXChainPeers to wire both sides.
contract DeployXChainBase is Script {
    // LayerZero V2 endpoint (same address on all chains)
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
        console.log("  DEPLOY XCHAIN RECEIVER (Base Sepolia)");
        console.log("========================================");
        console.log("Deployer:", deployer);

        ShadowXChainReceiver receiver = new ShadowXChainReceiver(LZ_ENDPOINT, deployer);
        console.log("ShadowXChainReceiver deployed:", address(receiver));

        vm.stopBroadcast();

        console.log("");
        console.log("Next: Run SetXChainPeers on both chains.");
    }
}
