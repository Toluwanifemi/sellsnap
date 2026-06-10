import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

import { getEnv } from '@/lib/env';
import { logger } from '@/lib/logger';

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    const env = getEnv();
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

type PaymentNotificationData = {
  sellerEmail: string;
  sellerName: string;
  productName: string;
  amount: string;
  buyerEmail?: string;
};

export async function sendPaymentNotification(data: PaymentNotificationData) {
  try {
    const env = getEnv();
    await getTransporter().sendMail({
      from: env.EMAIL_FROM,
      to: data.sellerEmail,
      subject: `Payment received for ${data.productName}`,
      html: `
        <div style="font-family: 'Inter', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 16px;">
          <h1 style="color: #00D672; font-size: 24px; margin-bottom: 8px;">SellSnap</h1>
          <h2 style="color: #1C1C1C; font-size: 20px; margin-bottom: 16px;">You received a payment!</h2>
          <div style="background: #F5F5F5; border-radius: 12px; padding: 24px; margin-bottom: 24px;">
            <p style="color: #474747; margin: 0 0 8px;"><strong>Product:</strong> ${data.productName}</p>
            <p style="color: #474747; margin: 0 0 8px;"><strong>Amount:</strong> ${data.amount}</p>
            ${data.buyerEmail ? `<p style="color: #474747; margin: 0;"><strong>Buyer:</strong> ${data.buyerEmail}</p>` : ''}
          </div>
          <p style="color: #6B6B6B; font-size: 14px;">Log in to your SellSnap dashboard to view the full order details.</p>
        </div>
      `,
    });
  } catch (error) {
    logger.error('email.payment_notification.failed', {
      error: error instanceof Error ? error.message : String(error),
      sellerEmail: data.sellerEmail,
    });
  }
}

type BuyerReceiptData = {
  buyerEmail: string;
  productName: string;
  amount: string;
  transactionReference: string;
};

export async function sendBuyerReceipt(data: BuyerReceiptData) {
  try {
    const env = getEnv();
    await getTransporter().sendMail({
      from: env.EMAIL_FROM,
      to: data.buyerEmail,
      subject: `Receipt — ${data.productName}`,
      html: `
        <div style="font-family: 'Inter', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 16px;">
          <h1 style="color: #00D672; font-size: 24px; margin-bottom: 8px;">SellSnap</h1>
          <h2 style="color: #1C1C1C; font-size: 20px; margin-bottom: 16px;">Payment Successful!</h2>
          <div style="background: #F5F5F5; border-radius: 12px; padding: 24px; margin-bottom: 24px;">
            <p style="color: #474747; margin: 0 0 8px;"><strong>Product:</strong> ${data.productName}</p>
            <p style="color: #474747; margin: 0 0 8px;"><strong>Amount Paid:</strong> ${data.amount}</p>
            <p style="color: #474747; margin: 0;"><strong>Reference:</strong> ${data.transactionReference}</p>
          </div>
          <p style="color: #474747; font-size: 16px;">Thank you for buying from us!</p>
          <p style="color: #6B6B6B; font-size: 14px; margin-top: 24px;">If you have any questions, please contact the seller directly.</p>
        </div>
      `,
    });
  } catch (error) {
    logger.error('email.buyer_receipt.failed', {
      error: error instanceof Error ? error.message : String(error),
      buyerEmail: data.buyerEmail,
    });
  }
}

type PasswordResetData = {
  email: string;
  token: string;
};

export async function sendPasswordResetEmail(data: PasswordResetData) {
  try {
    const env = getEnv();
    const resetUrl = `${env.NEXTAUTH_URL}/auth/reset-password/${data.token}`;

    await getTransporter().sendMail({
      from: env.EMAIL_FROM,
      to: data.email,
      subject: 'Reset your SellSnap password',
      html: `
        <div style="font-family: 'Inter', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 16px;">
          <h1 style="color: #00D672; font-size: 24px; margin-bottom: 8px;">SellSnap</h1>
          <h2 style="color: #1C1C1C; font-size: 20px; margin-bottom: 16px;">Reset your password</h2>
          <p style="color: #474747; margin-bottom: 24px;">Click the button below to reset your password. This link expires in 1 hour.</p>
          <a href="${resetUrl}" style="display: inline-block; background-color: #00D672; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; margin-bottom: 24px;">Reset password</a>
          <p style="color: #6B6B6B; font-size: 14px;">If you didn't request a password reset, you can safely ignore this email.</p>
        </div>
      `,
    });
  } catch (error) {
    logger.error('email.password_reset.failed', {
      error: error instanceof Error ? error.message : String(error),
      email: data.email,
    });
  }
}
