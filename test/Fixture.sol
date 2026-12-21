// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {FhevmHCUMeter} from "@fhevm/forge/IFhevm.sol";
import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ISettlement} from "../src/ConfidentialThresholdEngine.sol";

/// Minimum test double for the settlement ABI. Insufficient balances move encrypted zero.
contract Cash is ISettlement, ZamaMultiChainConfig {
    mapping(address => euint64) public balance;
    mapping(address => address) public operator;
    uint256 public sends;

    function mint(address user, uint64 amount) external {
        save(user, FHE.asEuint64(amount));
    }

    function approve(address engine) external {
        operator[msg.sender] = engine;
    }

    function save(address user, euint64 value) private {
        balance[user] = value;
        FHE.allowThis(value);
        FHE.allow(value, user);
    }

    function confidentialTransferFrom(address from, address to, euint64 x) external returns (euint64) {
        require(operator[from] == msg.sender, "unauthorized");
        return move(from, to, x);
    }

    function confidentialTransfer(address to, euint64 x) external returns (euint64) {
        sends++;
        return move(msg.sender, to, x);
    }

    function move(address from, address to, euint64 x) private returns (euint64) {
        require(FHE.isAllowed(x, address(this)) && FHE.isSenderAllowed(x), "missing ACL");
        euint64 paid = FHE.select(FHE.ge(balance[from], x), x, FHE.asEuint64(0));
        save(from, FHE.sub(balance[from], paid));
        save(to, FHE.add(balance[to], paid));
        FHE.allow(paid, from);
        FHE.allow(paid, to);
        FHE.allowThis(paid);
        return paid;
    }
}

abstract contract Fixture is TestFhevm {
    Cash cash;
    Account alice;
    Account reader;

    function init(address engine) internal {
        alice = makeAccount("alice");
        reader = makeAccount("reader");
        cash.mint(alice.addr, 5000e6);
        vm.prank(alice.addr);
        cash.approve(engine);
    }

    function report(uint256 start) internal {
        uint256 spent = start - gasleft();
        FhevmHCUMeter memory m = lastHCU();
        emit log_named_uint("cleartext EVM gas", spent);
        emit log_named_uint("transaction HCU", m.transaction);
        emit log_named_uint("max handle HCU", m.maxHandle);
        assertGt(m.transaction, 0);
        assertLt(m.transaction, 20_000_000);
        assertLt(m.maxHandle, 5_000_000);
    }

    function wallet() internal returns (uint64) {
        return decrypt(cash.balance(alice.addr), address(cash), alice.key);
    }
}
