// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./DeployHelpers.s.sol";
import "../contracts/ClawdRaffle.sol";

contract DeployClawdRaffle is ScaffoldETHDeploy {
    function run() external ScaffoldEthDeployerRunner {
        // CLAWD token on Base
        address clawdToken = 0x9f86dB9fc6f7c9408e8Fda3Ff8ce4e78ac7a6b07;
        // Dev wallet (deployer)
        address devWallet = 0xa822155c242B3a307086F1e2787E393d78A0B5AC;
        // 1,000 CLAWD per ticket (18 decimals)
        uint256 ticketPrice = 1000 * 1e18;
        // 24 hours
        uint256 raffleDuration = 24 hours;
        // Max 1000 tickets per raffle
        uint256 maxTickets = 1000;

        ClawdRaffle raffle = new ClawdRaffle(
            clawdToken,
            devWallet,
            ticketPrice,
            raffleDuration,
            maxTickets
        );

        console.logString(string.concat("ClawdRaffle deployed at: ", vm.toString(address(raffle))));
    }
}
