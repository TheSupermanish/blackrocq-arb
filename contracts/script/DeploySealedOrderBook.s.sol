// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";
import {SealedOrderBook} from "../src/SealedOrderBook.sol";

/// @notice Deploy SealedOrderBook and authorize it on all encrypted tokens
contract DeploySealedOrderBook is Script {
    // Update these to match your latest deployed token addresses
    address constant sETH  = 0xfa5899EDccB7F581D2f4233639bb7A57B62ea1A9;
    address constant sUSDC = 0xfad812440813460fbBFAfd9d6359f55E8ab79F88;
    address constant sBTC  = 0xAD41c65e91d935A8752b5ff2EB15DD73bB2C9565;

    function run() external {
        uint256 deployerPrivateKey = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (deployerPrivateKey == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            deployerPrivateKey = vm.parseUint(string.concat("0x", pkStr));
        }
        vm.startBroadcast(deployerPrivateKey);

        // Deploy SealedOrderBook
        SealedOrderBook orderBook = new SealedOrderBook();
        console.log("SealedOrderBook deployed to:", address(orderBook));

        // Authorize as operator on all encrypted tokens
        EncryptedERC20(sETH).setOperator(address(orderBook), true);
        EncryptedERC20(sUSDC).setOperator(address(orderBook), true);
        EncryptedERC20(sBTC).setOperator(address(orderBook), true);
        console.log("SealedOrderBook authorized as operator on sETH, sUSDC, sBTC");

        vm.stopBroadcast();
    }
}
