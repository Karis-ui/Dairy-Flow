import { describe, expect, it } from 'vitest';
import { Order } from '../src/models/Order.js';

describe('Order index definitions', () => {
  it('declares each payment callback index only once', () => {
    const indexes = Order.schema.indexes();
    const transIdIndexes = indexes.filter(([keys]) => keys['payment.transId']);
    const checkoutRequestIdIndexes = indexes.filter(([keys]) => keys['payment.checkoutRequestId']);

    expect(transIdIndexes).toHaveLength(1);
    expect(transIdIndexes[0][1]).toMatchObject({ unique: true });
    expect(transIdIndexes[0][1].sparse).toBeUndefined();
    expect(checkoutRequestIdIndexes).toHaveLength(1);
    expect(checkoutRequestIdIndexes[0][1]).toMatchObject({ sparse: true });
    expect(checkoutRequestIdIndexes[0][1].unique).toBeUndefined();
  });
});
