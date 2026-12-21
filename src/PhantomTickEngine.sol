// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ConfidentialThresholdEngine, ISettlement} from "./ConfidentialThresholdEngine.sol";
import {FourMemeMarketAdapter} from "./FourMemeMarketAdapter.sol";

/// Native launch lots. Buyers pay cUSDC into the market-specific redemption reserve.
contract PhantomTickEngine is ConfidentialThresholdEngine {
    struct Order {
        address token;
        bool stop;
        euint64 trigger;
        euint64 lots;
        euint64 proceeds;
    }
    mapping(bytes32 => Order) public orders;
    mapping(address => mapping(address => euint64)) public inventory;
    mapping(address => euint64) public pool;
    FourMemeMarketAdapter public immutable adapter;
    mapping(bytes32 => uint64) public lastWindow;
    event CancelRequested(bytes32 indexed id);

    constructor(ISettlement token, FourMemeMarketAdapter feed) ConfidentialThresholdEngine(token) {
        adapter = feed;
    }

    mapping(address => mapping(address => euint64)) public bought;
    event Purchased(address indexed buyer, address indexed token, uint64 epoch);

    /// The quoted epoch must match. No free allocations or preloaded balances.
    function buy(address token, uint64 epoch, externalEuint64 x, bytes calldata proof) external {
        FourMemeMarketAdapter.Window memory w = adapter.window(token);
        require(epoch == w.epoch && !w.migrating, "window changed");
        _buy(token, adapter.price(token), _input(x, proof));
        emit Purchased(msg.sender, token, epoch);
    }

    function _buy(address token, uint64 price, euint64 n) private {
        euint64 prior = bought[msg.sender][token];

        // Cumulative per-wallet limit bounds inventory and proceeds even across cancellations.
        euint64 lots = _when(FHE.le(n, FHE.sub(FHE.asEuint64(1e8), prior)), n);
        euint64 paid = _pull(FHE.mul(lots, price));
        euint64 issued = _when(FHE.gt(paid, 0), lots);
        bought[msg.sender][token] = _store(FHE.add(prior, issued), msg.sender);
        inventory[msg.sender][token] = _store(FHE.add(inventory[msg.sender][token], issued), msg.sender);
        _collect(token, FHE.add(pool[token], paid));
    }

    function _collect(address token, euint64 n) private {
        pool[token] = n;
        FHE.allowThis(n);
    }

    function createHiddenOrder(
        address token,
        externalEuint64 limit,
        externalEuint64 quantity,
        bool stop,
        bytes calldata proof
    ) external returns (bytes32 id) {
        adapter.price(token);
        require(FHE.isInitialized(inventory[msg.sender][token]), "buy first");
        euint64 available = inventory[msg.sender][token];

        euint64 n = _input(quantity, proof);
        euint64 reserved = _when(FHE.le(n, available), n);
        inventory[msg.sender][token] = _store(FHE.sub(available, reserved), msg.sender);
        id = _register();
        orders[id] = Order(
            token,
            stop,
            _store(_input(limit, proof), msg.sender),
            _store(reserved, msg.sender),
            _store(FHE.asEuint64(0), msg.sender)
        );
    }

    function executeBatchCheck(bytes32[] calldata ids) external {
        if (ids.length == 0 || ids.length > 3) revert InvalidInput();
        for (uint256 i = 0; i < ids.length; i++) {
            bytes32 id = ids[i];
            address user = ownerOf[id];
            if (user == address(0)) revert UnknownRecord();
            Order storage o = orders[id];
            uint64 p = adapter.price(o.token);
            // 100M lots * 10B micro-units is bounded well below uint64.
            FourMemeMarketAdapter.Window memory w = adapter.window(o.token);
            // Public per-order window. Even a blocked order runs the same transfer path.
            uint64 cap = (w.migrating || lastWindow[id] == w.epoch) ? 0 : w.depth / 100;
            lastWindow[id] = w.epoch;
            euint64 slice = FHE.min(o.lots, cap);
            euint64 quote = FHE.mul(slice, p);
            ebool ready = FHE.and(_hit(p, o.trigger, o.stop), FHE.le(quote, pool[o.token]));
            euint64 paid = _pay(user, _when(ready, quote));
            _collect(o.token, FHE.sub(pool[o.token], paid));
            o.lots = _store(FHE.sub(o.lots, _when(FHE.gt(paid, 0), slice)), user);
            o.proceeds = _store(FHE.add(o.proceeds, paid), user);
            emit Checked(id, p);
        }
    }

    function cancelHiddenOrder(bytes32 id) external owned(id) {
        Order storage o = orders[id];
        inventory[msg.sender][o.token] = _store(FHE.add(inventory[msg.sender][o.token], o.lots), msg.sender);
        o.lots = _store(FHE.asEuint64(0), msg.sender);
        emit CancelRequested(id);
    }

    function grantAuditorAccess(bytes32 id, address reader) external owned(id) {
        if (reader == address(0)) revert InvalidInput();
        Order storage o = orders[id];
        FHE.allow(o.trigger, reader);
        FHE.allow(o.lots, reader);
        FHE.allow(o.proceeds, reader);
        emit AccessGranted(id, reader);
    }
}
