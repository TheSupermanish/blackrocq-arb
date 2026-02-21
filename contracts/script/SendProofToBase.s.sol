// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {ShadowXChain} from "../src/ShadowXChain.sol";
import {MessagingFee} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";

/// @notice Send a compliance proof from Arb Sepolia to Base Sepolia.
///         Peers must already be set on both sides.
contract SendProofToBase is Script {
    uint32 constant BASE_EID = 40245;
    address constant XCHAIN = 0xDA4026B0e64b234919dd8c868daab4C86010484A;
    address constant sUSDC  = 0x9f3851cA8ED5C88ac600a794D356373Ff5c6e15F;

    function run() external {
        uint256 pk = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (pk == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            pk = vm.parseUint(string.concat("0x", pkStr));
        }
        address deployer = vm.addr(pk);
        vm.startBroadcast(pk);

        console.log("Sending proof: Arb Sepolia --> Base Sepolia");
        console.log("User:", deployer);
        console.log("Token: sUSDC");
        console.log("Threshold: 100e18");

        MessagingFee memory fee = ShadowXChain(XCHAIN).quoteProof(
            BASE_EID, deployer, sUSDC, 100e18, true
        );
        console.log("LZ fee (wei):", fee.nativeFee);

        ShadowXChain(XCHAIN).sendProof{value: fee.nativeFee}(
            BASE_EID, deployer, sUSDC, 100e18, true
        );
        console.log("Proof sent! Check LayerZero Scan for relay status.");

        vm.stopBroadcast();
    }
}
