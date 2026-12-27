// Turns LSTM forecasts into BUY / SELL / HOLD decisions and fills them against the dummy wallet.

/**
 * Pure decision rule.
 * changePct: predicted move in %, thresholdPct: positive number in %, size: order size in BTC.
 */
export function decide({ changePct, thresholdPct, size, price, wallet }) {
  if (changePct > thresholdPct) {
    return wallet.canBuy(size, price)
      ? { signal: 'BUY', qty: size, reason: 'forecast is above the BUY threshold' }
      : { signal: 'HOLD', qty: 0, reason: 'forecast says BUY, but there is not enough USDT' };
  }
  if (changePct < -thresholdPct) {
    return wallet.btc > 0
      ? { signal: 'SELL', qty: Math.min(size, wallet.btc), reason: 'forecast is below the SELL threshold' }
      : { signal: 'HOLD', qty: 0, reason: 'forecast says SELL, but no BTC is held' };
  }
  return { signal: 'HOLD', qty: 0, reason: 'forecast is inside the threshold' };
}

export class TradingBot {
  constructor({ wallet, thresholdPct, size }) {
    this.wallet = wallet;
    this.thresholdPct = thresholdPct;
    this.size = size;
    this.running = false;
    this.clear();
  }

  clear() {
    this.trades = []; // in-memory trade history, oldest first
    this.counts = { BUY: 0, SELL: 0, HOLD: 0 };
    this.lastDecision = null;
    this.lastTime = null; // null means "wait for the next new candle before trading"
  }

  start() {
    this.running = true;
    this.lastTime = null;
  }

  stop() {
    this.running = false;
  }

  /** Stops the bot, restores the starting balance and empties the history. */
  reset() {
    this.stop();
    this.wallet.reset();
    this.clear();
  }

  /** Call after the timeframe changes, so an old candle is never traded. */
  skipCurrentCandle() {
    this.lastTime = null;
  }

  /**
   * Call on every tick. Each closed candle is evaluated once.
   * time: candle open time, closeTime: candle close time, price: its close, forecastPrice: LSTM forecast.
   */
  onCandle({ time, closeTime, price, forecastPrice }) {
    if (!this.running) return null;
    if (this.lastTime === null) {
      this.lastTime = time; // this candle closed before the bot started
      return null;
    }
    if (time <= this.lastTime) return null;
    this.lastTime = time;

    const changePct = (forecastPrice / price - 1) * 100;
    if (!Number.isFinite(changePct)) return null;

    const { wallet, thresholdPct, size } = this;
    const { signal, qty, reason } = decide({ changePct, thresholdPct, size, price, wallet });
    if (signal === 'BUY') wallet.buy(qty, price);
    if (signal === 'SELL') wallet.sell(qty, price);

    this.counts[signal] += 1;
    this.lastDecision = { signal, reason, changePct, time: closeTime };
    if (signal !== 'HOLD') {
      this.trades.push({
        time: closeTime, side: signal, price, qty, changePct,
        usdt: wallet.usdt, btc: wallet.btc, equity: wallet.equity(price),
      });
    }
    return this.lastDecision;
  }
}
