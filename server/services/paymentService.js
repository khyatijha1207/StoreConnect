import { env } from '../config/env.js';

export function getPaymentGatewayStatus() {
  const razorpayConfigured = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
  return {
    codAvailable: true,
    onlinePayment: {
      provider: 'Razorpay',
      configured: razorpayConfigured,
      message: razorpayConfigured
        ? 'Razorpay credentials detected and ready.'
        : 'Online payment gateway is configuration-ready. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env to enable live online payments. Cash on Delivery is active.',
    },
  };
}
