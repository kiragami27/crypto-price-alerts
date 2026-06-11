/**
 * Crypto Price Alert Bot
 *
 * Polls CoinGecko (free, no API key) on a schedule, compares prices against
 * configured thresholds, and fires alerts (console + optional Telegram).
 *
 * Usage:
 *   node monitor.js --once    # single check, print report, exit
 *   node monitor.js           # run scheduled (every 5 minutes via cron)
 *
 * Configure watchlist in config.json. Optional Telegram alerts via .env.
 */

require("dotenv").config();
const axios = require("axios");
const cron = require("node-cron");
const fs = require("fs");

const config = JSON.parse(fs.readFileSync(__dirname + "/config.json", "utf8"));

const COINGECKO_URL = "https://api.coingecko.com/api/v3/simple/price";

// Track which alerts already fired so we don't spam on every check
const alertedState = {};

async function fetchPrices(coinIds) {
  const res = await axios.get(COINGECKO_URL, {
    params: {
      ids: coinIds.join(","),
      vs_currencies: "usd",
      include_24hr_change: "true",
    },
    timeout: 15000,
  });
  return res.data;
}

async function sendTelegram(message) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return false;

  await axios.post(`https://api.telegram.org/bot${token}/sendMessage`, {
    chat_id: chatId,
    text: message,
    parse_mode: "Markdown",
  });
  return true;
}

async function alert(message) {
  console.log(`🚨 ALERT: ${message}`);
  try {
    const sent = await sendTelegram(`🚨 ${message}`);
    if (sent) console.log("   → Telegram notification sent");
  } catch (err) {
    console.warn(`   → Telegram failed: ${err.message}`);
  }
}

function formatPrice(p) {
  return p >= 1000
    ? p.toLocaleString("en-US", { maximumFractionDigits: 0 })
    : p.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

async function checkPrices() {
  const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);
  console.log(`\n[${timestamp}] Checking ${config.watchlist.length} coins...`);

  let prices;
  try {
    prices = await fetchPrices(config.watchlist.map((c) => c.id));
  } catch (err) {
    console.error(`Fetch failed: ${err.message} — will retry next cycle`);
    return;
  }

  for (const coin of config.watchlist) {
    const data = prices[coin.id];
    if (!data) {
      console.warn(`  ${coin.id}: no data returned (check coin id)`);
      continue;
    }

    const price = data.usd;
    const change24h = data.usd_24h_change ?? 0;
    const arrow = change24h >= 0 ? "▲" : "▼";
    console.log(
      `  ${coin.symbol.toUpperCase().padEnd(6)} $${formatPrice(price).padEnd(12)} ${arrow} ${change24h.toFixed(2)}% (24h)`
    );

    // Threshold alerts — fire once per crossing, reset when price recovers
    if (coin.alert_above && price > coin.alert_above) {
      if (!alertedState[`${coin.id}-above`]) {
        alertedState[`${coin.id}-above`] = true;
        await alert(`${coin.symbol.toUpperCase()} crossed ABOVE $${formatPrice(coin.alert_above)} — now $${formatPrice(price)}`);
      }
    } else {
      alertedState[`${coin.id}-above`] = false;
    }

    if (coin.alert_below && price < coin.alert_below) {
      if (!alertedState[`${coin.id}-below`]) {
        alertedState[`${coin.id}-below`] = true;
        await alert(`${coin.symbol.toUpperCase()} dropped BELOW $${formatPrice(coin.alert_below)} — now $${formatPrice(price)}`);
      }
    } else {
      alertedState[`${coin.id}-below`] = false;
    }

    // Big 24h move alert
    if (config.alert_on_24h_change_pct && Math.abs(change24h) >= config.alert_on_24h_change_pct) {
      const key = `${coin.id}-move`;
      if (!alertedState[key]) {
        alertedState[key] = true;
        await alert(`${coin.symbol.toUpperCase()} moved ${change24h.toFixed(1)}% in 24h — now $${formatPrice(price)}`);
      }
    }
  }
}

async function main() {
  const once = process.argv.includes("--once");

  console.log("=== Crypto Price Alert Bot ===");
  console.log(`Watchlist: ${config.watchlist.map((c) => c.symbol.toUpperCase()).join(", ")}`);
  console.log(`Telegram: ${process.env.TELEGRAM_BOT_TOKEN ? "enabled" : "disabled (set TELEGRAM_BOT_TOKEN in .env)"}`);

  await checkPrices();

  if (once) {
    console.log("\nSingle check complete (--once).");
    return;
  }

  console.log(`\nScheduled: every 5 minutes (cron: ${config.cron_schedule}). Ctrl+C to stop.`);
  cron.schedule(config.cron_schedule, checkPrices);
}

main().catch((err) => {
  console.error("Fatal:", err.message);
  process.exit(1);
});
