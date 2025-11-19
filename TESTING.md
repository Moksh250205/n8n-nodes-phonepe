# PhonePe n8n Node - Testing Guide

This guide will help you test the PhonePe node in n8n's sandbox environment before going live.

## 🎯 Prerequisites

- n8n instance running (self-hosted or cloud)
- PhonePe node installed
- Sandbox credentials configured

## 🔑 Sandbox Credentials

Use these official PhonePe test credentials:

```
Merchant ID: PGTESTPAYUAT
Salt Key: 099eb0cd-02cf-4e2a-8aca-3e6c6aff0399
Salt Index: 1
```

### Setting Up Credentials in n8n

1. Go to **Credentials** in n8n
2. Click **Add Credential**
3. Search for "PhonePe API"
4. Fill in:
   - **Merchant ID**: `PGTESTPAYUAT`
   - **Salt Key**: `099eb0cd-02cf-4e2a-8aca-3e6c6aff0399`
   - **Salt Index**: `1`
5. Save the credential

## 🧪 Test Cases

### Test 1: Create Payment Link

**Objective**: Generate a payment link and verify the response structure.

#### Setup:
1. Add PhonePe node to workflow
2. Select operation: **Create Payment Link**
3. Configure:
   - **Transaction ID**: `TEST_TX_001`
   - **Amount**: `100` (₹100)
   - **Redirect URL**: `https://webhook.site/` (or your test URL)
   - **Callback URL**: `https://webhook.site/` (or your webhook endpoint)
   - **Test Mode**: `true` ✅

#### Execute Workflow

Click **Execute Node** and verify:

**✅ Expected Response:**
```json
{
  "success": true,
  "code": "PAYMENT_INITIATED",
  "message": "Payment initiated",
  "data": {
    "merchantId": "PGTESTPAYUAT",
    "merchantTransactionId": "TEST_TX_001",
    "instrumentResponse": {
      "type": "PAY_PAGE",
      "redirectInfo": {
        "url": "https://mercury-uat.phonepe.com/transact/pg?token=..."
      }
    }
  }
}
```

**📝 Note**: Save the `redirectInfo.url` - you'll use it to simulate a payment.

#### Simulate Payment

1. **Copy the payment URL** from the response
2. **Open in browser** - You'll see PhonePe's test payment page
3. **Click "Pay"** without entering any details (sandbox auto-completes)
4. **Wait for redirect** - You'll be sent to your redirect URL

**Expected**: You should see a redirect with payment status in the URL parameters.

---

### Test 2: Check Payment Status

**Objective**: Query the status of the payment you just created.

#### Setup:
1. Add PhonePe node to workflow
2. Select operation: **Check Payment Status**
3. Configure:
   - **Transaction ID**: `TEST_TX_001` (same as Test 1)
   - **Test Mode**: `true` ✅

#### Execute Workflow

**✅ Expected Response (if payment completed):**
```json
{
  "success": true,
  "code": "PAYMENT_SUCCESS",
  "message": "Payment successful",
  "data": {
    "merchantId": "PGTESTPAYUAT",
    "merchantTransactionId": "TEST_TX_001",
    "transactionId": "T2411191234567890123456",
    "amount": 10000,
    "state": "COMPLETED",
    "responseCode": "SUCCESS"
  }
}
```

**✅ Expected Response (if payment pending):**
```json
{
  "success": true,
  "code": "PAYMENT_PENDING",
  "data": {
    "state": "PENDING"
  }
}
```

**📝 Note**: Save the PhonePe `transactionId` - you'll need it for refunds.

---

### Test 3: Refund Payment

**Objective**: Process a refund for a completed payment.

**⚠️ Prerequisite**: You must have a completed payment (Test 1 & 2).

#### Setup:
1. Add PhonePe node to workflow
2. Select operation: **Refund Payment**
3. Configure:
   - **Original Transaction ID**: `TEST_TX_001`
   - **Refund Amount**: `50` (₹50 - partial refund)
   - **Test Mode**: `true` ✅

#### Execute Workflow

**✅ Expected Response:**
```json
{
  "success": true,
  "code": "PAYMENT_PENDING",
  "message": "Refund initiated",
  "data": {
    "merchantId": "PGTESTPAYUAT",
    "merchantTransactionId": "TEST_TX_001_REFUND_1700123456789",
    "transactionId": "TR2411191234567890123456",
    "amount": 5000,
    "state": "PENDING"
  }
}
```

**📝 Note**: The refund transaction ID is auto-generated with format: `{originalId}_REFUND_{timestamp}`

---

### Test 4: Verify Webhook

**Objective**: Validate webhook signature verification works correctly.

This test requires simulating a PhonePe webhook callback.

#### Setup Webhook Test Environment

**Option A: Use webhook.site (Easy)**

1. Go to https://webhook.site/
2. Copy your unique URL (e.g., `https://webhook.site/abc123...`)
3. Use this as your callback URL in Test 1
4. Complete a payment
5. Check webhook.site for the incoming callback

**Option B: Use ngrok (Local Testing)**

```bash
# Install ngrok
npm install -g ngrok

# Start your local n8n webhook
ngrok http 5678

# Use the ngrok URL as callback URL
```

#### Capturing Webhook Data

When PhonePe sends a webhook, it includes:

**Headers:**
```
X-VERIFY: abc123def456...###1
```

**Body:**
```json
{
  "response": "eyJzdWNjZXNzIjp0cnVlLCJjb2RlIjoiUEFZTUVOVF9TVUNDRVNTIiwiZGF0YSI6eyJtZXJjaGFudElkIjoiUEdURVNUUEFZVUFUIiwidHJhbnNhY3Rpb25JZCI6IlQyNDExMTkxMjM0NTY3ODkwMTIzNDU2In19"
}
```

#### Testing Verification

1. Add PhonePe node to workflow
2. Select operation: **Verify Webhook**
3. Configure:
   - **Webhook Payload**: `eyJzdWNjZXNzIjp0cnVlLCJjb2RlIjoiUEFZTUVOVF9TVUNDRVNTIiwiZGF0YSI6eyJtZXJjaGFudElkIjoiUEdURVNUUEFZVUFUIiwidHJhbnNhY3Rpb25JZCI6IlQyNDExMTkxMjM0NTY3ODkwMTIzNDU2In19`
   - **X-VERIFY Header**: `abc123def456...###1` (from webhook)
   - **Test Mode**: `true` ✅

**✅ Expected Response (Valid Webhook):**
```json
{
  "isValid": true,
  "status": "VERIFIED",
  "message": "Webhook signature is valid",
  "webhookData": {
    "success": true,
    "code": "PAYMENT_SUCCESS",
    "data": {
      "merchantId": "PGTESTPAYUAT",
      "transactionId": "T2411191234567890123456"
    }
  }
}
```

**❌ Expected Response (Invalid/Spoofed Webhook):**
```json
{
  "isValid": false,
  "status": "INVALID",
  "message": "WARNING: Webhook signature is invalid",
  "webhookData": { ... }
}
```

---

## 🔒 Security Testing

### Test 5: Webhook Spoofing Prevention

**Objective**: Verify that fake webhooks are rejected.

#### Create Fake Webhook:

1. Take a valid webhook payload
2. Modify the X-VERIFY header (change any character)
3. Run verification

**✅ Expected**: `isValid: false`

This proves your integration protects against payment fraud!

---

## 🧩 Complete Workflow Test

Create an end-to-end payment workflow:

```
┌─────────────────────────┐
│   1. Manual Trigger     │
└───────────┬─────────────┘
            │
┌───────────▼─────────────┐
│  2. PhonePe Node        │
│  Create Payment Link    │
└───────────┬─────────────┘
            │
┌───────────▼─────────────┐
│  3. Wait 30 seconds     │
│  (time for payment)     │
└───────────┬─────────────┘
            │
┌───────────▼─────────────┐
│  4. PhonePe Node        │
│  Check Payment Status   │
└───────────┬─────────────┘
            │
┌───────────▼─────────────┐
│  5. IF Node             │
│  Check if COMPLETED     │
└─────┬─────────────┬─────┘
      │             │
  ┌───▼───┐     ┌───▼───┐
  │ TRUE  │     │ FALSE │
  │ Ship  │     │ Wait  │
  └───────┘     └───────┘
```

**Test Steps:**

1. Execute workflow
2. Open payment link in browser
3. Complete payment in sandbox
4. Wait for workflow to check status
5. Verify correct branch is taken

---

## 📊 Test Results Checklist

Track your testing progress:

- [ ] Create Payment Link works
- [ ] Payment URL is valid
- [ ] Check Status returns correct data
- [ ] Refund initiates successfully
- [ ] Webhook verification accepts valid signatures
- [ ] Webhook verification rejects invalid signatures
- [ ] Input validation catches invalid amounts
- [ ] Input validation catches invalid transaction IDs
- [ ] Sandbox mode toggle works
- [ ] Error handling works (continueOnFail)

---

## 🐛 Common Issues & Solutions

### Issue: "Invalid Merchant ID"
**Solution**: You're using production credentials in sandbox mode. Toggle **Test Mode** to `true`.

### Issue: "Transaction ID already exists"
**Solution**: Use unique transaction IDs. Append timestamp:
```javascript
const txnId = `TEST_TX_${Date.now()}`;
```

### Issue: "Payment stuck in PENDING"
**Solution**: In sandbox, you must manually complete the payment by opening the payment URL in a browser.

### Issue: "Webhook never received"
**Solution**: 
- Ensure callback URL is publicly accessible (use ngrok for local testing)
- PhonePe requires HTTPS in production (HTTP is OK in sandbox)
- Check firewall/network settings

### Issue: "X-VERIFY mismatch"
**Solution**:
- Verify you're using the correct salt key
- Check that you're passing the base64 response field, not the decoded JSON
- Ensure no extra whitespace in the payload

---

## 🚀 Moving to Production

Once all tests pass, follow these steps:

### 1. Get Production Credentials
- Register at https://business.phonepe.com/
- Complete KYC verification
- Retrieve production API keys

### 2. Update n8n Credentials
- Create new credential set
- Enter production Merchant ID, Salt Key, Salt Index
- **DO NOT** share or commit these credentials

### 3. Update Workflows
- Change **Test Mode** to `false` ❌
- Update callback URLs to production HTTPS endpoints
- Enable error notifications

### 4. Production Testing
- Test with small amounts first (₹1-10)
- Monitor logs for errors
- Set up webhook monitoring

### 5. Go Live! 🎉

---

## 📝 Notes

- **Sandbox Limitations**: The sandbox may have different rate limits and behavior than production
- **Webhook Delays**: Webhooks may take 1-5 seconds to arrive
- **Refund Processing**: Refunds can take 5-7 business days to reflect in customer accounts
- **Transaction IDs**: Must be unique across your entire merchant account (not per day/session)

---

**Need Help?**

- [PhonePe Support](https://business.phonepe.com/support)
- [n8n Community Forum](https://community.n8n.io/)
- [GitHub Issues](https://github.com/yourusername/n8n-nodes-phonepe/issues)

Happy Testing! 🚀