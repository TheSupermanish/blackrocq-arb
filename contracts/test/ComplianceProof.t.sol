// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {CoFheTest} from "@fhenixprotocol/cofhe-mock-contracts/CoFheTest.sol";
import {FHE, InEuint128, euint128, ebool} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";

contract ComplianceProofTest is Test, CoFheTest {
    EncryptedERC20 public sUSDC;

    address public owner;
    address public alice;

    function setUp() public {
        owner = address(this);
        alice = makeAddr("alice");

        sUSDC = new EncryptedERC20("Shadow USDC", "sUSDC");
    }

    function _mintTokens(address to, uint128 amount) internal {
        InEuint128 memory enc = createInEuint128(amount, owner);
        sUSDC.mint(to, enc);
    }

    function test_proveBalanceAboveTrue() public {
        _mintTokens(alice, 10_000e18);

        vm.prank(alice);
        ebool proof = sUSDC.proveBalanceAbove(5_000e18);

        // balance(10000) >= threshold(5000) = true
        assertTrue(ebool.unwrap(proof) != 0, "Proof handle should be non-zero");
        assertHashValue(proof, true);
    }

    function test_proveBalanceAboveFalse() public {
        _mintTokens(alice, 1_000e18);

        vm.prank(alice);
        ebool proof = sUSDC.proveBalanceAbove(5_000e18);

        // balance(1000) >= threshold(5000) = false
        assertTrue(ebool.unwrap(proof) != 0, "Proof handle should be non-zero");
        assertHashValue(proof, false);
    }

    function test_proveBalanceAboveExact() public {
        _mintTokens(alice, 5_000e18);

        vm.prank(alice);
        ebool proof = sUSDC.proveBalanceAbove(5_000e18);

        // balance(5000) >= threshold(5000) = true
        assertHashValue(proof, true);
    }

    function test_proveBalanceAboveZeroBalance() public {
        vm.prank(alice);
        ebool proof = sUSDC.proveBalanceAbove(1e18);

        // balance(0) >= threshold(1) = false
        assertHashValue(proof, false);
    }

    function test_proveBalanceAboveZeroThreshold() public {
        _mintTokens(alice, 100e18);

        vm.prank(alice);
        ebool proof = sUSDC.proveBalanceAbove(0);

        // balance(100) >= threshold(0) = true
        assertHashValue(proof, true);
    }

    function test_proofPrivacyPreserved() public {
        // Two users with different balances both prove above 1000
        // Observer only sees "true" for both — can't distinguish 2k from 50k
        _mintTokens(alice, 2_000e18);
        address bob = makeAddr("bob");
        _mintTokens(bob, 50_000e18);

        vm.prank(alice);
        ebool proofAlice = sUSDC.proveBalanceAbove(1_000e18);

        vm.prank(bob);
        ebool proofBob = sUSDC.proveBalanceAbove(1_000e18);

        // Both true, but balances are very different — privacy preserved
        assertHashValue(proofAlice, true);
        assertHashValue(proofBob, true);
    }

    // ─── Trustless Verification (getVerifiedProof) ────────────────

    function test_getVerifiedProofTrue() public {
        _mintTokens(alice, 10_000e18);

        vm.prank(alice);
        sUSDC.proveBalanceAbove(5_000e18);

        // Advance time for mock decryption to complete
        vm.warp(block.timestamp + 11);

        // Anyone can verify — trustless
        (bool proved, bool ready) = sUSDC.getVerifiedProof(alice, 5_000e18);
        assertTrue(ready, "Proof should be ready");
        assertTrue(proved, "Proof should be true");
    }

    function test_getVerifiedProofFalse() public {
        _mintTokens(alice, 1_000e18);

        vm.prank(alice);
        sUSDC.proveBalanceAbove(5_000e18);

        vm.warp(block.timestamp + 11);

        (bool proved, bool ready) = sUSDC.getVerifiedProof(alice, 5_000e18);
        assertTrue(ready, "Proof should be ready");
        assertFalse(proved, "Proof should be false");
    }

    function test_getVerifiedProof_revertsIfNoProof() public {
        vm.expectRevert("No proof exists");
        sUSDC.getVerifiedProof(alice, 1_000e18);
    }

    function test_getVerifiedProof_thirdPartyCanVerify() public {
        _mintTokens(alice, 10_000e18);

        vm.prank(alice);
        sUSDC.proveBalanceAbove(5_000e18);

        vm.warp(block.timestamp + 11);

        // Bob (third party) can verify Alice's proof without knowing her balance
        address bob = makeAddr("bob");
        vm.prank(bob);
        (bool proved, bool ready) = sUSDC.getVerifiedProof(alice, 5_000e18);
        assertTrue(ready && proved, "Third party should verify proof");
    }

    function test_getVerifiedProof_overwritesPreviousProof() public {
        _mintTokens(alice, 10_000e18);

        // First proof: true (10k >= 5k)
        vm.prank(alice);
        sUSDC.proveBalanceAbove(5_000e18);

        vm.warp(block.timestamp + 11);

        (bool proved1,) = sUSDC.getVerifiedProof(alice, 5_000e18);
        assertTrue(proved1);

        // Second proof with different threshold: 10k < 20k = false
        vm.prank(alice);
        sUSDC.proveBalanceAbove(20_000e18);

        vm.warp(block.timestamp + 11);

        (bool proved2,) = sUSDC.getVerifiedProof(alice, 20_000e18);
        assertFalse(proved2);
    }
}
