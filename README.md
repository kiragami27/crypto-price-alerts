# Crypto Price Alert Bot — Node.js Automation

Scheduled price monitor that polls CoinGecko, watches your coin list against configurable thresholds, and fires alerts to console and (optionally) Telegram. No API key required for price data.

## Features

- **Scheduled monitoring** — cron-based checks (default every 5 minutes), fully configurable
- **Threshold alerts** — alert when a coin crosses above/below your price targets
- **Volatility alerts** — alert on big 24h moves (default ±5%)
- **Anti-spam** — each alert fires once per crossing, re-arms when price recovers
- **Telegram notifications** — optional, just add a bot token to `.env`
- **Resilient** — network failures are logged and retried on the next cycle, never crash the bot

## Live Run Output

```
=== Crypto Price Alert Bot ===
Watchlist: BTC, ETH, SOL
Telegram: disabled (set TELEGRAM_BOT_TOKEN in .env)

[2026-06-11 12:19:06] Checking 3 coins...
  BTC    $63,082       ▲ 3.28% (24h)
  ETH    $1,659        ▲ 2.37% (24h)
🚨 ALERT: ETH dropped BELOW $2,000 — now $1,659
  SOL    $65.6         ▲ 3.45% (24h)
🚨 ALERT: SOL dropped BELOW $80 — now $65.6
```

## Usage

```bash
npm install
node monitor.js --once   # single check and exit
node monitor.js          # run forever on schedule (every 5 min)
```

## Configuration

Edit `config.json`:

```json
{
  "cron_schedule": "*/5 * * * *",
  "alert_on_24h_change_pct": 5,
  "watchlist": [
    { "id": "bitcoin", "symbol": "btc", "alert_above": 150000, "alert_below": 60000 }
  ]
}
```

`id` is the CoinGecko coin id (find it in the coin's CoinGecko URL). Omit `alert_above`/`alert_below` to skip threshold alerts for that coin.

### Telegram Alerts (optional)

1. Message [@BotFather](https://t.me/BotFather) on Telegram → `/newbot` → copy the token
2. Message your new bot, then get your chat id from `https://api.telegram.org/bot<TOKEN>/getUpdates`
3. `cp .env.example .env` and fill in both values

## Stack

- Node.js
- CoinGecko free API (no key needed)
- node-cron (scheduling)
- Axios (HTTP)

## Client Brief (Plain English)

**What this does:** Watches cryptocurrency prices around the clock and pings you the moment a coin crosses a price you care about — so you don't have to stare at charts.

**How scheduling works:** A cron expression (`*/5 * * * *` = every 5 minutes) drives the check loop. Change one line to check every minute, hourly, or once a day.

**Why the anti-spam logic matters:** A naive bot would alert you every 5 minutes while BTC sits below your threshold — hundreds of duplicate pings. This bot fires once when the price crosses the line, then stays quiet until the price recovers and crosses again.

**Easily adapted to:** stock prices (swap CoinGecko for a stocks API), product price drops (combine with the web scraper), currency exchange rates, or any number that lives behind an API.

**Deploying 24/7:** Run it on any $4/month VPS with `pm2 start monitor.js`, or convert the check function to a serverless cron job (AWS Lambda + EventBridge, Cloudflare Workers).
