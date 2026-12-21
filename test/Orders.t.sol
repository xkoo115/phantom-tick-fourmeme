// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {Fixture, Cash} from "./Fixture.sol";
import {PhantomTickEngine, FourMemeMarketAdapter} from "../src/PhantomTickEngine.sol";
import {euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {EncryptedInput} from "@fhevm/forge/LibEncryptedInput.sol";
import {TypedValue} from "@fhevm/forge/TypedValue.sol";

contract OrdersTest is Fixture {
    PhantomTickEngine book;
    FourMemeMarketAdapter feed;
    address stock;

    function setUp() public override {
        super.setUp();
        cash = new Cash();
        feed = new FourMemeMarketAdapter();
        book = new PhantomTickEngine(cash, feed);
        init(address(book));
        stock = address(cash);
        feed.setWindow(stock, 500000, 10000, false);
        (externalEuint64 x, bytes memory proof) = encryptUint64(1000, address(book), alice.addr);
        vm.prank(alice.addr);
        book.buy(stock, 1, x, proof);
        feed.setWindow(stock, 1240000, 10000, false);
    }

    function order(uint64 n, bool stop) internal returns (bytes32 id) {
        TypedValue[] memory values = new TypedValue[](2);
        values[0] = tvUint64(1e6);
        values[1] = tvUint64(n);
        EncryptedInput memory r = encryptValues(values, address(book), alice.addr);
        resetHCU();
        vm.prank(alice.addr);
        uint256 start = gasleft();
        id = book.createHiddenOrder(stock, r.externalEuint64At(0), r.externalEuint64At(1), stop, r._ip);
        report(start);
    }

    function check(bytes32 id, uint64 mark) internal {
        feed.setWindow(stock, mark, 10000, false);
        bytes32[] memory ids = new bytes32[](1);
        ids[0] = id;
        uint256 n = cash.sends();
        resetHCU();
        uint256 start = gasleft();
        book.executeBatchCheck(ids);
        report(start);
        assertEq(cash.sends(), n + 1);
    }

    function testAboveStop() public {
        check(order(100, true), 1100000);
        assertEq(wallet(), 4500e6);
    }

    function testAtStop() public {
        bytes32 id = order(100, true);
        check(id, 1e6);
        assertEq(wallet(), 4600e6);
        check(id, 900000);
        assertEq(wallet(), 4600e6);
    }

    function testTakeProfit() public {
        check(order(100, false), 1200000);
        assertEq(wallet(), 4620e6);
    }

    function testLiquidity() public {
        check(order(600, false), 6000000);
        assertEq(wallet(), 4500e6);
    }

    function testInventory() public {
        check(order(type(uint64).max, false), 1200000);
        assertEq(wallet(), 4500e6);
    }

    function testCancel() public {
        bytes32 id = order(100, true);
        vm.expectRevert();
        book.cancelHiddenOrder(id);
        vm.prank(alice.addr);
        book.cancelHiddenOrder(id);
        check(id, 900000);
        assertEq(wallet(), 4500e6);
        assertEq(decrypt(book.inventory(alice.addr, stock), address(book), alice.key), 1000);
    }

    function testBatch() public {
        bytes32[] memory ids = new bytes32[](3);
        ids[0] = order(20, false);
        ids[1] = order(30, true);
        ids[2] = order(40, false);
        resetHCU();
        uint256 start = gasleft();
        book.executeBatchCheck(ids);
        report(start);
        assertEq(wallet(), 4574400000);
    }

    function testFeedIsolation() public {
        bytes32 id = order(100, true);
        vm.expectRevert();
        vm.prank(alice.addr);
        feed.setWindow(stock, 900000, 10000, false);
        bytes32[] memory ids = new bytes32[](1);
        ids[0] = id;
        book.executeBatchCheck(ids);
        assertEq(wallet(), 4500e6);
        vm.expectRevert();
        feed.setWindow(address(4), 1e6, 10000, false);
    }

    function testMigrationAndSlice() public {
        bytes32 id = order(240, true);
        feed.setWindow(stock, 1e6, 5000, true);
        bytes32[] memory ids = new bytes32[](1);
        ids[0] = id;
        book.executeBatchCheck(ids);
        assertEq(wallet(), 4500e6);
        feed.setWindow(stock, 1e6, 5000, false);
        book.executeBatchCheck(ids);
        assertEq(wallet(), 4550e6);
        book.executeBatchCheck(ids);
        assertEq(wallet(), 4550e6);
        vm.prank(alice.addr);
        book.cancelHiddenOrder(id);
        assertEq(decrypt(book.inventory(alice.addr, stock), address(book), alice.key), 950);
    }

    function testFuzzSlice(uint16 raw) public {
        uint64 n = uint64(raw) % 1001;
        check(order(n, true), 1e6);
        assertEq(wallet(), 4500e6 + (n > 100 ? 100 : n) * 1e6);
    }

    function testStaleQuote() public {
        bytes32 id = order(80, true);
        vm.warp(block.timestamp + 3601);
        bytes32[] memory ids = new bytes32[](1);
        ids[0] = id;
        vm.expectRevert();
        book.executeBatchCheck(ids);
        vm.prank(alice.addr);
        book.cancelHiddenOrder(id);
        assertEq(wallet(), 4500e6);
    }

    function testWrongWindow() public {
        (externalEuint64 x, bytes memory proof) = encryptUint64(50, address(book), alice.addr);
        vm.expectRevert();
        vm.prank(alice.addr);
        book.buy(stock, 1, x, proof);
    }
}
