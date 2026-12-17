import { describe, expect, it } from 'vitest';
import { normalizePhone, parseResult, parseTimeout } from '../src/services/payments/provider.js';

describe('M-Pesa provider helpers', () => {
  it('normalizes supported Kenyan phone formats', () => {
    expect(normalizePhone('0712 345 678')).toBe('254712345678');
    expect(normalizePhone('+254112345678')).toBe('254112345678');
  });

  it('maps a result callback into the payment service format', () => {
    const outcome = parseResult({
      Result: {
        ConversationID: 'conversation-1',
        OriginatorConversationID: 'origin-1',
        ResultCode: 0,
        ResultDesc: 'Completed',
        ResultParameters: {
          ResultParameter: [
            { Key: 'TransactionReceipt', Value: 'receipt-1' },
            { Key: 'TransactionAmount', Value: 125.5 },
          ],
        },
      },
    });

    expect(outcome).toMatchObject({
      kind: 'result',
      conversationId: 'conversation-1',
      originatorConversationId: 'origin-1',
      resultCode: 0,
      receipt: 'receipt-1',
      amountMinor: 12550,
    });
  });

  it('keeps timeout callbacks distinct and rejects malformed callbacks', () => {
    expect(parseTimeout({ Result: { ConversationID: 'conversation-2' } }))
      .toMatchObject({ kind: 'timeout', conversationId: 'conversation-2' });
    expect(parseResult({})).toBeNull();
  });
});
