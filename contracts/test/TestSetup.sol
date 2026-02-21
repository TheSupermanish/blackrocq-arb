// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {CoFheTest} from "@fhenixprotocol/cofhe-mock-contracts/CoFheTest.sol";
import {FHE, InEuint128, euint128} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";
import {ShadowTransfer} from "../src/ShadowTransfer.sol";
import {ShadowSwap} from "../src/ShadowSwap.sol";

abstract contract TestSetup is Test, CoFheTest {
    EncryptedERC20 public tokenA;
    EncryptedERC20 public tokenB;
    ShadowTransfer public shadowTransfer;
    ShadowSwap public shadowSwap;

    address public owner;
    address public alice;
    address public bob;
    address public charlie;

    function setUp() public virtual {
        owner = address(this);
        alice = makeAddr("alice");
        bob = makeAddr("bob");
        charlie = makeAddr("charlie");

        // Deploy tokens
        tokenA = new EncryptedERC20("Shadow ETH", "sETH");
        tokenB = new EncryptedERC20("Shadow USDC", "sUSDC");

        // Deploy protocols
        shadowTransfer = new ShadowTransfer();
        shadowSwap = new ShadowSwap();

        // Authorize operators
        tokenA.setOperator(address(shadowTransfer), true);
        tokenA.setOperator(address(shadowSwap), true);
        tokenB.setOperator(address(shadowTransfer), true);
        tokenB.setOperator(address(shadowSwap), true);
    }

    function _mintTokens(EncryptedERC20 token, address to, uint128 amount) internal {
        InEuint128 memory enc = createInEuint128(amount, address(this));
        token.mint(to, enc);
    }
}
