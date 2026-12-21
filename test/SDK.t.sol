// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";

/// Prime a fresh local Anvil mirror before scripts/sdk-check.mjs.
contract SDKTest is TestFhevm {
    function testLocalInputs() public {
        vm.skip(block.chainid != 31337);
        (, bytes memory proof) = encryptUint64(1, address(this), address(0x31));
        assertGt(proof.length, 0);
    }
}
