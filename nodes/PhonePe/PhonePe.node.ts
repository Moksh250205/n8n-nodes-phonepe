import type {
    IExecuteFunctions,
    INodeExecutionData,
    INodeType,
    INodeTypeDescription,
    IRequestOptions,
} from 'n8n-workflow';

import { generateXVerify } from './GenericFunctions';

export class PhonePe implements INodeType {
    description: INodeTypeDescription = {
        displayName: 'PhonePe',
        name: 'phonePe',
        icon: 'file:phonepe.svg',
        group: ['transform'],
        version: 1,
        subtitle: '={{$parameter["operation"]}}',
        description: 'Consume PhonePe Payment API',
        defaults: {
            name: 'PhonePe',
        },
        inputs: ['main'],
        outputs: ['main'],
        credentials: [
            {
                name: 'phonePeApi',
                required: true,
            },
        ],
        properties: [
            {
                displayName: 'Operation',
                name: 'operation',
                type: 'options',
                noDataExpression: true,
                options: [
                    {
                        name: 'Create Payment Link',
                        value: 'createLink',
                        description: 'Generate a payment link for customers',
                    },
                    {
                        name: 'Check Payment Status',
                        value: 'checkStatus',
                        description: 'Check the status of a payment transaction',
                    },
                    {
                        name: 'Refund Payment',
                        value: 'refund',
                        description: 'Initiate a refund for a completed payment',
                    },
                    {
                        name: 'Verify Webhook',
                        value: 'verifyWebhook',
                        description: 'Verify authenticity of PhonePe webhook callback',
                    },
                ],
                default: 'createLink',
            },
            // --- Fields for Create Payment Link ---
            {
                displayName: 'Merchant Transaction ID',
                name: 'merchantTransactionId',
                type: 'string',
                default: '',
                required: true,
                displayOptions: {
                    show: {
                        operation: ['createLink', 'checkStatus'],
                    },
                },
                description: 'Unique ID for the transaction (alphanumeric, max 35 chars)',
            },
            {
                displayName: 'Amount (INR)',
                name: 'amount',
                type: 'number',
                default: 100,
                required: true,
                displayOptions: {
                    show: {
                        operation: ['createLink'],
                    },
                },
                description: 'Amount to charge in Indian Rupees',
            },
            {
                displayName: 'Redirect URL',
                name: 'redirectUrl',
                type: 'string',
                default: 'https://webhook.site/',
                displayOptions: {
                    show: {
                        operation: ['createLink'],
                    },
                },
                description: 'URL to redirect after payment completion',
            },
            {
                displayName: 'Callback URL',
                name: 'callbackUrl',
                type: 'string',
                default: 'https://webhook.site/',
                displayOptions: {
                    show: {
                        operation: ['createLink'],
                    },
                },
                description: 'URL to receive payment status callbacks',
            },
            // --- Fields for Refund ---
            {
                displayName: 'Original Transaction ID',
                name: 'originalTransactionId',
                type: 'string',
                default: '',
                required: true,
                displayOptions: {
                    show: {
                        operation: ['refund'],
                    },
                },
                description: 'The merchant transaction ID of the original payment to refund',
            },
            {
                displayName: 'Refund Amount (INR)',
                name: 'refundAmount',
                type: 'number',
                default: 0,
                required: true,
                displayOptions: {
                    show: {
                        operation: ['refund'],
                    },
                },
                description: 'Amount to refund in Indian Rupees',
            },
            // --- Common Fields ---
            {
                displayName: 'Test Mode (Sandbox)',
                name: 'sandbox',
                type: 'boolean',
                default: true,
                description: 'Whether to use the PhonePe Sandbox environment for testing',
            },
            // --- Fields for Webhook Verification ---
            {
                displayName: 'Webhook Payload (Base64)',
                name: 'webhookPayload',
                type: 'string',
                default: '',
                required: true,
                displayOptions: {
                    show: {
                        operation: ['verifyWebhook'],
                    },
                },
                description: 'The base64-encoded request body from the PhonePe webhook callback',
            },
            {
                displayName: 'X-VERIFY Header',
                name: 'xVerifyHeader',
                type: 'string',
                default: '',
                required: true,
                displayOptions: {
                    show: {
                        operation: ['verifyWebhook'],
                    },
                },
                description: 'The X-VERIFY header value received from the PhonePe webhook',
            },
        ],
    };

    async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
        const items = this.getInputData();
        const returnData: INodeExecutionData[] = [];

        // 1. Get Credentials
        const credentials = await this.getCredentials('phonePeApi');
        const saltKey = credentials.saltKey as string;
        const saltIndex = credentials.saltIndex as string;
        const merchantId = credentials.merchantId as string;

        for (let i = 0; i < items.length; i++) {
            try {
                const operation = this.getNodeParameter('operation', i) as string;
                const isSandbox = this.getNodeParameter('sandbox', i) as boolean;

                const baseUrl = isSandbox
                    ? 'https://api-preprod.phonepe.com/apis/pg-sandbox'
                    : 'https://api.phonepe.com/apis/hermes';

                if (operation === 'createLink') {


                    const txnId = this.getNodeParameter('merchantTransactionId', i) as string;
                    const amount = this.getNodeParameter('amount', i) as number;
                    const redirectUrl = this.getNodeParameter('redirectUrl', i) as string;
                    const callbackUrl = this.getNodeParameter('callbackUrl', i) as string;

                    if (amount <= 0) {
                        throw new Error('Amount must be greater than 0');
                    }
                    if (txnId.length > 35 || !/^[a-zA-Z0-9_-]+$/.test(txnId)) {
                        throw new Error('Transaction ID must be alphanumeric (max 35 characters)');
                    }

                    const apiEndpoint = '/pg/v1/pay';

                    const payload = {
                        merchantId: merchantId,
                        merchantTransactionId: txnId,
                        merchantUserId: 'MUID' + txnId,
                        amount: amount * 100, // Convert to paise
                        redirectUrl: redirectUrl,
                        redirectMode: 'REDIRECT',
                        callbackUrl: callbackUrl,
                        paymentInstrument: {
                            type: 'PAY_PAGE',
                        },
                    };

                    const bufferObj = Buffer.from(JSON.stringify(payload), 'utf8');
                    const base64Payload = bufferObj.toString('base64');

                    const xVerify = generateXVerify(base64Payload, apiEndpoint, saltKey, saltIndex);

                    const options: IRequestOptions = {
                        method: 'POST',
                        uri: `${baseUrl}${apiEndpoint}`,
                        headers: {
                            'Content-Type': 'application/json',
                            'X-VERIFY': xVerify,
                        },
                        body: {
                            request: base64Payload,
                        },
                        json: true,
                    };

                    const response = await this.helpers.request(options);
                    returnData.push({ json: response });

                } else if (operation === 'checkStatus') {
                    const txnId = this.getNodeParameter('merchantTransactionId', i) as string;
                    const apiEndpoint = `/pg/v1/status/${merchantId}/${txnId}`;

                    // Status check has no body, so payload is empty string for hash
                    const xVerify = generateXVerify('', apiEndpoint, saltKey, saltIndex);

                    const options: IRequestOptions = {
                        method: 'GET',
                        uri: `${baseUrl}${apiEndpoint}`,
                        headers: {
                            'Content-Type': 'application/json',
                            'X-VERIFY': xVerify,
                        },
                        json: true,
                    };

                    const response = await this.helpers.request(options);
                    returnData.push({ json: response });

                } else if (operation === 'refund') {
                    const originalTxnId = this.getNodeParameter('originalTransactionId', i) as string;
                    const refundAmount = this.getNodeParameter('refundAmount', i) as number;
                    const refundTxnId = `${originalTxnId}_REFUND_${Date.now()}`;

                    if (refundAmount <= 0) {
                        throw new Error('Refund amount must be greater than 0');
                    }

                    const apiEndpoint = '/pg/v1/refund';

                    const payload = {
                        merchantId: merchantId,
                        merchantTransactionId: refundTxnId,
                        originalTransactionId: originalTxnId,
                        amount: refundAmount * 100,
                        callbackUrl: 'https://webhook.site/',
                    };

                    const bufferObj = Buffer.from(JSON.stringify(payload), 'utf8');
                    const base64Payload = bufferObj.toString('base64');

                    const xVerify = generateXVerify(base64Payload, apiEndpoint, saltKey, saltIndex);

                    const options: IRequestOptions = {
                        method: 'POST',
                        uri: `${baseUrl}${apiEndpoint}`,
                        headers: {
                            'Content-Type': 'application/json',
                            'X-VERIFY': xVerify,
                        },
                        body: {
                            request: base64Payload,
                        },
                        json: true,
                    };

                    const response = await this.helpers.request(options);
                    returnData.push({ json: response });

                } else if (operation === 'verifyWebhook') {
                    const webhookPayload = this.getNodeParameter('webhookPayload', i) as string;
                    const receivedXVerify = this.getNodeParameter('xVerifyHeader', i) as string;

                    // PhonePe webhook X-VERIFY uses: SHA256(base64Response + saltKey)
                    // Note: No endpoint path is included for webhooks (different from API calls)
                    const calculatedXVerify = generateXVerify(webhookPayload, '', saltKey, saltIndex);

                    const calculatedBuffer = Buffer.from(calculatedXVerify);
                    const receivedBuffer = Buffer.from(receivedXVerify);

                    let isValid = false;
                    if (calculatedBuffer.length === receivedBuffer.length) {
                        try {
                            // Dynamic import for timingSafeEqual
                            const { timingSafeEqual } = await import('crypto');
                            isValid = timingSafeEqual(calculatedBuffer, receivedBuffer);
                        } catch {
                            isValid = calculatedXVerify === receivedXVerify;
                        }
                    }

                    let decodedPayload = {};
                    try {
                        const decodedString = Buffer.from(webhookPayload, 'base64').toString('utf8');
                        decodedPayload = JSON.parse(decodedString);
                    } catch (error) {
                        decodedPayload = { error: 'Failed to decode webhook payload' };
                    }

                    returnData.push({
                        json: {
                            isValid,
                            status: isValid ? 'VERIFIED' : 'INVALID',
                            message: isValid
                                ? 'Webhook signature is valid'
                                : 'WARNING: Webhook signature is invalid',
                            webhookData: decodedPayload,
                        },
                    });
                }

            } catch (error) {
                if (this.continueOnFail()) {
                    returnData.push({
                        json: {
                            error: error.message,
                            operation: this.getNodeParameter('operation', i),
                        },
                    });
                    continue;
                }
                throw error;
            }
        }

        return [returnData];
    }
}