// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "forge-std/Script.sol";
import "../src/MockERC20.sol";
import "../src/ShadowVault.sol";
import "../src/ShadowYieldVault.sol";
import "../src/ShadowXChain.sol";
import "../src/ShadowXChainReceiver.sol";

contract DeployRemaining is Script {
    address constant LZ_ENDPOINT = 0x6EDCE65403992e310A62460808c4b910D972f10f;
    uint32 constant ARB_EID = 40231;

    function run() external {
        uint256 pk = vm.envOr("PRIVATE_KEY", uint256(0));
        if (pk == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            pk = vm.parseUint(string.concat("0x", pkStr));
        }
        address owner = vm.addr(pk);
        vm.startBroadcast(pk);

        // Existing deployed tokens
        address sETH = 0xfa5899EDccB7F581D2f4233639bb7A57B62ea1A9;
        address sUSDC = 0xfad812440813460fbBFAfd9d6359f55E8ab79F88;
        address sBTC = 0xAD41c65e91d935A8752b5ff2EB15DD73bB2C9565;
        address vault_addr = 0x3F7b8b3EF7350AA5342cE1515257d93978b0740C; // placeholder

        // Deploy mock tokens
        MockERC20 mUSDC = new MockERC20("Mock USDC", "mUSDC", 18);
        MockERC20 mWETH = new MockERC20("Mock WETH", "mWETH", 18);
        MockERC20 mWBTC = new MockERC20("Mock WBTC", "mWBTC", 18);
        console.log("mUSDC:", address(mUSDC));
        console.log("mWETH:", address(mWETH));
        console.log("mWBTC:", address(mWBTC));

        // Deploy ShadowVault
        ShadowVault vault = new ShadowVault();
        vault.registerToken(sUSDC, address(mUSDC));
        vault.registerToken(sETH, address(mWETH));
        vault.registerToken(sBTC, address(mWBTC));
        console.log("ShadowVault:", address(vault));

        // Set vault as operator on encrypted tokens
        EncryptedERC20(sETH).setOperator(address(vault), true);
        EncryptedERC20(sUSDC).setOperator(address(vault), true);
        EncryptedERC20(sBTC).setOperator(address(vault), true);

        // Deploy ShadowYieldVault
        ShadowYieldVault yieldVault = new ShadowYieldVault();
        yieldVault.configureVault(sETH, 300);
        yieldVault.configureVault(sUSDC, 500);
        yieldVault.configureVault(sBTC, 200);
        console.log("ShadowYieldVault:", address(yieldVault));

        // Set yield vault as operator on encrypted tokens
        EncryptedERC20(sETH).setOperator(address(yieldVault), true);
        EncryptedERC20(sUSDC).setOperator(address(yieldVault), true);
        EncryptedERC20(sBTC).setOperator(address(yieldVault), true);

        // Deploy XChain
        ShadowXChain xchain = new ShadowXChain(LZ_ENDPOINT, owner);
        console.log("ShadowXChain:", address(xchain));

        ShadowXChainReceiver receiver = new ShadowXChainReceiver(LZ_ENDPOINT, owner);
        console.log("ShadowXChainReceiver:", address(receiver));

        // Wire peers
        xchain.setPeer(ARB_EID, bytes32(uint256(uint160(address(receiver)))));
        receiver.setPeer(ARB_EID, bytes32(uint256(uint160(address(xchain)))));

        vm.stopBroadcast();
    }
}
