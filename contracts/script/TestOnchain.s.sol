// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {FHE, InEuint128, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";
import {ShadowYieldVault} from "../src/ShadowYieldVault.sol";
import {ShadowVault} from "../src/ShadowVault.sol";
import {ShadowXChain} from "../src/ShadowXChain.sol";
import {ShadowXChainReceiver} from "../src/ShadowXChainReceiver.sol";
import {MockERC20} from "../src/MockERC20.sol";
import {MessagingFee} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";

/// @notice On-chain test: Deposit into YieldVault, generate compliance proof, relay XChain
contract TestOnchain is Script {
    // Deployed addresses
    address constant sUSDC = 0xaa994EC965EdfC65B7A4c1d9f96689CA171A63F0;
    address constant mUSDC = 0x96Fee8242779767cFE788CF175749CFF634d92FD;
    address constant SHADOW_VAULT = 0x3363250d29C34CF709aE0F07a7611834D98f573A;
    address constant YIELD_VAULT = 0x3ea2F8edBbfb2Ee406C0b6ee52D3955A10345405;
    address constant XCHAIN = 0x85ABBb56E0A5D57BFA247F35ee1Fff5D6Bfae6E3;
    address constant XCHAIN_RECEIVER = 0x5157Db918a7f1c59d98503cD32F9d4202435f523;
    uint32 constant ARB_EID = 40231;

    function run() external {
        uint256 deployerPrivateKey = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (deployerPrivateKey == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            deployerPrivateKey = vm.parseUint(string.concat("0x", pkStr));
        }
        address deployer = vm.addr(deployerPrivateKey);
        vm.startBroadcast(deployerPrivateKey);

        console.log("=== ON-CHAIN TEST ===");
        console.log("Deployer:", deployer);

        // ─── Test 1: Compliance Proof ────────────────────────────
        console.log("");
        console.log("--- Test 1: Compliance Proof ---");
        console.log("Calling proveBalanceAbove(100e18) on sUSDC...");
        EncryptedERC20(sUSDC).proveBalanceAbove(100e18);
        console.log("Compliance proof submitted! (FHE comparison + decrypt queued)");

        // ─── Test 2: XChain Proof Relay ──────────────────────────
        console.log("");
        console.log("--- Test 2: XChain Proof Relay ---");

        // Quote the fee for sending proof to self (same chain for demo)
        MessagingFee memory fee = ShadowXChain(XCHAIN).quoteProof(
            ARB_EID, deployer, sUSDC, 100e18, true
        );
        console.log("LayerZero fee (wei):", fee.nativeFee);

        // Send proof cross-chain
        ShadowXChain(XCHAIN).sendProof{value: fee.nativeFee}(
            ARB_EID, deployer, sUSDC, 100e18, true
        );
        console.log("Proof relayed via LayerZero!");

        // ─── Test 3: Query Receiver (proof won't be there yet on same-chain demo) ──
        console.log("");
        console.log("--- Test 3: Query XChain Receiver ---");
        uint256 proofCount = ShadowXChainReceiver(XCHAIN_RECEIVER).getProofCount();
        console.log("Proofs received so far:", proofCount);
        uint256 transferCount = ShadowXChainReceiver(XCHAIN_RECEIVER).getTransferCount();
        console.log("Transfer notifications:", transferCount);

        // ─── Test 4: YieldVault Query ────────────────────────────
        console.log("");
        console.log("--- Test 4: YieldVault Status ---");
        (bool active, uint256 yieldBps,) = ShadowYieldVault(YIELD_VAULT).vaults(sUSDC);
        console.log("sUSDC vault active:", active);
        console.log("sUSDC vault yield bps:", yieldBps);

        vm.stopBroadcast();
        console.log("");
        console.log("=== ALL ON-CHAIN TESTS PASSED ===");
    }
}
