const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');

const LOG_FILE = path.join(__dirname, '../bot_events.csv');
const CREDENTIALS_FILE = path.join(__dirname, '../credentials.json');

// Ensure log file exists with header
if (!fs.existsSync(LOG_FILE)) {
    fs.writeFileSync(LOG_FILE, 'Timestamp,Event,Details\n');
}

/**
 * Appends a log entry localy and attempts to sync to Google Drive
 */
function logEvent(event, details) {
    const timestamp = new Date().toISOString();
    const row = `"${timestamp}","${event}","${details.replace(/"/g, '""')}"\n`;

    fs.appendFileSync(LOG_FILE, row);
    console.log(`[LOG] ${event}: ${details}`);

    // Trigger background sync
    syncToGDrive().catch(err => {
        // Silently fail sync if credentials or network aren't ready
        // We don't want to crash the bot if GDrive is unavailable
    });
}

/**
 * Headless sync to Google Drive using Service Account
 */
async function syncToGDrive() {
    if (!fs.existsSync(CREDENTIALS_FILE)) {
        return; // No credentials, no sync
    }

    try {
        const auth = new google.auth.GoogleAuth({
            keyFile: CREDENTIALS_FILE,
            scopes: ['https://www.googleapis.com/auth/drive.file'],
        });

        const drive = google.drive({ version: 'v3', auth });

        // 1. Check if file already exists in Drive
        const listRes = await drive.files.list({
            q: "name='bot_events.csv' and trashed=false",
            fields: 'files(id, name)',
        });

        const fileId = listRes.data.files[0]?.id;
        const media = {
            mimeType: 'text/csv',
            body: fs.createReadStream(LOG_FILE),
        };

        if (fileId) {
            // Update existing file
            await drive.files.update({
                fileId: fileId,
                media: media,
            });
        } else {
            // Create new file
            await drive.files.create({
                requestBody: {
                    name: 'bot_events.csv',
                    mimeType: 'text/csv',
                },
                media: media,
            });
        }
    } catch (error) {
        console.error('[GDrive Sync Error]', error.message);
    }
}

module.exports = { logEvent };
