// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {ShadowXChain} from "../src/ShadowXChain.sol";
import {ShadowXChainReceiver} from "../src/ShadowXChainReceiver.sol";

/// @notice Set LayerZero peers between Arbitrum Sepolia ↔ Base Sepolia.
///         Run TWICE — once on each chain:
///
///   Arb Sepolia: forge script SetPeersBase --sig "setArbSide()" --rpc-url $ARB_SEPOLIA_RPC_URL --broadcast
///   Base Sepolia: forge script SetPeersBase --sig "setBaseSide()" --rpc-url https://sepolia.base.org --broadcast
contract SetPeersBase is Script {
    // Arbitrum Sepolia
    uint32 constant ARB_EID = 40231;
    // New ShadowXChain deployed with our key
    address constant ARB_XCHAIN = 0x872b4BbE1f499F1d164B5eAeDC092fa9DA41d36C;

    // Base Sepolia
    uint32 constant BASE_EID = 40245;
    // *** FILL THIS AFTER DEPLOYING ON BASE ***
    address public BASE_RECEIVER;

    function _getPk() internal returns (uint256) {
        uint256 pk = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (pk == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            pk = vm.parseUint(string.concat("0x", pkStr));
        }
        return pk;
    }

    function _getBaseReceiver() internal returns (address) {
        return vm.envAddress("BASE_RECEIVER");
    }

    /// @notice Run on Arbitrum Sepolia — tell ShadowXChain to trust the Base receiver
    function setArbSide() external {
        uint256 pk = _getPk();
        address baseReceiver = _getBaseReceiver();
        vm.startBroadcast(pk);

        console.log("Setting peer on Arb ShadowXChain...");
        console.log("  Base EID:", BASE_EID);
        console.log("  Base Receiver:", baseReceiver);
        ShadowXChain(ARB_XCHAIN).setPeer(BASE_EID, bytes32(uint256(uint160(baseReceiver))));
        console.log("[DONE] Arb ShadowXChain now trusts Base Receiver");

        vm.stopBroadcast();
    }

    /// @notice Run on Base Sepolia — tell ShadowXChainReceiver to trust the Arb sender
    function setBaseSide() external {
        uint256 pk = _getPk();
        address baseReceiver = _getBaseReceiver();
        vm.startBroadcast(pk);

        console.log("Setting peer on Base ShadowXChainReceiver...");
        console.log("  Arb EID:", ARB_EID);
        console.log("  Arb XChain:", ARB_XCHAIN);
        ShadowXChainReceiver(baseReceiver).setPeer(ARB_EID, bytes32(uint256(uint160(ARB_XCHAIN))));
        console.log("[DONE] Base Receiver now trusts Arb ShadowXChain");

        vm.stopBroadcast();
    }
}
