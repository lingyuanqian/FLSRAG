import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private stripe: Stripe;

  constructor(private configService: ConfigService) {
    const stripeSecretKey = this.configService.get<string>('STRIPE_SECRET_KEY');
    if (stripeSecretKey) {
      this.stripe = new Stripe(stripeSecretKey, {
        apiVersion: '2023-10-16',
      });
    }
  }

  async createPaymentIntent(amount: number, currency: string = 'usd', metadata?: any) {
    if (!this.stripe) {
      throw new BadRequestException('支付服务未配置');
    }

    try {
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(amount * 100), // Convert to cents
        currency,
        metadata,
        automatic_payment_methods: {
          enabled: true,
        },
      });

      return {
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
      };
    } catch (error) {
      this.logger.error('创建支付意图失败:', error);
      throw new BadRequestException('创建支付失败');
    }
  }

  async confirmPayment(paymentIntentId: string) {
    if (!this.stripe) {
      throw new BadRequestException('支付服务未配置');
    }

    try {
      const paymentIntent = await this.stripe.paymentIntents.retrieve(paymentIntentId);
      
      return {
        id: paymentIntent.id,
        status: paymentIntent.status,
        amount: paymentIntent.amount / 100,
        currency: paymentIntent.currency,
        metadata: paymentIntent.metadata,
      };
    } catch (error) {
      this.logger.error('确认支付失败:', error);
      throw new BadRequestException('确认支付失败');
    }
  }

  async createPayout(
    accountId: string,
    amount: number,
    currency: string = 'usd'
  ) {
    if (!this.stripe) {
      throw new BadRequestException('支付服务未配置');
    }

    try {
      const transfer = await this.stripe.transfers.create({
        amount: Math.round(amount * 100),
        currency,
        destination: accountId,
      });

      return {
        id: transfer.id,
        amount: transfer.amount / 100,
        currency: transfer.currency,
        status: 'completed',
      };
    } catch (error) {
      this.logger.error('创建转账失败:', error);
      throw new BadRequestException('转账失败');
    }
  }

  async handleWebhook(signature: string, payload: Buffer) {
    if (!this.stripe) {
      throw new BadRequestException('支付服务未配置');
    }

    const webhookSecret = this.configService.get<string>('STRIPE_WEBHOOK_SECRET');
    if (!webhookSecret) {
      throw new BadRequestException('Webhook密钥未配置');
    }

    try {
      const event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        webhookSecret
      );

      // Handle different event types
      switch (event.type) {
        case 'payment_intent.succeeded':
          await this.handlePaymentSuccess(event.data.object as Stripe.PaymentIntent);
          break;
        case 'payment_intent.payment_failed':
          await this.handlePaymentFailure(event.data.object as Stripe.PaymentIntent);
          break;
        default:
          this.logger.log(`未处理的webhook事件类型: ${event.type}`);
      }

      return { received: true };
    } catch (error) {
      this.logger.error('处理webhook失败:', error);
      throw new BadRequestException('Webhook处理失败');
    }
  }

  private async handlePaymentSuccess(paymentIntent: Stripe.PaymentIntent) {
    this.logger.log(`支付成功: ${paymentIntent.id}`);
    
    // TODO: Update transaction status in database
    // TODO: Trigger license activation
    // TODO: Send confirmation email
  }

  private async handlePaymentFailure(paymentIntent: Stripe.PaymentIntent) {
    this.logger.log(`支付失败: ${paymentIntent.id}`);
    
    // TODO: Update transaction status in database
    // TODO: Send failure notification
  }

  async createConnectedAccount(userId: string, accountInfo: {
    email: string;
    country: string;
    businessType?: string;
  }) {
    if (!this.stripe) {
      throw new BadRequestException('支付服务未配置');
    }

    try {
      const account = await this.stripe.accounts.create({
        type: 'express',
        email: accountInfo.email,
        country: accountInfo.country,
        business_type: accountInfo.businessType as any || 'individual',
      });

      return {
        accountId: account.id,
        onboardingUrl: await this.createAccountLink(account.id, userId),
      };
    } catch (error) {
      this.logger.error('创建连接账户失败:', error);
      throw new BadRequestException('创建账户失败');
    }
  }

  private async createAccountLink(accountId: string, userId: string) {
    const accountLink = await this.stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${this.configService.get('FRONTEND_URL')}/dashboard/payments/refresh`,
      return_url: `${this.configService.get('FRONTEND_URL')}/dashboard/payments/success`,
      type: 'account_onboarding',
    });

    return accountLink.url;
  }
}