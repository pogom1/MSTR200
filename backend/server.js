const express = require('express');
const cors = require('cors');
const { getSettings, updateSettings } = require('./storage');
const { processSignal, parseTradingViewAlert } = require('./signal_processor');
const { placeOrder, closePosition, getWalletBalance, getPositionInfo, getClosedPnL } = require('./flipster_client');
const { logEvent } = require('./logger');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.text()); // TradingView might send plaintext

// Health Check / Debugging
app.get('/', (req, res) => res.send('Bybit Bot Server is Running!'));
app.get('/webhook', (req, res) => res.send('Webhook endpoint is active. Use POST to send alerts.'));

const alertLog = [];

let forceCloseTimeout = null;

function resetForceCloseTimer() {
    if (forceCloseTimeout) clearTimeout(forceCloseTimeout);

    const settings = getSettings();
    const ms = settings.force_close_minutes * 60 * 1000;

    console.log(`Setting force close timer for ${settings.force_close_minutes} minutes`);

    forceCloseTimeout = setTimeout(async () => {
        console.log('Force close timer triggered!');
        try {
            await closePosition();
        } catch (e) {
            console.error('Failed to force close:', e);
        }
    }, ms);
}

// Webhook endpoint for TradingView
app.post('/webhook', async (req, res) => {
    const message = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    console.log('Received Alert:', message);
    logEvent('ALERT_RECEIVED', message);

    alertLog.unshift({
        time: new Date().toLocaleTimeString(),
        message: message.substring(0, 200) + (message.length > 200 ? '...' : '')
    });
    if (alertLog.length > 50) alertLog.pop();

    const alert = parseTradingViewAlert(message);
    if (!alert) {
        return res.status(400).send('Invalid alert format');
    }

    const decision = processSignal(alert);
    if (decision.shouldTrade) {
        try {
            // Check if we already have an open position
            const activePosition = await getPositionInfo();
            if (activePosition && parseFloat(activePosition.size) > 0) {
                const logMsg = `[SKIP] Signal matched (${decision.direction}), but a position is already active.`;
                console.log(logMsg);
                logEvent('TRADE_SKIP', logMsg);
                alertLog.unshift({ time: new Date().toLocaleTimeString(), message: logMsg });
                return res.send('Trade skipped: Position already active');
            }

            console.log(`Signal Match! Trading ${decision.direction} at ${decision.entryPrice}`);
            await placeOrder(decision.direction, decision.entryPrice);
            resetForceCloseTimer();
        } catch (e) {
            console.error('Order placement/check failed:', e);
        }
    } else {
        console.log('Wait for more signals...');
    }

    res.send('Alert processed');
});

// API for Dashboard Settings
app.get('/api/settings', (req, res) => {
    res.json(getSettings());
});

app.get('/api/stats', async (req, res) => {
    try {
        const [balance, position, pnl] = await Promise.all([
            getWalletBalance(),
            getPositionInfo(),
            getClosedPnL()
        ]);
        res.json({ balance, position, pnl, alertLog });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/settings', (req, res) => {
    const updated = updateSettings(req.body);
    res.json(updated);
});

// Manual force close
app.post('/api/force-close', async (req, res) => {
    try {
        const result = await closePosition();
        res.json(result);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Bot Server running on port ${PORT}`);
});
