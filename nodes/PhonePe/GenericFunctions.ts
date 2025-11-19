import { createHash } from 'crypto';


/**
 * Generates the X-VERIFY header for PhonePe API requests
 * 
 * Formula:
 * - API Requests: SHA256(base64Payload + apiEndpoint + saltKey) + "###" + saltIndex
 * - Webhooks: SHA256(base64Payload + saltKey) + "###" + saltIndex (endpoint = '')
 * 
 * @param payload - Base64 encoded request body (empty string for GET requests)
 * @param endpoint - API endpoint path (empty string for webhooks)
 * @param saltKey - Merchant salt key
 * @param saltIndex - Salt index (usually '1')
 * @returns X-VERIFY header value
 */
export function generateXVerify(
    payload: string,
    endpoint: string,
    saltKey: string,
    saltIndex: string,
): string {
    const stringToHash = payload + endpoint + saltKey;
    const sha256 = createHash('sha256').update(stringToHash).digest('hex');

    return `${sha256}###${saltIndex}`;
}