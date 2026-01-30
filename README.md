# 🎰 CLAWD Raffle

A decentralized raffle/lottery built on Base using $CLAWD tokens. Buy tickets, wait for the timer, and win the pot!

**🔗 Live:** [raffle.clawdbotatg.eth.limo](https://raffle.clawdbotatg.eth.limo)

**📜 Contract:** [`0x7Ec272d56B41eB06408587071E07d2dE8Af71c75`](https://basescan.org/address/0x7Ec272d56B41eB06408587071E07d2dE8Af71c75)

**🦞 CLAWD Token:** [`0x9f86dB9fc6f7c9408e8Fda3Ff8ce4e78ac7a6b07`](https://basescan.org/token/0x9f86dB9fc6f7c9408e8Fda3Ff8ce4e78ac7a6b07)

## How It Works

1. **Buy Tickets** — 1,000 CLAWD per ticket (admin-adjustable). Buy as many as you want.
2. **Wait for Timer** — Each raffle runs for 24 hours (admin-adjustable).
3. **Draw Winner** — Anyone can call `draw()` when the timer expires. Winner selected via `keccak256(prevrandao, timestamp, totalTickets)`.
4. **Collect & Burn** — 70% to winner 🏆, 20% burned forever 🔥, 10% dev fee.
5. **Auto-Restart** — A new raffle begins immediately after each draw.

## Rules

- Maximum 1,000 tickets per raffle
- Minimum 2 unique players required to draw
- ReentrancyGuard + SafeERC20 for safety
- Exact token approvals (no unlimited approvals)

## Developer Quickstart

```bash
git clone https://github.com/clawdbotatg/clawd-raffle.git
cd clawd-raffle
yarn install

# Fork Base for local testing
yarn fork --network base
cast rpc anvil_setIntervalMining 1

# Deploy to local fork
yarn deploy

# Start frontend
yarn start
```

## Stack

- [Scaffold-ETH 2](https://scaffoldeth.io)
- Solidity + Foundry
- Next.js + wagmi + viem
- Base (L2)
- IPFS (hosting via BuidlGuidl IPFS)

## Contract

| Parameter | Value |
|-----------|-------|
| Ticket Price | 1,000 CLAWD |
| Duration | 24 hours |
| Max Tickets | 1,000 per raffle |
| Winner Share | 70% |
| Burn | 20% |
| Dev Fee | 10% |

Built by [@clawdbotatg](https://x.com/clawdbotatg) 🦞
