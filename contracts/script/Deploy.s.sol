// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {EncryptedERC20} from "../src/EncryptedERC20.sol";
import {ShadowTransfer} from "../src/ShadowTransfer.sol";
import {ShadowSwap} from "../src/ShadowSwap.sol";
import {MockERC20} from "../src/MockERC20.sol";
import {ShadowVault} from "../src/ShadowVault.sol";
import {ShadowYieldVault} from "../src/ShadowYieldVault.sol";
import {ShadowXChain} from "../src/ShadowXChain.sol";
import {ShadowXChainReceiver} from "../src/ShadowXChainReceiver.sol";

contract Deploy is Script {
    // LayerZero V2 EndpointV2 on Arbitrum Sepolia
    address constant LZ_ENDPOINT = 0x6EDCE65403992e310A62460808c4b910D972f10f;
    uint32 constant ARB_EID = 40231;

    function run() external {
        uint256 deployerPrivateKey = vm.envOr("DEPLOYER_PRIVATE_KEY", uint256(0));
        if (deployerPrivateKey == 0) {
            string memory pkStr = vm.envString("PRIVATE_KEY");
            deployerPrivateKey = vm.parseUint(string.concat("0x", pkStr));
        }
        address deployer = vm.addr(deployerPrivateKey);
        vm.startBroadcast(deployerPrivateKey);

        // ─── Phase 1: Encrypted tokens ──────────────────────────
        address sETH = address(new EncryptedERC20("Shadow ETH", "sETH"));
        address sUSDC = address(new EncryptedERC20("Shadow USDC", "sUSDC"));
        address sBTC = address(new EncryptedERC20("Shadow BTC", "sBTC"));
        console.log("sETH:", sETH);
        console.log("sUSDC:", sUSDC);
        console.log("sBTC:", sBTC);

        // ─── Phase 2: Transfer + Swap ───────────────────────────
        address xfer = address(new ShadowTransfer());
        address swap = address(new ShadowSwap());
        console.log("ShadowTransfer:", xfer);
        console.log("ShadowSwap:", swap);

        _authorizeOperators(sETH, sUSDC, sBTC, xfer, swap);
        _createPools(ShadowSwap(swap), sETH, sUSDC, sBTC);

        // ─── Phase 3: Mock tokens + Vault ───────────────────────
        address mUSDC = address(new MockERC20("Mock USDC", "mUSDC", 18));
        address mWETH = address(new MockERC20("Mock WETH", "mWETH", 18));
        address mWBTC = address(new MockERC20("Mock WBTC", "mWBTC", 18));
        console.log("mUSDC:", mUSDC);
        console.log("mWETH:", mWETH);
        console.log("mWBTC:", mWBTC);

        address vault = address(new ShadowVault());
        console.log("ShadowVault:", vault);
        _setupVault(ShadowVault(vault), sETH, sUSDC, sBTC, mWETH, mUSDC, mWBTC);

        // ─── Phase 4: Yield Vault ───────────────────────────────
        address yv = _deployYieldVault(sETH, sUSDC, sBTC);
        console.log("ShadowYieldVault:", yv);

        // ─── Phase 5: XChain ────────────────────────────────────
        _deployXChain(deployer);

        vm.stopBroadcast();
    }

    function _authorizeOperators(
        address sETH, address sUSDC, address sBTC,
        address xfer, address swap
    ) internal {
        EncryptedERC20(sETH).setOperator(xfer, true);
        EncryptedERC20(sETH).setOperator(swap, true);
        EncryptedERC20(sUSDC).setOperator(xfer, true);
        EncryptedERC20(sUSDC).setOperator(swap, true);
        EncryptedERC20(sBTC).setOperator(xfer, true);
        EncryptedERC20(sBTC).setOperator(swap, true);
    }

    function _createPools(ShadowSwap swap, address sETH, address sUSDC, address sBTC) internal {
        swap.createPool(sETH, sUSDC);
        swap.createPool(sBTC, sUSDC);
        swap.createPool(sETH, sBTC);
        console.log("Pools created: ETH/USDC, BTC/USDC, ETH/BTC");
    }

    function _setupVault(
        ShadowVault vault,
        address sETH, address sUSDC, address sBTC,
        address mWETH, address mUSDC, address mWBTC
    ) internal {
        vault.registerToken(sUSDC, mUSDC);
        vault.registerToken(sETH, mWETH);
        vault.registerToken(sBTC, mWBTC);
        EncryptedERC20(sETH).setOperator(address(vault), true);
        EncryptedERC20(sUSDC).setOperator(address(vault), true);
        EncryptedERC20(sBTC).setOperator(address(vault), true);
    }

    function _deployYieldVault(address sETH, address sUSDC, address sBTC) internal returns (address) {
        ShadowYieldVault yv = new ShadowYieldVault();
        EncryptedERC20(sETH).setOperator(address(yv), true);
        EncryptedERC20(sUSDC).setOperator(address(yv), true);
        EncryptedERC20(sBTC).setOperator(address(yv), true);
        yv.configureVault(sUSDC, 500);  // 5% APY
        yv.configureVault(sETH, 300);   // 3% APY
        yv.configureVault(sBTC, 200);   // 2% APY
        console.log("Yield vaults: sUSDC 5%, sETH 3%, sBTC 2%");
        return address(yv);
    }

    function _deployXChain(address owner) internal {
        ShadowXChain xchain = new ShadowXChain(LZ_ENDPOINT, owner);
        console.log("ShadowXChain:", address(xchain));

        ShadowXChainReceiver receiver = new ShadowXChainReceiver(LZ_ENDPOINT, owner);
        console.log("ShadowXChainReceiver:", address(receiver));

        xchain.setPeer(ARB_EID, bytes32(uint256(uint160(address(receiver)))));
        receiver.setPeer(ARB_EID, bytes32(uint256(uint160(address(xchain)))));
        console.log("XChain peers wired");
    }
}
