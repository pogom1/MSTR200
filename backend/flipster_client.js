const axios = require('axios');
const crypto = require('crypto');
const { getSettings } = require('./storage');
const { logEvent } = require('./logger');

const BASE_URL = 'https://trading-api.flipster.io';

/**
 * Generates HMAC-SHA256 signature for Flipster API
 */
function generateSignature(secret, method, path, expires, body = '') {
    const message = method.toUpperCase() + path + expires + body;
    return crypto.createHmac('sha256', secret).update(message).digest('hex');
}

/**
 * Helper to make authenticated requests to Flipster
 */
async function flipsterRequest(method, path, data = null) {
    const settings = getSettings();
    const apiKey = settings.flipster_api_key;
    const apiSecret = settings.flipster_api_secret;

    if (!apiKey || !apiSecret) {
        throw new Error('Flipster API credentials missing');
    }

    const expires = Math.floor(Date.now() / 1000) + 60; // 60 seconds from now
    const bodyStr = data ? JSON.stringify(data) : '';
    const signature = generateSignature(apiSecret, method, '/api/v1' + path, expires, bodyStr);

    const headers = {
        'api-key': apiKey,
        'api-expires': expires.toString(),
        'api-signature': signature,
        'Content-Type': 'application/json'
    };

    try {
        const response = await axios({
            method,
            url: `${BASE_URL}/api/v1${path}`,
            headers,
            data
        });
        return response.data;
    } catch (error) {
        const msg = error.response?.data?.message || error.message;
        console.error(`Flipster API Error (${path}):`, msg);
        throw new Error(msg);
    }
}

async function placeOrder(direction, entryPrice) {
    const settings = getSettings();
    const symbol = 'BTC-PERP'; // Flipster symbol format
    const side = direction === 'buy' ? 'buy' : 'sell';
    const qty = settings.position_size.toString();

    // 1. Place the Limit Order
    const orderData = {
        symbol,
        side,
        type: 'limit',
        price: entryPrice.toString(),
        quantity: qty
    };

    logEvent('ORDER_PLACE', `Flipster ${side} order for ${symbol} at ${entryPrice}`);

    try {
        const orderRes = await flipsterRequest('POST', '/trade/order', orderData);

        // 2. Set TP/SL (Separate calls if required, but some APIs might handle it)
        // Flipster docs suggest setting trigger orders for TP/SL
        const slPrice = direction === 'buy' ?
            (entryPrice * (1 - settings.sl_percent / 100)).toFixed(2) :
            (entryPrice * (1 + settings.sl_percent / 100)).toFixed(2);

        const tpPrice = direction === 'buy' ?
            (entryPrice * (1 + settings.tp_percent / 100)).toFixed(2) :
            (entryPrice * (1 - settings.tp_percent / 100)).toFixed(2);

        // Place Stop-Market for SL
        await flipsterRequest('POST', '/trade/order', {
            symbol,
            side: side === 'buy' ? 'sell' : 'buy',
            type: 'stop_market',
            triggerPrice: slPrice,
            reduceOnly: true,
            quantity: qty
        });

        // Place Stop-Market (as Take Profit)
        await flipsterRequest('POST', '/trade/order', {
            symbol,
            side: side === 'buy' ? 'sell' : 'buy',
            type: 'stop_market',
            triggerPrice: tpPrice,
            reduceOnly: true,
            quantity: qty
        });

        logEvent('ORDER_SUCCESS', `Flipster orders placed with SL: ${slPrice}, TP: ${tpPrice}`);
        return orderRes;
    } catch (error) {
        logEvent('ORDER_ERROR', error.message);
        throw error;
    }
}

async function closePosition() {
    const symbol = 'BTC-PERP';
    try {
        const posInfo = await getPositionInfo();
        if (!posInfo) return { message: 'No open position' };

        const side = posInfo.side === 'long' ? 'sell' : 'buy';
        const qty = posInfo.quantity;

        const res = await flipsterRequest('POST', '/trade/order', {
            symbol,
            side,
            type: 'market',
            quantity: qty,
            reduceOnly: true
        });

        logEvent('POSITION_CLOSE', `Flipster Market Close for ${qty} ${symbol}`);
        return res;
    } catch (error) {
        logEvent('CLOSE_ERROR', error.message);
        throw error;
    }
}

async function getWalletBalance() {
    try {
        const res = await flipsterRequest('GET', '/account/balance');
        // Assuming response has an array or object with USDT balance
        const usdt = res.data?.find(b => b.asset === 'USDT') || { balance: '0' };
        return {
            wallet_balance: usdt.balance,
            usdt_available: usdt.available || usdt.balance
        };
    } catch (error) {
        console.error('Flipster Balance Error:', error);
        return null;
    }
}

async function getPositionInfo() {
    const symbol = 'BTC-PERP';
    try {
        const res = await flipsterRequest('GET', '/account/positions');
        // Find the active position for BTC-PERP
        const position = res.data?.find(p => p.symbol === symbol && parseFloat(p.quantity) > 0);
        return position || null;
    } catch (error) {
        console.error('Flipster Position Error:', error);
        return null;
    }
}

async function getClosedPnL() {
    try {
        // Flipster might have a different name for this endpoint
        const res = await flipsterRequest('GET', '/account/pnl/history', { limit: 10 });
        return res.data || [];
    } catch (error) {
        return [];
    }
}

module.exports = { placeOrder, closePosition, getWalletBalance, getPositionInfo, getClosedPnL };
