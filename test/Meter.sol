// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// The cleartext executor calls Foundry-only test metering hooks.
/// Anvil charges full gas and lacks the two hooks. Fail on every other selector.
contract Meter {
    function pauseGasMetering() external pure {}
    function resumeGasMetering() external pure {}
}
