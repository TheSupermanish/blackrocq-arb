// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {ShadowCreditScore} from "../src/ShadowCreditScore.sol";
import {DeFiPassport} from "../src/DeFiPassport.sol";
import {ShadowLend} from "../src/ShadowLend.sol";
import {AirdropVault} from "../src/AirdropVault.sol";
import {MockERC20} from "../src/MockERC20.sol";
import {MessagingFee} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";

/// @notice Full deployment of the Cross-Chain Credit System.
///         Run in 4 steps:
///
///   Step 1 (Arb Sepolia):  forge script DeployCreditSystem --sig "deployArb()" --rpc-url $ARB_RPC --broadcast
///   Step 2 (Base Sepolia): forge script DeployCreditSystem --sig "deployBase()" --rpc-url https://sepolia.base.org --broadcast
///   Step 3 (Arb Sepolia):  PASSPORT=<addr> forge script DeployCreditSystem --sig "wireArbSide()" --rpc-url $ARB_RPC --broadcast
///   Step 4 (Base Sepolia): CREDIT_SCORE=<addr> forge script DeployCreditSystem --sig "wireBaseSide()" --rpc-url https://sepolia.base.org --broadcast
///   Step 5 (Arb Sepolia):  forge script DeployCreditSystem --sig "testRelay()" --rpc-url $ARB_RPC --broadcast
///   Step 6 (Base Sepolia): forge script DeployCreditSystem --sig "testBorrowAndClaim()" --rpc-url https://sepolia.base.org --broadcast
contract DeployCreditSystem is Script {
    // LayerZero V2 Endpoint (same on all chains)
    address constant LZ_ENDPOINT = 0x6EDCE65403992e310A62460808c4b910D972f10f;

    // Chain EIDs
    uint32 constant ARB_EID  = 40231;
    uint32 constant BASE_EID = 40245;

    // Arb Sepolia token addresses
    address constant sETH  = 0xEF11EdACdd8F4C954B66A524C4Fa779Ec144CAd8;
    address constant sUSDC = 0x9f3851cA8ED5C88ac600a794D356373Ff5c6e15F;
    address constant sBTC  = 0x64584526d31F8fAFBAD7CBBa93B892c0C45a03cf;

    function _pk() internal returns (uint256) {
        uint256 pk = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (pk == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            pk = vm.parseUint(string.concat("0x", pkStr));
        }
        return pk;
    }

    // ═══════════════════════════════════════════════════════════════════
    // Step 1: Deploy ShadowCreditScore on Arbitrum Sepolia
    // ═══════════════════════════════════════════════════════════════════
    function deployArb() external {
        uint256 pk = _pk();
        address deployer = vm.addr(pk);
        vm.startBroadcast(pk);

        console.log("=== Deploying ShadowCreditScore on Arb Sepolia ===");
        ShadowCreditScore cs = new ShadowCreditScore(
            LZ_ENDPOINT, deployer, sETH, sUSDC, sBTC
        );
        console.log("ShadowCreditScore:", address(cs));

        vm.stopBroadcast();
    }

    // ═══════════════════════════════════════════════════════════════════
    // Step 2: Deploy DeFiPassport + ShadowLend + AirdropVault on Base
    // ═══════════════════════════════════════════════════════════════════
    function deployBase() external {
        uint256 pk = _pk();
        address deployer = vm.addr(pk);
        vm.startBroadcast(pk);

        console.log("=== Deploying Credit System on Base Sepolia ===");

        // 1. DeFi Passport (LZ receiver)
        DeFiPassport passport = new DeFiPassport(LZ_ENDPOINT, deployer);
        console.log("DeFiPassport:", address(passport));

        // 2. CREDIT token (for loans + airdrops)
        MockERC20 credit = new MockERC20("Blackrocq Credit", "CREDIT", 18);
        console.log("CREDIT token:", address(credit));

        // 3. ShadowLend
        ShadowLend lend = new ShadowLend(address(passport), address(credit));
        console.log("ShadowLend:", address(lend));

        // 4. AirdropVault
        AirdropVault airdrop = new AirdropVault(address(passport), address(credit));
        console.log("AirdropVault:", address(airdrop));

        // 5. Fund contracts with CREDIT tokens
        credit.mint(address(lend), 1_000_000 ether);
        credit.mint(address(airdrop), 100_000 ether);
        console.log("Funded ShadowLend with 1M CREDIT");
        console.log("Funded AirdropVault with 100k CREDIT");

        vm.stopBroadcast();
    }

    // ═══════════════════════════════════════════════════════════════════
    // Step 3: Wire Arb side — set DeFiPassport as peer
    // ═══════════════════════════════════════════════════════════════════
    function wireArbSide() external {
        uint256 pk = _pk();
        address creditScore = vm.envAddress("CREDIT_SCORE");
        address passport = vm.envAddress("PASSPORT");
        vm.startBroadcast(pk);

        console.log("Setting peer: CreditScore -> DeFiPassport (Base)");
        ShadowCreditScore(creditScore).setPeer(
            BASE_EID,
            bytes32(uint256(uint160(passport)))
        );
        console.log("Done!");

        vm.stopBroadcast();
    }

    // ═══════════════════════════════════════════════════════════════════
    // Step 4: Wire Base side — set ShadowCreditScore as peer
    // ═══════════════════════════════════════════════════════════════════
    function wireBaseSide() external {
        uint256 pk = _pk();
        address creditScore = vm.envAddress("CREDIT_SCORE");
        address passport = vm.envAddress("PASSPORT");
        vm.startBroadcast(pk);

        console.log("Setting peer: DeFiPassport -> CreditScore (Arb)");
        DeFiPassport(passport).setPeer(
            ARB_EID,
            bytes32(uint256(uint160(creditScore)))
        );
        console.log("Done!");

        vm.stopBroadcast();
    }

    // ═══════════════════════════════════════════════════════════════════
    // Step 5: Test — relay a Gold tier from Arb to Base (owner direct)
    // ═══════════════════════════════════════════════════════════════════
    function testRelay() external {
        uint256 pk = _pk();
        address deployer = vm.addr(pk);
        address creditScore = vm.envAddress("CREDIT_SCORE");
        vm.startBroadcast(pk);

        console.log("=== Relaying GOLD tier to Base Sepolia ===");

        MessagingFee memory fee = ShadowCreditScore(creditScore).quoteCreditTier(
            BASE_EID, deployer, 3
        );
        console.log("LZ fee (wei):", fee.nativeFee);

        ShadowCreditScore(creditScore).directRelay{value: fee.nativeFee}(
            BASE_EID, deployer, 3 // GOLD
        );
        console.log("GOLD tier relayed to Base Sepolia!");

        vm.stopBroadcast();
    }

    // ═══════════════════════════════════════════════════════════════════
    // Step 6: Test — borrow + claim on Base (after LZ delivers the tier)
    // ═══════════════════════════════════════════════════════════════════
    function testBorrowAndClaim() external {
        uint256 pk = _pk();
        address deployer = vm.addr(pk);
        address lend = vm.envAddress("SHADOW_LEND");
        address airdrop = vm.envAddress("AIRDROP_VAULT");
        address passport = vm.envAddress("PASSPORT");
        vm.startBroadcast(pk);

        // Check passport
        (uint8 tier,,,,, bool verified) = DeFiPassport(passport).getProfile(deployer);
        console.log("Passport tier:", tier);
        console.log("Verified:", verified);
        require(verified, "Passport not yet verified - wait for LZ relay");

        // Borrow 5000 CREDIT (Gold limit is 10k)
        console.log("Borrowing 5000 CREDIT...");
        ShadowLend(lend).borrow(5000 ether);
        console.log("[PASS] Borrowed 5000 CREDIT");

        // Claim airdrop (Gold = 500 CREDIT)
        console.log("Claiming airdrop...");
        AirdropVault(airdrop).claim();
        console.log("[PASS] Claimed airdrop");

        vm.stopBroadcast();
    }
}
