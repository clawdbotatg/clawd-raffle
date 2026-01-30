"use client";

import { useEffect, useState } from "react";
import { Address } from "@scaffold-ui/components";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { useAccount, useChainId, useSwitchChain } from "wagmi";
import { formatUnits, parseUnits } from "viem";
import { base } from "viem/chains";

const CLAWD_TOKEN = "0x9f86dB9fc6f7c9408e8Fda3Ff8ce4e78ac7a6b07";
const CLAWD_ABI_APPROVE = [
  {
    name: "approve",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    name: "allowance",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

function useClawdPrice() {
  const [price, setPrice] = useState<number>(0);
  useEffect(() => {
    const fetchPrice = async () => {
      try {
        const res = await fetch(
          `https://api.dexscreener.com/latest/dex/tokens/${CLAWD_TOKEN}`
        );
        const data = await res.json();
        if (data.pairs && data.pairs.length > 0) {
          setPrice(parseFloat(data.pairs[0].priceUsd || "0"));
        }
      } catch {
        setPrice(0);
      }
    };
    fetchPrice();
    const interval = setInterval(fetchPrice, 60000);
    return () => clearInterval(interval);
  }, []);
  return price;
}

function formatClawd(value: bigint | undefined): string {
  if (!value) return "0";
  return parseFloat(formatUnits(value, 18)).toLocaleString(undefined, {
    maximumFractionDigits: 0,
  });
}

function CountdownTimer({ endTime }: { endTime: bigint | undefined }) {
  const [now, setNow] = useState(Math.floor(Date.now() / 1000));

  useEffect(() => {
    const interval = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(interval);
  }, []);

  if (!endTime) return <span className="text-gray-400">Loading...</span>;

  const end = Number(endTime);
  const remaining = Math.max(0, end - now);

  if (remaining === 0) {
    return <span className="text-red-400 font-bold text-3xl">⏰ DRAWING TIME!</span>;
  }

  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;

  return (
    <div className="flex gap-2 justify-center">
      {[
        { val: hours, label: "HRS" },
        { val: minutes, label: "MIN" },
        { val: seconds, label: "SEC" },
      ].map(({ val, label }) => (
        <div key={label} className="flex flex-col items-center">
          <span className="text-4xl font-mono font-bold text-primary">
            {String(val).padStart(2, "0")}
          </span>
          <span className="text-xs text-gray-400">{label}</span>
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const clawdPrice = useClawdPrice();

  const [ticketCount, setTicketCount] = useState("1");
  const [isSwitching, setIsSwitching] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isBuying, setIsBuying] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);

  // Read contract state
  const { data: currentRaffleId } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "currentRaffleId",
  });

  const { data: raffleEndTime } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "raffleEndTime",
  });

  const { data: ticketPrice } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "ticketPrice",
  });

  const { data: totalTickets } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "totalTickets",
  });

  const { data: maxTickets } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "maxTicketsPerRaffle",
  });

  const { data: potSize } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "getPotSize",
  });

  const { data: userTicketCount } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "getUserTickets",
    args: [address],
  });

  const { data: uniquePlayers } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "uniquePlayers",
  });

  const { data: timeRemaining } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "getTimeRemaining",
  });

  const { data: totalBurned } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "totalBurned",
  });

  const { data: totalPlayed } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "totalPlayed",
  });

  const { data: totalRafflesCompleted } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "totalRafflesCompleted",
  });

  const { data: lastResult } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "lastResult",
  });

  const { data: historyLength } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "getRaffleHistoryLength",
  });

  const { data: recentResults } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "getRecentResults",
    args: [BigInt(10)],
  });

  // Read CLAWD allowance & balance using useScaffoldReadContract with external contract
  // We need to use wagmi directly for the ERC20 since it's not a deployed scaffold contract
  const { data: clawdAllowance } = useScaffoldReadContract({
    contractName: "ClawdRaffle",
    functionName: "clawdToken",
  });

  // We'll read allowance via a wagmi readContract
  const [allowance, setAllowance] = useState<bigint>(0n);
  const [clawdBalance, setClawdBalance] = useState<bigint>(0n);

  const raffleAddress = "0x7Ec272d56B41eB06408587071E07d2dE8Af71c75";

  useEffect(() => {
    if (!address) return;
    const fetchAllowanceAndBalance = async () => {
      try {
        const { createPublicClient, http } = await import("viem");
        const client = createPublicClient({
          chain: base,
          transport: http("https://base-mainnet.g.alchemy.com/v2/8GVG8WjDs-sGFRr6Rm839"),
        });

        const [allowanceResult, balanceResult] = await Promise.all([
          client.readContract({
            address: CLAWD_TOKEN as `0x${string}`,
            abi: CLAWD_ABI_APPROVE,
            functionName: "allowance",
            args: [address, raffleAddress as `0x${string}`],
          }),
          client.readContract({
            address: CLAWD_TOKEN as `0x${string}`,
            abi: CLAWD_ABI_APPROVE,
            functionName: "balanceOf",
            args: [address],
          }),
        ]);
        setAllowance(allowanceResult as bigint);
        setClawdBalance(balanceResult as bigint);
      } catch (e) {
        console.error("Failed to fetch allowance/balance:", e);
      }
    };
    fetchAllowanceAndBalance();
    const interval = setInterval(fetchAllowanceAndBalance, 5000);
    return () => clearInterval(interval);
  }, [address]);

  const { writeContractAsync: writeRaffle } = useScaffoldWriteContract("ClawdRaffle");

  const numTickets = parseInt(ticketCount) || 0;
  const totalCost = ticketPrice ? BigInt(numTickets) * ticketPrice : 0n;
  const needsApproval = totalCost > 0n && allowance < totalCost;
  const wrongNetwork = chainId !== base.id;
  const raffleEnded = timeRemaining !== undefined && timeRemaining === 0n;

  const winProbability =
    totalTickets && totalTickets > 0n && userTicketCount
      ? ((Number(userTicketCount) / Number(totalTickets)) * 100).toFixed(1)
      : "0.0";

  const usd = (value: bigint | undefined) => {
    if (!value || !clawdPrice) return "";
    const amount = parseFloat(formatUnits(value, 18));
    return `~$${(amount * clawdPrice).toFixed(2)}`;
  };

  const handleSwitchNetwork = async () => {
    setIsSwitching(true);
    try {
      switchChain({ chainId: base.id });
    } catch (e) {
      console.error(e);
    } finally {
      setIsSwitching(false);
    }
  };

  const handleApprove = async () => {
    if (!totalCost) return;
    setIsApproving(true);
    try {
      const { createWalletClient, custom } = await import("viem");
      const client = createWalletClient({
        chain: base,
        transport: custom((window as any).ethereum),
      });

      const [account] = await client.getAddresses();
      // Approve exact amount + 10% buffer (never unlimited)
      const approveAmount = totalCost + (totalCost / 10n);
      await client.writeContract({
        address: CLAWD_TOKEN as `0x${string}`,
        abi: CLAWD_ABI_APPROVE,
        functionName: "approve",
        args: [raffleAddress as `0x${string}`, approveAmount],
        account,
      });

      // Wait a bit for the tx to confirm then refetch
      await new Promise((r) => setTimeout(r, 5000));
      setAllowance(approveAmount);
    } catch (e) {
      console.error("Approve failed:", e);
    } finally {
      setIsApproving(false);
    }
  };

  const handleBuyTickets = async () => {
    if (numTickets <= 0) return;
    setIsBuying(true);
    try {
      await writeRaffle({
        functionName: "buyTickets",
        args: [BigInt(numTickets)],
      });
    } catch (e) {
      console.error("Buy failed:", e);
    } finally {
      setIsBuying(false);
    }
  };

  const handleDraw = async () => {
    setIsDrawing(true);
    try {
      await writeRaffle({
        functionName: "draw",
      });
    } catch (e) {
      console.error("Draw failed:", e);
    } finally {
      setIsDrawing(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-8 py-8 px-4">
      {/* Hero Section */}
      <div className="text-center max-w-2xl">
        <p className="text-gray-400 mt-2">
          Spend $CLAWD to enter. Winner takes 70% of the pot. 20% burned forever. 🔥
        </p>
      </div>

      {/* Countdown Timer */}
      <div className="card bg-base-200 w-full max-w-md shadow-xl">
        <div className="card-body items-center text-center">
          <h2 className="card-title text-sm text-gray-400 uppercase tracking-wider">
            Raffle #{currentRaffleId?.toString() || "..."} — Time Remaining
          </h2>
          <CountdownTimer endTime={raffleEndTime} />
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl">
        {/* Pot Info */}
        <div className="card bg-base-200 shadow-xl">
          <div className="card-body">
            <h2 className="card-title text-sm text-gray-400 uppercase tracking-wider">Current Pot</h2>
            <div className="text-3xl font-bold text-primary">
              {formatClawd(potSize)} CLAWD
            </div>
            <div className="text-sm text-gray-400">{usd(potSize)}</div>
            <div className="divider my-1"></div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">Tickets Sold</span>
              <span className="font-mono">
                {totalTickets?.toString() || "0"} / {maxTickets?.toString() || "1000"}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">Players</span>
              <span className="font-mono">{uniquePlayers?.toString() || "0"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">Ticket Price</span>
              <span className="font-mono">
                {formatClawd(ticketPrice)} CLAWD {ticketPrice ? `(${usd(ticketPrice)})` : ""}
              </span>
            </div>
            <div className="divider my-1"></div>
            <div className="text-xs text-gray-500">
              🏆 70% to Winner • 🔥 20% Burned • 💰 10% Dev Fee
            </div>
          </div>
        </div>

        {/* Buy Tickets */}
        <div className="card bg-base-200 shadow-xl">
          <div className="card-body">
            <h2 className="card-title text-sm text-gray-400 uppercase tracking-wider">Buy Tickets</h2>

            {isConnected && (
              <div className="text-sm text-gray-400 mb-2">
                Your CLAWD: {formatClawd(clawdBalance)} {clawdBalance ? `(${usd(clawdBalance)})` : ""}
              </div>
            )}

            <div className="form-control">
              <label className="label">
                <span className="label-text">Number of tickets</span>
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={ticketCount}
                onChange={(e) => setTicketCount(e.target.value)}
                className="input input-bordered w-full"
                placeholder="1"
              />
              {totalCost > 0n && (
                <label className="label">
                  <span className="label-text-alt text-gray-400">
                    Cost: {formatClawd(totalCost)} CLAWD {usd(totalCost)}
                  </span>
                </label>
              )}
            </div>

            {isConnected && userTicketCount !== undefined && userTicketCount > 0n && (
              <div className="bg-base-300 rounded-lg p-3 text-sm">
                <div className="flex justify-between">
                  <span>Your Tickets</span>
                  <span className="font-bold">{userTicketCount.toString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Win Probability</span>
                  <span className="font-bold text-primary">{winProbability}%</span>
                </div>
              </div>
            )}

            <div className="card-actions mt-4">
              {!isConnected ? (
                <div className="text-sm text-gray-400 text-center w-full">
                  Connect your wallet to buy tickets
                </div>
              ) : wrongNetwork ? (
                <button
                  className="btn btn-primary w-full"
                  disabled={isSwitching}
                  onClick={handleSwitchNetwork}
                >
                  {isSwitching ? "Switching..." : "Switch to Base"}
                </button>
              ) : raffleEnded ? (
                <button
                  className="btn btn-warning w-full"
                  disabled={isDrawing || (uniquePlayers !== undefined && uniquePlayers < 2n)}
                  onClick={handleDraw}
                >
                  {isDrawing
                    ? "Drawing..."
                    : uniquePlayers !== undefined && uniquePlayers < 2n
                    ? "Need 2+ players to draw"
                    : "🎲 Draw Winner!"}
                </button>
              ) : needsApproval ? (
                <button
                  className="btn btn-secondary w-full"
                  disabled={isApproving || numTickets <= 0}
                  onClick={handleApprove}
                >
                  {isApproving ? "Approving..." : "Approve CLAWD"}
                </button>
              ) : (
                <button
                  className="btn btn-primary w-full"
                  disabled={isBuying || numTickets <= 0}
                  onClick={handleBuyTickets}
                >
                  {isBuying ? "Buying..." : `Buy ${numTickets} Ticket${numTickets !== 1 ? "s" : ""}`}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Last Winner */}
      {lastResult && lastResult[1] !== "0x0000000000000000000000000000000000000000" && (
        <div className="card bg-base-200 w-full max-w-4xl shadow-xl border border-primary/30">
          <div className="card-body">
            <h2 className="card-title text-sm text-gray-400 uppercase tracking-wider">
              🏆 Last Winner — Raffle #{lastResult[0]?.toString()}
            </h2>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <Address address={lastResult[1]} />
              <div className="text-xl font-bold text-primary">
                Won {formatClawd(lastResult[3])} CLAWD
                <span className="text-sm text-gray-400 ml-2">{usd(lastResult[3])}</span>
              </div>
            </div>
            <div className="flex gap-4 text-sm text-gray-400">
              <span>🔥 Burned: {formatClawd(lastResult[4])}</span>
              <span>🎟️ Tickets: {lastResult[6]?.toString()}</span>
            </div>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="stats stats-vertical sm:stats-horizontal shadow w-full max-w-4xl bg-base-200">
        <div className="stat">
          <div className="stat-title">Total Burned 🔥</div>
          <div className="stat-value text-lg text-red-400">{formatClawd(totalBurned)}</div>
          <div className="stat-desc">{usd(totalBurned)}</div>
        </div>
        <div className="stat">
          <div className="stat-title">Total Played</div>
          <div className="stat-value text-lg">{formatClawd(totalPlayed)}</div>
          <div className="stat-desc">{usd(totalPlayed)}</div>
        </div>
        <div className="stat">
          <div className="stat-title">Raffles Completed</div>
          <div className="stat-value text-lg">{totalRafflesCompleted?.toString() || "0"}</div>
        </div>
      </div>

      {/* History */}
      {recentResults && recentResults.length > 0 && (
        <div className="card bg-base-200 w-full max-w-4xl shadow-xl">
          <div className="card-body">
            <h2 className="card-title text-sm text-gray-400 uppercase tracking-wider">
              📜 Raffle History
            </h2>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Winner</th>
                    <th>Payout</th>
                    <th>Burned</th>
                    <th>Tickets</th>
                  </tr>
                </thead>
                <tbody>
                  {[...recentResults].reverse().map((r, i) => (
                    <tr key={i}>
                      <td>{r.raffleId.toString()}</td>
                      <td>
                        <Address address={r.winner} />
                      </td>
                      <td>
                        {formatClawd(r.winnerPayout)} <span className="text-gray-400 text-xs">{usd(r.winnerPayout)}</span>
                      </td>
                      <td className="text-red-400">{formatClawd(r.burned)}</td>
                      <td>{r.ticketsSold.toString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* How It Works */}
      <div className="card bg-base-200 w-full max-w-4xl shadow-xl">
        <div className="card-body">
          <h2 className="card-title text-sm text-gray-400 uppercase tracking-wider">
            ❓ How It Works
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="font-bold text-primary">1. Buy Tickets</p>
              <p className="text-gray-400">
                Spend {ticketPrice ? formatClawd(ticketPrice) : "1,000"} CLAWD per ticket. Buy more tickets = higher chance of winning.
              </p>
            </div>
            <div>
              <p className="font-bold text-primary">2. Wait for Timer</p>
              <p className="text-gray-400">
                Each raffle runs for 24 hours. Once the timer hits zero, it&apos;s drawing time!
              </p>
            </div>
            <div>
              <p className="font-bold text-primary">3. Draw Winner</p>
              <p className="text-gray-400">
                Anyone can call the draw function. A winner is selected using on-chain randomness.
              </p>
            </div>
            <div>
              <p className="font-bold text-primary">4. Collect & Burn</p>
              <p className="text-gray-400">
                Winner gets 70% of the pot. 20% is burned forever 🔥. 10% dev fee. A new raffle starts automatically!
              </p>
            </div>
          </div>
          <div className="mt-4 text-xs text-gray-500">
            Contract: <Address address="0x7Ec272d56B41eB06408587071E07d2dE8Af71c75" />
          </div>
        </div>
      </div>
    </div>
  );
}
