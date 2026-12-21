// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// Interface of the BSC testnet cUSDCMock deployment.
interface ISettlement {
    function confidentialTransfer(address to, euint64 amount) external returns (euint64);
    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64);
}

abstract contract ConfidentialThresholdEngine is ZamaMultiChainConfig {
    ISettlement public immutable asset;
    mapping(address => bytes32[]) private ledger;
    mapping(bytes32 => address) public ownerOf;
    event Created(bytes32 indexed id, address indexed owner);
    event Checked(bytes32 indexed id, uint64 mark);
    event AccessGranted(bytes32 indexed id, address indexed reader);
    error Unauthorized();
    error UnknownRecord();
    error InvalidInput();

    constructor(ISettlement token) {
        if (block.chainid != 31337 && block.chainid != 97) revert InvalidInput();
        if (address(token).code.length == 0) revert InvalidInput();
        asset = token;
    }
    modifier owned(bytes32 id) {
        if (ownerOf[id] != msg.sender) revert Unauthorized();
        _;
    }

    function records(address user) external view returns (bytes32[] memory) {
        return ledger[user];
    }

    function _register() internal returns (bytes32 id) {
        id = keccak256(abi.encode(address(this), msg.sender, ledger[msg.sender].length));
        ledger[msg.sender].push(id);
        ownerOf[id] = msg.sender;
        emit Created(id, msg.sender);
    }

    function _store(euint64 x, address user) internal returns (euint64) {
        FHE.allowThis(x);
        FHE.allow(x, user);
        return x;
    }

    function _input(externalEuint64 x, bytes calldata proof) internal returns (euint64) {
        if (proof.length == 0) revert InvalidInput();
        return FHE.fromExternal(x, proof);
    }

    function _hit(uint64 price, euint64 limit, bool falling) internal returns (ebool) {
        euint64 p = FHE.asEuint64(price);
        // Only the public side determines the comparison direction.
        return falling ? FHE.le(p, limit) : FHE.ge(p, limit);
    }

    function _when(ebool condition, euint64 amount) internal returns (euint64) {
        return FHE.select(condition, amount, FHE.asEuint64(0));
    }

    // The token may transfer encrypted zero for insufficient funds.
    function _pull(euint64 requested) internal returns (euint64) {
        FHE.allowTransient(requested, address(asset));
        return asset.confidentialTransferFrom(msg.sender, address(this), requested);
    }

    function _pay(address recipient, euint64 requested) internal returns (euint64) {
        FHE.allowTransient(requested, address(asset));
        return asset.confidentialTransfer(recipient, requested);
    }
}
