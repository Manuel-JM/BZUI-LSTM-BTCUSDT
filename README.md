# BTC/USDT LSTM paper-trading bot

A browser app that trains a tiny LSTM on live BTC/USDT prices, forecasts the next 20 candles and trades on that forecast with a dummy account.

**Simulation only.** The account is a JavaScript object. There is no exchange account, no testnet, no API key and no real money. The app only reads Binance's public price data.

## Project overview

This project extends the course reference repository, [msuiit-ph/BZUI-LSTM-BTCUSDT](https://github.com/msuiit-ph/BZUI-LSTM-BTCUSDT). The reference app fetches candles, trains `TinyLSTM` and draws the forecast. This version adds a virtual wallet, a trading bot and a dashboard panel.

| File | Status | What it does |
| --- | --- | --- |
| `tiny-lstm.js` | Unchanged | LSTM cell with forget, input, candidate and output gates, trained with BPTT |
| `unroll-graph.js` | Unchanged | Draws the unrolled LSTM network |
| `app.js` | Extended | Fetches candles, trains, forecasts and passes each result to the bot |
| `index.html` | Extended | Adds the "Dummy account and bot" card |
| `wallet.js` | New | Dummy account: balances, position, equity, profit/loss and reset |
| `trading-bot.js` | New | BUY / SELL / HOLD rule, order execution and trade history |
| `bot-panel.js` | New | Connects the bot to the buttons, balances and trade table |

How data moves through the app:

1. `fetchCandles()` gets the latest candles and keeps only the closed ones.
2. `trainAndForecast()` trains the LSTM when a new candle has closed, then projects 20 prices.
3. The bot compares the last forecast price with the latest close.
4. The bot decides BUY, SELL or HOLD, and updates the wallet if there is a trade.

## Dummy account and trading strategy

### Virtual wallet

The wallet starts with 10,000.00 USDT and 0 BTC. After each order it updates both balances.

- **Position:** "Holding BTC" when the BTC balance is above zero, otherwise "Holding cash".
- **Total equity:** `USDT + BTC × latest close`
- **Net profit/loss:** `total equity - 10,000`
- **Reset account:** stops the bot, restores the starting balance and clears the trade history.

### Trading rule

```
predicted move % = (20th forecast price / latest close - 1) × 100
```

| Signal | Condition | Order |
| --- | --- | --- |
| BUY | Predicted move is above `+threshold` and there is enough USDT | Buy 0.01 BTC |
| SELL | Predicted move is below `-threshold` and BTC is held | Sell 0.01 BTC, or all BTC if less is held |
| HOLD | Anything else | None |

Each closed candle is checked once. Orders fill at that candle's closing price. After pressing Start, the bot waits for the next new candle, so it never trades on an old one. The bot can buy again on later candles while the signal stays above the threshold and USDT remains.

### Hyperparameters

| Parameter | Value |
| --- | --- |
| Symbol | BTCUSDT |
| Timeframe | 1s by default (selectable, 1s to 1d) |
| Candles loaded | 300 |
| Window | 20 candles |
| Horizon | 20 candles |
| Epochs per new candle | 30 |
| Learning rate | 0.005 |
| Starting balance | 10,000.00 USDT, 0 BTC |
| Signal threshold | ±0.01% on 1s, ±0.05% on 1m (editable on the page) |
| Order size | 0.01 BTC (editable on the page) |

The 1s threshold is smaller because prices move much less in 20 seconds than in 20 minutes.

## How to run

You need a modern browser, an internet connection and a local web server. The app uses JavaScript modules, so opening `index.html` by double-clicking does not work.

1. Clone the repository:

   ```
   git clone https://github.com/Manuel-JM/BZUI-LSTM-BTCUSDT.git
   cd BZUI-LSTM-BTCUSDT
   ```

2. Start a server. Either use the **Live Server** extension in VS Code (right-click `index.html`, then **Open with Live Server**), or run:

   ```
   python -m http.server 8000
   ```

3. With the Python server, open <http://localhost:8000>. Live Server opens the page for you.
4. Wait for the chart to load, then press **Start** in the "Dummy account and bot" card.
5. Press **Stop** to pause or **Reset account** to start again.

## Test results and screenshots

Test run: 27 December 2026, 1s timeframe, 300 candles, window 20, threshold ±0.01%, order size 0.01 BTC.

Screenshots 1 and 2 and the results table come from the same run. Screenshot 3 was taken in a separate session on the same day with the same settings, so the balances and trades visible in it are different.

### 1. Dummy account and portfolio summary

![Dummy account showing initial and updated balances](screenshots/1-account.png)

### 2. Simulated trade log

The table scrolls on the page, so this image shows the newest trades.

![Table of simulated trades](screenshots/2-trades.png)

### 3. LSTM forecast chart and network views

![Price chart with LSTM forecast, gate values and unrolled network](screenshots/3-forecast-network.png)

### Analysis

These results are for the run in screenshots 1 and 2. The MAPE values were read from the page during that run, at 06:15:59 UTC.

| Result | Value |
| --- | --- |
| Candles checked | 204 |
| BUY / SELL / HOLD | 20 / 0 / 184 |
| Final USDT balance | 149.55 USDT |
| Final BTC balance | 0.2000 BTC |
| Final equity | 10,003.54 USDT |
| Net profit/loss | +3.54 USDT (+0.035%) |
| LSTM MAPE | 0.001% |
| Repeat-last-close MAPE | 0.001% |

- **Trades:** The bot held for the first 111 or more candles because the predicted move stayed inside ±0.01%. It then made 20 BUY orders between 06:13:53 and 06:14:40 UTC, while the price was rising and the forecast was above +0.01%.
- **Why it stopped buying:** Each order used about 493 USDT. After 20 orders only 149.55 USDT was left, so later BUY signals became HOLD.
- **No SELL orders:** The forecast did not fall below -0.01% on any candle checked while the bot held BTC. The SELL rule was therefore not triggered in this run.
- **Profit:** The +3.54 USDT is unrealised, because the bot still held 0.2 BTC when it was stopped. It comes from BTC rising above the average buying price of about 49,252 USDT.
- **Model accuracy:** The LSTM and the repeat-last-close baseline had the same error to three decimal places. This run gives no evidence that the LSTM predicts better than assuming the price stays the same, and one short run in a rising market does not show that the strategy is profitable.

## Limitations

- The LSTM has 14 parameters and short-interval prices are very noisy, so its forecasts are not reliable.
- Trading fees, spread and slippage are not simulated. Real results would be worse.
- Balances and trades are kept in memory only, so reloading the page clears them.
- Model weights start at random values, so each run is different.

## Credits

Based on [msuiit-ph/BZUI-LSTM-BTCUSDT](https://github.com/msuiit-ph/BZUI-LSTM-BTCUSDT) (MIT License). Interface built with [bzUI](https://github.com/bonezegei/bzUI).
