// SPDX-License-Identifier: LZBL-1.2
pragma solidity >=0.7.0;

/// @dev Minimal stub of the LayerZero V1 interface used by DVNMock in test helpers.
interface ILayerZeroUltraLightNodeV2 {
    function withdrawNative(address payable _to, uint256 _amount) external;
    function updateHash(uint16 _srcChainId, bytes32 _lookupHash, uint256 _confirmations, bytes32 _blockData) external;
}
