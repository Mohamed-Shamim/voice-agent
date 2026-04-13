import { query } from './api/db.js';

async function fixApiKeys() {
    try {
        console.log("Fixing api_keys table schema...");
        await query('ALTER TABLE public.api_keys ALTER COLUMN user_id TYPE TEXT USING user_id::TEXT;');
        console.log("Done.");
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

fixApiKeys();
