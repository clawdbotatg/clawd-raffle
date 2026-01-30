// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title ClawdRaffle
 * @notice A simple CLAWD token raffle on Base. Players spend CLAWD to buy tickets.
 *         When the raffle ends, a winner is randomly selected.
 *         Pot distribution: 70% winner, 20% burned, 10% dev fee.
 */
contract ClawdRaffle is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    address public constant BURN_ADDRESS = 0x000000000000000000000000000000000000dEaD;
    uint256 public constant WINNER_BPS = 7000;  // 70%
    uint256 public constant BURN_BPS = 2000;    // 20%
    uint256 public constant DEV_BPS = 1000;     // 10%

    IERC20 public immutable clawdToken;
    address public devWallet;

    uint256 public ticketPrice;
    uint256 public raffleDuration;
    uint256 public maxTicketsPerRaffle;

    // Current raffle state
    uint256 public currentRaffleId;
    uint256 public raffleEndTime;
    uint256 public totalTickets;
    address[] public ticketHolders;
    uint256 public uniquePlayers;

    // Per-raffle per-user tracking (keyed by raffleId to auto-reset)
    mapping(uint256 => mapping(address => uint256)) public userTickets;
    mapping(uint256 => mapping(address => bool)) public hasEntered;

    // Global stats
    uint256 public totalBurned;
    uint256 public totalPlayed;
    uint256 public totalRafflesCompleted;

    struct RaffleResult {
        uint256 raffleId;
        address winner;
        uint256 potSize;
        uint256 winnerPayout;
        uint256 burned;
        uint256 devFee;
        uint256 ticketsSold;
        uint256 endTime;
    }

    RaffleResult[] public raffleHistory;
    RaffleResult public lastResult;

    event TicketsPurchased(uint256 indexed raffleId, address indexed buyer, uint256 count, uint256 totalCost);
    event RaffleDrawn(uint256 indexed raffleId, address indexed winner, uint256 potSize, uint256 winnerPayout, uint256 burned, uint256 devFee);
    event NewRaffleStarted(uint256 indexed raffleId, uint256 endTime);
    event TicketPriceUpdated(uint256 oldPrice, uint256 newPrice);
    event RaffleDurationUpdated(uint256 oldDuration, uint256 newDuration);
    event MaxTicketsUpdated(uint256 oldMax, uint256 newMax);
    event DevWalletUpdated(address oldWallet, address newWallet);

    constructor(
        address _clawdToken,
        address _devWallet,
        uint256 _ticketPrice,
        uint256 _raffleDuration,
        uint256 _maxTickets
    ) Ownable(msg.sender) {
        require(_clawdToken != address(0), "Invalid token");
        require(_devWallet != address(0), "Invalid dev wallet");
        require(_ticketPrice > 0, "Price must be > 0");
        require(_raffleDuration > 0, "Duration must be > 0");
        require(_maxTickets > 0, "Max tickets must be > 0");

        clawdToken = IERC20(_clawdToken);
        devWallet = _devWallet;
        ticketPrice = _ticketPrice;
        raffleDuration = _raffleDuration;
        maxTicketsPerRaffle = _maxTickets;

        currentRaffleId = 1;
        raffleEndTime = block.timestamp + _raffleDuration;
        emit NewRaffleStarted(1, raffleEndTime);
    }

    function buyTickets(uint256 count) external nonReentrant {
        require(count > 0, "Must buy at least 1");
        require(block.timestamp < raffleEndTime, "Raffle ended, call draw()");
        require(totalTickets + count <= maxTicketsPerRaffle, "Exceeds max tickets");

        uint256 cost = count * ticketPrice;
        clawdToken.safeTransferFrom(msg.sender, address(this), cost);

        if (!hasEntered[currentRaffleId][msg.sender]) {
            hasEntered[currentRaffleId][msg.sender] = true;
            uniquePlayers++;
        }

        userTickets[currentRaffleId][msg.sender] += count;
        for (uint256 i = 0; i < count; i++) {
            ticketHolders.push(msg.sender);
        }
        totalTickets += count;
        totalPlayed += cost;

        emit TicketsPurchased(currentRaffleId, msg.sender, count, cost);
    }

    function draw() external nonReentrant {
        require(block.timestamp >= raffleEndTime, "Raffle not ended yet");
        require(totalTickets > 0, "No tickets sold");
        require(uniquePlayers >= 2, "Need at least 2 players");

        uint256 randomIndex = uint256(
            keccak256(abi.encodePacked(block.prevrandao, block.timestamp, totalTickets))
        ) % totalTickets;

        address winner = ticketHolders[randomIndex];

        uint256 potSize = totalTickets * ticketPrice;
        uint256 winnerPayout = (potSize * WINNER_BPS) / 10000;
        uint256 burnAmount = (potSize * BURN_BPS) / 10000;
        uint256 devFeeAmount = potSize - winnerPayout - burnAmount;

        clawdToken.safeTransfer(winner, winnerPayout);
        clawdToken.safeTransfer(BURN_ADDRESS, burnAmount);
        clawdToken.safeTransfer(devWallet, devFeeAmount);

        totalBurned += burnAmount;
        totalRafflesCompleted++;

        RaffleResult memory result = RaffleResult({
            raffleId: currentRaffleId,
            winner: winner,
            potSize: potSize,
            winnerPayout: winnerPayout,
            burned: burnAmount,
            devFee: devFeeAmount,
            ticketsSold: totalTickets,
            endTime: raffleEndTime
        });
        raffleHistory.push(result);
        lastResult = result;

        emit RaffleDrawn(currentRaffleId, winner, potSize, winnerPayout, burnAmount, devFeeAmount);

        // Start new raffle
        currentRaffleId++;
        raffleEndTime = block.timestamp + raffleDuration;
        delete ticketHolders;
        totalTickets = 0;
        uniquePlayers = 0;

        emit NewRaffleStarted(currentRaffleId, raffleEndTime);
    }

    // ═══════════════════════════════════════════════════════════════
    //                      VIEW FUNCTIONS
    // ═══════════════════════════════════════════════════════════════

    function getTimeRemaining() external view returns (uint256) {
        if (block.timestamp >= raffleEndTime) return 0;
        return raffleEndTime - block.timestamp;
    }

    function getPotSize() external view returns (uint256) {
        return totalTickets * ticketPrice;
    }

    function getUserTickets(address user) external view returns (uint256) {
        return userTickets[currentRaffleId][user];
    }

    function getRaffleHistoryLength() external view returns (uint256) {
        return raffleHistory.length;
    }

    function getRaffleResult(uint256 index) external view returns (RaffleResult memory) {
        require(index < raffleHistory.length, "Index out of bounds");
        return raffleHistory[index];
    }

    function getRecentResults(uint256 count) external view returns (RaffleResult[] memory) {
        uint256 len = raffleHistory.length;
        if (count > len) count = len;
        RaffleResult[] memory results = new RaffleResult[](count);
        for (uint256 i = 0; i < count; i++) {
            results[i] = raffleHistory[len - count + i];
        }
        return results;
    }

    // ═══════════════════════════════════════════════════════════════
    //                      ADMIN FUNCTIONS
    // ═══════════════════════════════════════════════════════════════

    function setTicketPrice(uint256 _newPrice) external onlyOwner {
        require(_newPrice > 0, "Price must be > 0");
        emit TicketPriceUpdated(ticketPrice, _newPrice);
        ticketPrice = _newPrice;
    }

    function setRaffleDuration(uint256 _newDuration) external onlyOwner {
        require(_newDuration > 0, "Duration must be > 0");
        emit RaffleDurationUpdated(raffleDuration, _newDuration);
        raffleDuration = _newDuration;
    }

    function setMaxTickets(uint256 _newMax) external onlyOwner {
        require(_newMax > 0, "Max must be > 0");
        emit MaxTicketsUpdated(maxTicketsPerRaffle, _newMax);
        maxTicketsPerRaffle = _newMax;
    }

    function setDevWallet(address _newWallet) external onlyOwner {
        require(_newWallet != address(0), "Invalid address");
        emit DevWalletUpdated(devWallet, _newWallet);
        devWallet = _newWallet;
    }
}
