// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {ShadowXChain} from "../src/ShadowXChain.sol";
import {ShadowXChainReceiver} from "../src/ShadowXChainReceiver.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";
import {MessagingFee} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";

/// @notice Deploy fresh ShadowXChain on Arb Sepolia, wire peers with Base receiver,
///         then send a cross-chain proof. Run on Arb Sepolia.
contract DeployXChainFresh is Script {
    address constant LZ_ENDPOINT = 0x6EDCE65403992e310A62460808c4b910D972f10f;
    uint32 constant ARB_EID  = 40231;
    uint32 constant BASE_EID = 40245;

    // Base Sepolia receiver we just deployed
    address constant BASE_RECEIVER = 0x905D5ebF256E70b0D7BfaAE3bBa2A017CEdf906C;

    // sUSDC on Arb Sepolia (for the proof)
    address constant sUSDC = 0x9f3851cA8ED5C88ac600a794D356373Ff5c6e15F;

    function run() external {
        uint256 pk = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (pk == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            pk = vm.parseUint(string.concat("0x", pkStr));
        }
        address deployer = vm.addr(pk);
        vm.startBroadcast(pk);

        console.log("========================================");
        console.log("  CROSS-CHAIN DEPLOYMENT + TEST");
        console.log("========================================");
        console.log("Deployer:", deployer);

        // Step 1: Deploy fresh ShadowXChain on Arb Sepolia
        ShadowXChain xchain = new ShadowXChain(LZ_ENDPOINT, deployer);
        console.log("");
        console.log("Step 1: New ShadowXChain on Arb:", address(xchain));

        // Step 2: Set peer on Arb side → trust Base receiver
        xchain.setPeer(BASE_EID, bytes32(uint256(uint160(BASE_RECEIVER))));
        console.log("Step 2: Arb peer set -> Base Receiver");

        // Step 3: Generate compliance proof on-chain first
        EncryptedERC20(sUSDC).proveBalanceAbove(100e18);
        console.log("Step 3: Compliance proof submitted");

        // Step 4: Quote fee for sending proof to Base Sepolia
        MessagingFee memory fee = xchain.quoteProof(
            BASE_EID, sUSDC, 100e18
        );
        console.log("Step 4: LZ fee quoted (wei):", fee.nativeFee);

        // Step 5: Send proof from Arb → Base via LayerZero (reads result trustlessly)
        xchain.sendProof{value: fee.nativeFee}(
            BASE_EID,    // destination: Base Sepolia
            sUSDC,       // token
            100e18       // threshold
        );
        console.log("Step 5: Proof sent Arb --> Base Sepolia!");

        vm.stopBroadcast();

        console.log("");
        console.log("========================================");
        console.log("  DONE - Now run SetPeersBase on Base");
        console.log("  to set the return peer, then check");
        console.log("  LayerZero Scan for the relay status.");
        console.log("========================================");
    }
}
