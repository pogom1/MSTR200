const fs = require('fs');
const path = require('path');

const SETTINGS_FILE = path.join(__dirname, '../settings.json');

const defaultSettings = {
    sl_percent: 1,
    tp_percent: 2,
    position_size: 0.01, // BTC
    force_close_minutes: 60,
    flipster_api_key: '',
    flipster_api_secret: '',
    use_testnet: true
};

function getSettings() {
    if (!fs.existsSync(SETTINGS_FILE)) {
        fs.writeFileSync(SETTINGS_FILE, JSON.stringify(defaultSettings, null, 2));
    }
    const data = fs.readFileSync(SETTINGS_FILE, 'utf8');
    return JSON.parse(data);
}

function updateSettings(newSettings) {
    const current = getSettings();
    const updated = { ...current, ...newSettings };
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(updated, null, 2));
    return updated;
}

module.exports = { getSettings, updateSettings };
