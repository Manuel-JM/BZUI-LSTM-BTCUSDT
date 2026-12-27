// Connects the trading bot to the controls, balances and trade table in index.html.
import { Wallet, START_USDT, START_BTC } from './wallet.js';
import { TradingBot } from './trading-bot.js';

// Longer candles move more, so each timeframe starts with its own threshold (in %).
const DEFAULT_THRESHOLD = { '1s': 0.01, '1m': 0.05, '5m': 0.1, '15m': 0.2, '1h': 0.4, '4h': 0.8, '1d': 2 };
const DEFAULT_SIZE = 0.01; // BTC per order

const $ = (id) => document.getElementById(id);
const money = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (v, digits) => `${v > 0 ? '+' : ''}${v.toFixed(digits)}`;
const signedMoney = (v) => `${v > 0 ? '+' : ''}${money(v)}`;
const utc = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const badgeClass = { BUY: 'bz-badge bz-badge-success', SELL: 'bz-badge bz-badge-danger', HOLD: 'bz-badge' };

export function createBotPanel(interval) {
  const wallet = new Wallet();
  const bot = new TradingBot({ wallet, thresholdPct: DEFAULT_THRESHOLD[interval], size: DEFAULT_SIZE });
  let price = null;
  let forecastPct = null;
  let drawnTrades = -1;

  const thresholdInput = $('bot-threshold');
  const sizeInput = $('bot-size');
  thresholdInput.value = bot.thresholdPct;
  sizeInput.value = bot.size;

  function renderTrades() {
    if (bot.trades.length === drawnTrades) return;
    drawnTrades = bot.trades.length;
    $('bot-empty').hidden = drawnTrades > 0;
    const rows = [...bot.trades].reverse().map((t) => {
      const tr = document.createElement('tr');
      const badge = document.createElement('span');
      badge.className = badgeClass[t.side];
      badge.textContent = t.side;
      const cells = [
        utc(t.time), badge, money(t.price), t.qty.toFixed(4), `${signed(t.changePct, 4)}%`,
        money(t.usdt), t.btc.toFixed(4), money(t.equity),
      ];
      for (const cell of cells) {
        const td = document.createElement('td');
        td.append(cell);
        tr.append(td);
      }
      return tr;
    });
    $('bot-trades').replaceChildren(...rows);
  }

  function render() {
    const equity = price === null ? wallet.usdt : wallet.equity(price);
    const pnl = price === null ? 0 : wallet.pnl(price);
    $('bot-usdt').textContent = money(wallet.usdt);
    $('bot-btc').textContent = wallet.btc.toFixed(4);
    $('bot-equity').textContent = money(equity);
    const pnlEl = $('bot-pnl');
    pnlEl.textContent = signedMoney(pnl);
    pnlEl.dataset.sign = pnl > 0 ? 'up' : pnl < 0 ? 'down' : 'flat';
    $('bot-pnl-pct').textContent = `${signed((pnl / START_USDT) * 100, 3)}% since start`;
    $('bot-position').textContent = wallet.position === 'BTC' ? 'Holding BTC' : 'Holding cash';

    const statusEl = $('bot-status');
    statusEl.textContent = bot.running ? 'Running' : 'Stopped';
    statusEl.className = `bz-badge bz-badge-lg ${bot.running ? 'bz-badge-success' : ''}`;
    $('bot-start').disabled = bot.running;
    $('bot-stop').disabled = !bot.running;

    $('bot-forecast').textContent = forecastPct === null
      ? 'Waiting for the first forecast…'
      : `Predicted move now: ${signed(forecastPct, 4)}% · BUY above +${bot.thresholdPct}% · SELL below -${bot.thresholdPct}%`;

    const d = bot.lastDecision;
    const c = bot.counts;
    $('bot-decision').textContent = d
      ? `Last decision: ${d.signal} (${signed(d.changePct, 4)}%), ${d.reason}. ` +
        `Candles checked: ${c.BUY + c.SELL + c.HOLD} · BUY ${c.BUY} · SELL ${c.SELL} · HOLD ${c.HOLD}`
      : bot.running ? 'Waiting for the next candle to close…' : 'Press Start to let the bot trade on each new closed candle.';
    renderTrades();
  }

  $('bot-start').addEventListener('click', () => { bot.start(); render(); });
  $('bot-stop').addEventListener('click', () => { bot.stop(); render(); });
  $('bot-reset').addEventListener('click', () => { bot.reset(); render(); });

  thresholdInput.addEventListener('change', () => {
    const v = Number(thresholdInput.value);
    if (thresholdInput.value !== '' && v >= 0) bot.thresholdPct = v;
    thresholdInput.value = bot.thresholdPct;
    render();
  });
  sizeInput.addEventListener('change', () => {
    const v = Number(sizeInput.value);
    if (v >= 0.0001) bot.size = Math.round(v * 1e4) / 1e4;
    sizeInput.value = bot.size;
    render();
  });

  $('bot-initial-usdt').textContent = `Initial: ${money(START_USDT)}`;
  $('bot-initial-btc').textContent = `Initial: ${START_BTC.toFixed(4)}`;
  $('bot-initial-equity').textContent = `Initial: ${money(START_USDT)}`;
  render();

  return {
    /** Called by app.js on every tick with the newest closed candle and the LSTM forecast. */
    update(candle) {
      price = candle.price;
      forecastPct = (candle.forecastPrice / candle.price - 1) * 100;
      bot.onCandle(candle);
      render();
    },
    /** Called by app.js when the timeframe dropdown changes. */
    setTimeframe(next) {
      bot.skipCurrentCandle();
      bot.thresholdPct = DEFAULT_THRESHOLD[next];
      thresholdInput.value = bot.thresholdPct;
      forecastPct = null;
      render();
    },
  };
}
