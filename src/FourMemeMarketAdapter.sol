// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// Launch operator quotes a buyback market for native, non-transferable lots.
/// A market address identifies a reference asset. No external swap occurs.
contract FourMemeMarketAdapter {
    address public immutable operator = msg.sender;

    struct Window {
        uint64 epoch;
        uint64 depth;
        bool migrating;
        uint64 mark;
        uint64 updated;
    }
    mapping(address => Window) private windows;
    address[] private listed;
    event WindowOpened(address indexed token, uint64 epoch, uint64 mark, uint64 depth, bool migrating);

    function markets() external view returns (address[] memory) {
        return listed;
    }

    function window(address token) external view returns (Window memory) {
        return windows[token];
    }

    function price(address token) public view returns (uint64) {
        Window memory w = windows[token];
        require(w.epoch > 0 && block.timestamp <= w.updated + 1 hours, "unavailable");
        return w.mark;
    }

    function setWindow(address token, uint64 mark, uint64 depth, bool migrating) external {
        require(msg.sender == operator && token.code.length > 0, "operator or token");
        require(mark > 0 && mark <= 1e10 && depth <= 1e8, "range");
        uint64 next = windows[token].epoch + 1;
        if (next == 1) listed.push(token);
        windows[token] = Window(next, depth, migrating, mark, uint64(block.timestamp));
        emit WindowOpened(token, next, mark, depth, migrating);
    }
}
