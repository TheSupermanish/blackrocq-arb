// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {FHE, InEuint128, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";
import {ShadowTransfer} from "../src/ShadowTransfer.sol";
import {ShadowSwap} from "../src/ShadowSwap.sol";
import {ShadowYieldVault} from "../src/ShadowYieldVault.sol";
import {ShadowVault} from "../src/ShadowVault.sol";
import {ShadowXChain} from "../src/ShadowXChain.sol";
import {ShadowXChainReceiver} from "../src/ShadowXChainReceiver.sol";
import {MockERC20} from "../src/MockERC20.sol";
import {MessagingFee} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";

/// @notice On-chain test: Verify all deployed contracts on Arbitrum Sepolia
contract TestOnchain is Script {
    // ─── Live deployment addresses (from broadcast/Deploy.s.sol run-1771607175412) ───
    // Encrypted tokens
    address constant sETH  = 0xEF11EdACdd8F4C954B66A524C4Fa779Ec144CAd8;
    address constant sUSDC = 0x9f3851cA8ED5C88ac600a794D356373Ff5c6e15F;
    address constant sBTC  = 0x64584526d31F8fAFBAD7CBBa93B892c0C45a03cf;
    // Mock tokens
    address constant mUSDC = 0x11AaF0F4bcC078159a6B29aa562BD2Cf5dC54867;
    address constant mWETH = 0x6bb5714a3Bc0B79E6621f557470DF0B086C15aD3;
    address constant mWBTC = 0xe48Ab926acd63b2E8bbe07226bF512C9c893Ab02;
    // Protocol contracts
    address constant SHADOW_TRANSFER = 0x72796D97F4a6F58c47234848C041d2C5ffdDAF86;
    address constant SHADOW_SWAP     = 0x8d054C20146D8B41a30DC90bc6E141F15e8F3865;
    address constant SHADOW_VAULT    = 0x3F7b8b3EF7350AA5342cE1515257d93978b0740C;
    address constant YIELD_VAULT     = 0x57b42f0699be137d0bC30b6c0dB903408074C769;
    address constant XCHAIN          = 0x179FA707BE8bba20ffE59a604a05c64A281f4308;
    address constant XCHAIN_RECEIVER = 0x26D5a85773884453dab249d24a2630E934af2fA4;
    uint32  constant ARB_EID = 40231;

    function run() external {
        uint256 deployerPrivateKey = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (deployerPrivateKey == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            deployerPrivateKey = vm.parseUint(string.concat("0x", pkStr));
        }
        address deployer = vm.addr(deployerPrivateKey);
        vm.startBroadcast(deployerPrivateKey);

        console.log("========================================");
        console.log("  BLACKROCQ ON-CHAIN VERIFICATION");
        console.log("========================================");
        console.log("Deployer:", deployer);
        console.log("");

        // ─── Test 1: EncryptedERC20 Metadata ────────────────────
        console.log("--- Test 1: EncryptedERC20 Token Metadata ---");
        _verifyToken(sETH, "sETH", "Shadow ETH");
        _verifyToken(sUSDC, "sUSDC", "Shadow USDC");
        _verifyToken(sBTC, "sBTC", "Shadow BTC");
        console.log("[PASS] All 3 encrypted tokens verified");
        console.log("");

        // ─── Test 2: MockERC20 Mint ─────────────────────────────
        console.log("--- Test 2: MockERC20 Faucet Mint ---");
        uint256 balBefore = MockERC20(mUSDC).balanceOf(deployer);
        MockERC20(mUSDC).mint(deployer, 1e18);
        uint256 balAfter = MockERC20(mUSDC).balanceOf(deployer);
        require(balAfter == balBefore + 1e18, "mUSDC mint failed");
        console.log("[PASS] mUSDC mint: +1 token, balance:", balAfter);
        console.log("");

        // ─── Test 3: ShadowVault — Token Registration ───────────
        console.log("--- Test 3: ShadowVault Registration ---");
        address mappedMock = ShadowVault(SHADOW_VAULT).encToUnderlying(sUSDC);
        require(mappedMock == mUSDC, "sUSDC not mapped to mUSDC");
        console.log("[PASS] sUSDC -> mUSDC mapping correct");

        mappedMock = ShadowVault(SHADOW_VAULT).encToUnderlying(sETH);
        require(mappedMock == mWETH, "sETH not mapped to mWETH");
        console.log("[PASS] sETH -> mWETH mapping correct");

        mappedMock = ShadowVault(SHADOW_VAULT).encToUnderlying(sBTC);
        require(mappedMock == mWBTC, "sBTC not mapped to mWBTC");
        console.log("[PASS] sBTC -> mWBTC mapping correct");
        console.log("");

        // ─── Test 4: ShadowSwap — Pool Existence ────────────────
        console.log("--- Test 4: ShadowSwap Pool Verification ---");
        _verifyPool(sETH, sUSDC, "sETH/sUSDC");
        _verifyPool(sBTC, sUSDC, "sBTC/sUSDC");
        _verifyPool(sETH, sBTC, "sETH/sBTC");
        console.log("[PASS] All 3 liquidity pools exist");
        console.log("");

        // ─── Test 5: ShadowTransfer — Create Transfer ───────────
        console.log("--- Test 5: ShadowTransfer ---");
        uint256 count = ShadowTransfer(SHADOW_TRANSFER).transferCount();
        console.log("Total transfers created:", count);
        console.log("[PASS] ShadowTransfer accessible");
        console.log("");

        // ─── Test 6: Operator Authorization ─────────────────────
        console.log("--- Test 6: Operator Authorization ---");
        _verifyOperator(sETH, SHADOW_TRANSFER, "sETH -> ShadowTransfer");
        _verifyOperator(sETH, SHADOW_SWAP, "sETH -> ShadowSwap");
        _verifyOperator(sETH, SHADOW_VAULT, "sETH -> ShadowVault");
        _verifyOperator(sETH, YIELD_VAULT, "sETH -> YieldVault");
        _verifyOperator(sUSDC, SHADOW_TRANSFER, "sUSDC -> ShadowTransfer");
        _verifyOperator(sUSDC, SHADOW_SWAP, "sUSDC -> ShadowSwap");
        _verifyOperator(sUSDC, SHADOW_VAULT, "sUSDC -> ShadowVault");
        _verifyOperator(sUSDC, YIELD_VAULT, "sUSDC -> YieldVault");
        _verifyOperator(sBTC, SHADOW_TRANSFER, "sBTC -> ShadowTransfer");
        _verifyOperator(sBTC, SHADOW_SWAP, "sBTC -> ShadowSwap");
        _verifyOperator(sBTC, SHADOW_VAULT, "sBTC -> ShadowVault");
        _verifyOperator(sBTC, YIELD_VAULT, "sBTC -> YieldVault");
        console.log("[PASS] All 12 operator authorizations verified");
        console.log("");

        // ─── Test 7: ShadowYieldVault — Vault Config ────────────
        console.log("--- Test 7: ShadowYieldVault Configuration ---");
        _verifyYieldVault(sUSDC, 500, "sUSDC");
        _verifyYieldVault(sETH, 300, "sETH");
        _verifyYieldVault(sBTC, 200, "sBTC");
        console.log("[PASS] All 3 yield vaults configured correctly");
        console.log("");

        // ─── Test 8: Compliance Proof ────────────────────────────
        console.log("--- Test 8: Compliance Proof ---");
        console.log("Calling proveBalanceAbove(100e18) on sUSDC...");
        EncryptedERC20(sUSDC).proveBalanceAbove(100e18);
        console.log("[PASS] Compliance proof submitted (FHE comparison queued)");
        console.log("");

        // ─── Test 9: ShadowXChain — Quote + Relay ───────────────
        console.log("--- Test 9: ShadowXChain Proof Relay ---");
        MessagingFee memory fee = ShadowXChain(XCHAIN).quoteProof(
            ARB_EID, deployer, sUSDC, 100e18, true
        );
        console.log("LayerZero fee (wei):", fee.nativeFee);
        require(fee.nativeFee > 0, "Fee should be non-zero");

        ShadowXChain(XCHAIN).sendProof{value: fee.nativeFee}(
            ARB_EID, deployer, sUSDC, 100e18, true
        );
        console.log("[PASS] Proof relayed via LayerZero");
        console.log("");

        // ─── Test 10: ShadowXChainReceiver — Query ──────────────
        console.log("--- Test 10: ShadowXChainReceiver ---");
        uint256 proofCount = ShadowXChainReceiver(XCHAIN_RECEIVER).getProofCount();
        console.log("Total proofs received:", proofCount);
        uint256 transferCount = ShadowXChainReceiver(XCHAIN_RECEIVER).getTransferCount();
        console.log("Total transfer notifications:", transferCount);
        console.log("[PASS] XChainReceiver accessible");

        vm.stopBroadcast();
        console.log("");
        console.log("========================================");
        console.log("  ALL 10 ON-CHAIN TESTS PASSED");
        console.log("========================================");
    }

    function _verifyToken(address token, string memory symbol, string memory name) internal view {
        string memory actualSymbol = EncryptedERC20(token).symbol();
        string memory actualName = EncryptedERC20(token).name();
        require(
            keccak256(bytes(actualSymbol)) == keccak256(bytes(symbol)),
            string.concat("Symbol mismatch for ", symbol)
        );
        require(
            keccak256(bytes(actualName)) == keccak256(bytes(name)),
            string.concat("Name mismatch for ", name)
        );
        console.log("  %s at %s - OK", symbol, token);
    }

    function _verifyPool(address tokenA, address tokenB, string memory label) internal view {
        (address t0, address t1) = tokenA < tokenB ? (tokenA, tokenB) : (tokenB, tokenA);
        bytes32 poolId = keccak256(abi.encodePacked(t0, t1));
        (address pA, address pB,,,,bool initialized) = ShadowSwap(SHADOW_SWAP).pools(poolId);
        require(initialized, string.concat("Pool missing: ", label));
        console.log("  %s pool exists - OK", label);
    }

    function _verifyOperator(address token, address operator, string memory label) internal view {
        bool isOp = EncryptedERC20(token).authorizedOperators(operator);
        require(isOp, string.concat("Not operator: ", label));
    }

    function _verifyYieldVault(address token, uint256 expectedBps, string memory label) internal view {
        (bool active, uint256 yieldBps,) = ShadowYieldVault(YIELD_VAULT).vaults(token);
        require(active, string.concat("Vault not active: ", label));
        require(yieldBps == expectedBps, string.concat("Wrong BPS for ", label));
        console.log("  %s vault: %d bps, active - OK", label, yieldBps);
    }
}
