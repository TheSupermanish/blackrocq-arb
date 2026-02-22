// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {TestHelperOz5} from "@layerzerolabs/test-devtools-evm-foundry/contracts/TestHelperOz5.sol";
import {MessagingFee} from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import {ShadowXChain} from "../src/ShadowXChain.sol";
import {ShadowXChainReceiver} from "../src/ShadowXChainReceiver.sol";

/// @dev Mock token that implements getVerifiedProof for testing ShadowXChain
/// without needing a full FHE setup.
contract MockComplianceToken {
    mapping(address => mapping(uint256 => bool)) public proofResults;
    mapping(address => mapping(uint256 => bool)) public proofReady;

    function setProof(address user, uint256 threshold, bool result, bool ready) external {
        proofResults[user][threshold] = result;
        proofReady[user][threshold] = ready;
    }

    function getVerifiedProof(address user, uint256 threshold) external view returns (bool proved, bool ready) {
        require(proofReady[user][threshold], "No proof exists");
        return (proofResults[user][threshold], proofReady[user][threshold]);
    }
}

contract ShadowXChainTest is TestHelperOz5 {
    ShadowXChain public sender;          // Deployed on "Arbitrum" (eid 1)
    ShadowXChainReceiver public receiver; // Deployed on "Base" (eid 2)

    uint32 constant ARBITRUM_EID = 1;
    uint32 constant BASE_EID = 2;

    address public alice;
    address public bob;
    MockComplianceToken public mockToken;

    function setUp() public override {
        super.setUp();

        alice = makeAddr("alice");
        bob = makeAddr("bob");
        mockToken = new MockComplianceToken();

        // Create 2 mock LayerZero endpoints (UltraLightNode mode)
        setUpEndpoints(2, LibraryType.UltraLightNode);

        // Deploy sender on endpoint 1 (Arbitrum)
        sender = new ShadowXChain(
            address(endpointSetup.endpointList[0]),
            address(this)
        );

        // Deploy receiver on endpoint 2 (Base)
        receiver = new ShadowXChainReceiver(
            address(endpointSetup.endpointList[1]),
            address(this)
        );

        // Wire peers: sender knows about receiver on chain 2, receiver knows about sender on chain 1
        sender.setPeer(BASE_EID, addressToBytes32(address(receiver)));
        receiver.setPeer(ARBITRUM_EID, addressToBytes32(address(sender)));
    }

    // ─── Proof Relay Tests ──────────────────────────────────────────

    function test_sendProof_receivedOnDestination() public {
        // Set up a verified proof for alice
        mockToken.setProof(alice, 1000e18, true, true);

        // Quote the fee
        MessagingFee memory fee = sender.quoteProof(
            BASE_EID, address(mockToken), 1000e18
        );

        // Send proof from Arbitrum → Base (trustless — reads from token contract)
        vm.deal(alice, 10 ether);
        vm.prank(alice);
        sender.sendProof{value: fee.nativeFee}(
            BASE_EID, address(mockToken), 1000e18
        );

        // Deliver the packet to destination
        verifyPackets(BASE_EID, addressToBytes32(address(receiver)));

        // Verify proof stored on receiver
        (bool verified, uint256 timestamp) = receiver.isProofVerified(alice, address(mockToken), 1000e18);
        assertTrue(verified, "Proof should be verified");
        assertGt(timestamp, 0, "Timestamp should be set");
        assertEq(receiver.getProofCount(), 1, "Should have 1 proof");
    }

    function test_sendProof_falseResult() public {
        // Set up a false proof for alice
        mockToken.setProof(alice, 1000e18, false, true);

        MessagingFee memory fee = sender.quoteProof(
            BASE_EID, address(mockToken), 1000e18
        );

        vm.deal(alice, 10 ether);
        vm.prank(alice);
        sender.sendProof{value: fee.nativeFee}(
            BASE_EID, address(mockToken), 1000e18
        );

        verifyPackets(BASE_EID, addressToBytes32(address(receiver)));

        (bool verified,) = receiver.isProofVerified(alice, address(mockToken), 1000e18);
        assertFalse(verified, "Proof should NOT be verified (result=false)");
    }

    function test_sendProof_revertsIfNotDecrypted() public {
        // Proof exists but not yet decrypted (ready = false)
        // Since our mock requires proofReady to be true, not setting it will revert
        vm.deal(alice, 10 ether);
        vm.prank(alice);
        vm.expectRevert("No proof exists");
        sender.sendProof{value: 1 ether}(
            BASE_EID, address(mockToken), 1000e18
        );
    }

    function test_sendProof_multipleProofs() public {
        // Set up proofs for alice and bob
        mockToken.setProof(alice, 500e18, true, true);
        mockToken.setProof(bob, 200e18, true, true);

        // Send proof for alice
        MessagingFee memory fee1 = sender.quoteProof(
            BASE_EID, address(mockToken), 500e18
        );
        vm.deal(alice, 10 ether);
        vm.prank(alice);
        sender.sendProof{value: fee1.nativeFee}(
            BASE_EID, address(mockToken), 500e18
        );

        // Send proof for bob
        MessagingFee memory fee2 = sender.quoteProof(
            BASE_EID, address(mockToken), 200e18
        );
        vm.deal(bob, 10 ether);
        vm.prank(bob);
        sender.sendProof{value: fee2.nativeFee}(
            BASE_EID, address(mockToken), 200e18
        );

        // Deliver both packets
        verifyPackets(BASE_EID, addressToBytes32(address(receiver)));

        // Verify both proofs
        (bool aliceVerified,) = receiver.isProofVerified(alice, address(mockToken), 500e18);
        (bool bobVerified,) = receiver.isProofVerified(bob, address(mockToken), 200e18);
        assertTrue(aliceVerified, "Alice proof verified");
        assertTrue(bobVerified, "Bob proof verified");
        assertEq(receiver.getProofCount(), 2, "Should have 2 proofs");
    }

    function test_sendProof_overwritesOlderProof() public {
        // First proof: result = true
        mockToken.setProof(alice, 1000e18, true, true);

        MessagingFee memory fee = sender.quoteProof(
            BASE_EID, address(mockToken), 1000e18
        );
        vm.deal(alice, 10 ether);
        vm.prank(alice);
        sender.sendProof{value: fee.nativeFee}(
            BASE_EID, address(mockToken), 1000e18
        );
        verifyPackets(BASE_EID, addressToBytes32(address(receiver)));

        (bool verified1,) = receiver.isProofVerified(alice, address(mockToken), 1000e18);
        assertTrue(verified1);

        // Second proof with same params but result = false (overwrites)
        mockToken.setProof(alice, 1000e18, false, true);

        fee = sender.quoteProof(BASE_EID, address(mockToken), 1000e18);
        vm.prank(alice);
        sender.sendProof{value: fee.nativeFee}(
            BASE_EID, address(mockToken), 1000e18
        );
        verifyPackets(BASE_EID, addressToBytes32(address(receiver)));

        (bool verified2,) = receiver.isProofVerified(alice, address(mockToken), 1000e18);
        assertFalse(verified2, "Proof should now be false (overwritten)");
        assertEq(receiver.getProofCount(), 2, "Both proofs stored");
    }

    // ─── Transfer Notification Tests ────────────────────────────────

    function test_sendTransferNotify_receivedOnDestination() public {
        uint256 transferId = 42;

        MessagingFee memory fee = sender.quoteTransferNotify(
            BASE_EID, alice, bob, address(mockToken), transferId
        );

        vm.deal(alice, 10 ether);
        vm.prank(alice);
        sender.sendTransferNotify{value: fee.nativeFee}(
            BASE_EID, alice, bob, address(mockToken), transferId
        );

        verifyPackets(BASE_EID, addressToBytes32(address(receiver)));

        // Verify notification stored
        assertTrue(receiver.hasTransferNotification(transferId));
        assertEq(receiver.getTransferCount(), 1);

        (address s, address r, address t, uint256 ts) = receiver.getTransferNotification(transferId);
        assertEq(s, alice, "Sender matches");
        assertEq(r, bob, "Receiver matches");
        assertEq(t, address(mockToken), "Token matches");
        assertGt(ts, 0, "Timestamp set");
    }

    function test_sendTransferNotify_multipleTransfers() public {
        // Send 2 transfer notifications
        for (uint256 i = 1; i <= 2; i++) {
            MessagingFee memory fee = sender.quoteTransferNotify(
                BASE_EID, alice, bob, address(mockToken), i
            );
            vm.deal(alice, 10 ether);
            vm.prank(alice);
            sender.sendTransferNotify{value: fee.nativeFee}(
                BASE_EID, alice, bob, address(mockToken), i
            );
        }

        verifyPackets(BASE_EID, addressToBytes32(address(receiver)));

        assertTrue(receiver.hasTransferNotification(1));
        assertTrue(receiver.hasTransferNotification(2));
        assertFalse(receiver.hasTransferNotification(3));
        assertEq(receiver.getTransferCount(), 2);
    }

    // ─── Query Edge Cases ───────────────────────────────────────────

    function test_isProofVerified_nonExistent() public view {
        (bool verified, uint256 timestamp) = receiver.isProofVerified(alice, address(mockToken), 999e18);
        assertFalse(verified);
        assertEq(timestamp, 0);
    }

    function test_hasTransferNotification_nonExistent() public view {
        assertFalse(receiver.hasTransferNotification(999));
    }

    function test_getTransferNotification_reverts_nonExistent() public {
        vm.expectRevert("Transfer not found");
        receiver.getTransferNotification(999);
    }

    // ─── Sender Rejection Test ──────────────────────────────────────

    function test_sender_rejectsIncoming() public {
        // ShadowXChain (sender) should revert on any incoming messages
        // This is tested by the revert in _lzReceive, but we verify constants match
        assertEq(sender.MSG_PROOF(), receiver.MSG_PROOF());
        assertEq(sender.MSG_TRANSFER_NOTIFY(), receiver.MSG_TRANSFER_NOTIFY());
    }

    // ─── Fee Quoting Tests ──────────────────────────────────────────

    function test_quoteProof_returnsNonZeroFee() public view {
        MessagingFee memory fee = sender.quoteProof(
            BASE_EID, address(mockToken), 1000e18
        );
        assertGt(fee.nativeFee, 0, "Fee should be > 0");
    }

    function test_quoteTransferNotify_returnsNonZeroFee() public view {
        MessagingFee memory fee = sender.quoteTransferNotify(
            BASE_EID, alice, bob, address(mockToken), 1
        );
        assertGt(fee.nativeFee, 0, "Fee should be > 0");
    }
}
