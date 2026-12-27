// In-code dummy account. Everything lives in this JavaScript object: no exchange, no API key, no real funds.

export const START_USDT = 10000;
export const START_BTC = 0;

const round8 = (v) => Math.round(v * 1e8) / 1e8; // avoids drift such as 0.01 + 0.02 = 0.030000000000000002

export class Wallet {
  constructor(usdt = START_USDT, btc = START_BTC) {
    this.start = { usdt, btc };
    this.reset();
  }

  /** Restores the starting balance. */
  reset() {
    this.usdt = this.start.usdt;
    this.btc = this.start.btc;
  }

  /** 'BTC' while any BTC is held, otherwise 'CASH'. */
  get position() {
    return this.btc > 0 ? 'BTC' : 'CASH';
  }

  /** Total value in USDT at the given BTC price. */
  equity(price) {
    return this.usdt + this.btc * price;
  }

  /** Net profit or loss in USDT against the starting USDT balance. */
  pnl(price) {
    return this.equity(price) - this.start.usdt;
  }

  canBuy(qty, price) {
    return qty > 0 && this.usdt >= qty * price;
  }

  buy(qty, price) {
    if (!this.canBuy(qty, price)) throw new Error('Not enough dummy USDT');
    this.usdt = round8(this.usdt - qty * price);
    this.btc = round8(this.btc + qty);
  }

  sell(qty, price) {
    if (!(qty > 0) || qty > this.btc) throw new Error('Not enough dummy BTC');
    this.btc = round8(this.btc - qty);
    this.usdt = round8(this.usdt + qty * price);
  }
}
