import jwt from 'jsonwebtoken';
import 'dotenv/config';

const secret = process.env.WIDGET_JWT_SECRET || 'vami_secret_default_123';
const agentId = 'agent_test_debug';

const token = jwt.sign(
    { 
        agentId, 
        scope: 'widget',
        iat: Math.floor(Date.now() / 1000) 
    }, 
    secret,
    { expiresIn: '24h' }
);

console.log('\n--- vami DEVELOPER TEST TOKEN ---');
console.log(token);
console.log('---------------------------------\n');
console.log('Copy this token and use it in your server-check.html URL:');
console.log(`ws://localhost:3000/voice?token=${token}\n`);
