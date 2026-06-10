// Directly test Flutterwave API with our keys
import { readFileSync } from 'fs';

// Parse .env manually
const envRaw = readFileSync('.env', 'utf-8');
const env = {};
for (const line of envRaw.split('\n')) {
  const [key, ...rest] = line.split('=');
  if (key && rest.length) env[key.trim()] = rest.join('=').trim().replace(/^"|"$/g, '');
}

const secretKey = env.FLW_SECRET_KEY;
console.log('FLW_SECRET_KEY loaded:', secretKey ? `${secretKey.slice(0, 15)}...` : 'MISSING');
console.log('FLW_PUBLIC_KEY loaded:', env.FLW_PUBLIC_KEY ? `${env.FLW_PUBLIC_KEY.slice(0, 15)}...` : 'MISSING');
console.log('NEXTAUTH_URL:', env.NEXTAUTH_URL);
console.log('');

// Test Flutterwave payment init
console.log('Testing Flutterwave createPayment API...');
const txRef = `test_${Date.now()}`;
try {
  const res = await fetch('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      tx_ref: txRef,
      amount: 1000,
      currency: 'NGN',
      redirect_url: 'http://localhost:3000/test',
      customer: { email: 'test@sellsnap.app', name: 'Test Buyer' },
      customizations: { title: 'SellSnap Test', description: 'Test Item' },
    }),
  });

  const data = await res.json();
  console.log('HTTP Status:', res.status);
  console.log('Response:', JSON.stringify(data, null, 2));
} catch (e) {
  console.error('Network error:', e.message);
}
