import {
    ICredentialType,
    INodeProperties,
} from 'n8n-workflow';

export class PhonePeApi implements ICredentialType {
    name = 'phonePeApi';
    displayName = 'PhonePe API';
    documentationUrl = 'https://developer.phonepe.com/v1/reference/pay-api-1';
    properties: INodeProperties[] = [
        {
            displayName: 'Merchant ID',
            name: 'merchantId',
            type: 'string',
            default: '',
            required: true,
            description: 'The Merchant ID provided by PhonePe (e.g. PGTESTPAYUAT)',
        },
        {
            displayName: 'Salt Key',
            name: 'saltKey',
            type: 'string',
            typeOptions: {
                password: true,
            },
            default: '',
            required: true,
            description: 'The Salt Key used for checksum generation',
        },
        {
            displayName: 'Salt Index',
            name: 'saltIndex',
            type: 'string',
            default: '1',
            required: true,
            description: 'Usually 1. Check your PhonePe dashboard.',
        },
    ];
}