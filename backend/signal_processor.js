const signals = [];

/**
 * Logic: Must open a position when there are 2 consecutive alerts 
 * in same direction within 3 minutes.
 * Alert structure: { direction: 'buy'|'sell', price: number, timestamp: number }
 */
function processSignal(alert) {
    const now = Date.now();
    const threeMinutesAgo = now - 3 * 60 * 1000;

    // Filter recent signals in the same direction
    const recentSameDirection = signals.filter(s =>
        s.direction === alert.direction && s.timestamp >= threeMinutesAgo
    );

    signals.push({ ...alert, timestamp: now });

    // If we have at least one previous signal in the same direction within 3 mins
    if (recentSameDirection.length > 0) {
        return {
            shouldTrade: true,
            direction: alert.direction,
            entryPrice: alert.price
        };
    }

    return { shouldTrade: false };
}

function parseTradingViewAlert(message) {
    /**
     * Expected Format:
     * 판테라 파랑별 [3] : 매수 
     * 종목 : BYBIT:BTCUSDT.P
     * 봉 : 1분
     * 가격 : 68760
     */
    try {
        const lines = message.split('\n').map(l => l.trim());
        const directionLine = lines.find(l => l.includes('매수') || l.includes('매도'));
        const priceLine = lines.find(l => l.includes('가격'));

        if (!directionLine || !priceLine) return null;

        const direction = directionLine.includes('매수') ? 'buy' : 'sell';
        const price = parseFloat(priceLine.split(':')[1].trim());

        return { direction, price };
    } catch (e) {
        console.error('Error parsing alert:', e);
        return null;
    }
}

module.exports = { processSignal, parseTradingViewAlert };
