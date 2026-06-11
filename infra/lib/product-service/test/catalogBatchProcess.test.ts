import { handler } from '../catalogBatchProcess';
import { DYNAMO_DB_CLIENT } from '../db/client';
import { SNSClient } from '@aws-sdk/client-sns';

jest.mock('../db/client', () => ({
  DYNAMO_DB_CLIENT: {
    send: jest.fn(),
  },
  PRODUCTS_TABLE_NAME: 'products',
  STOCK_TABLE_NAME: 'stock',
}));

jest.mock('@aws-sdk/client-sns', () => ({
  SNSClient: jest.fn().mockImplementation(() => ({
    send: jest.fn(),
  })),
  PublishCommand: jest.fn().mockImplementation((params: unknown) => params),
}));

describe('catalogBatchProcess handler', () => {
  let snsSendMock: jest.Mock;

  beforeAll(() => {
    snsSendMock = (SNSClient as jest.Mock).mock.results[0].value.send;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should process valid records and publish SNS messages', async () => {
    const event = {
      Records: [{
        body: JSON.stringify({
          id: '1',
          title: 'Test Product',
          description: 'A product',
          price: 100,
          count: 10,
        }),
      }],
    };

    await handler(event as any);

    expect(DYNAMO_DB_CLIENT.send).toHaveBeenCalled();
    expect(snsSendMock).toHaveBeenCalled();
  });

  it('should skip invalid records', async () => {
    const event = {
      Records: [{
        body: JSON.stringify({
          id: '1',
          title: '',
        }),
      }],
    };

    await handler(event as any);

    expect(DYNAMO_DB_CLIENT.send).not.toHaveBeenCalled();
    expect(snsSendMock).not.toHaveBeenCalled();
  });
});
