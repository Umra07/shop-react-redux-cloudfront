import { SQSEvent } from "aws-lambda";
import { DYNAMO_DB_CLIENT, PRODUCTS_TABLE_NAME, STOCK_TABLE_NAME } from "./db/client"
import { BatchWriteItemCommand } from "@aws-sdk/client-dynamodb";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";

const sns = new SNSClient({});
const CREATE_PRODUCT_TOPIC_ARN = process.env.CREATE_PRODUCT_TOPIC_ARN!;

export const handler = async (event: SQSEvent) => {
  const productWriteRequests = [];
  const stockWriteRequests = [];
  const createdProducts = []

  for(const record of event.Records) {
    try {
      const product = JSON.parse(record.body)

      if (!product.id || !product.title || product.price == null || product.count == null) {
        console.error('Invalid product data', product);
        continue;
      }

       productWriteRequests.push({
        PutRequest: {
          Item: {
            id: { S: product.id },
            description: { S: product.description ?? '' },
            price: { N: product.price.toString() },
            title: { S: product.title }
          }
        }
      });

      stockWriteRequests.push({
        PutRequest: {
          Item: {
            product_id: { S: product.id },
            count: { N: product.count.toString() }
          }
        }
      });

      createdProducts.push(product)
    } catch(e) {
      console.error('Failed to process record', record, e);
    }
  }

  if (productWriteRequests.length > 0) {
    await DYNAMO_DB_CLIENT.send(new BatchWriteItemCommand({
      RequestItems: {
        [PRODUCTS_TABLE_NAME]: productWriteRequests
      }
    }));
  }

  if (stockWriteRequests.length > 0) {
    await DYNAMO_DB_CLIENT.send(new BatchWriteItemCommand({
      RequestItems: {
        [STOCK_TABLE_NAME]: stockWriteRequests
      }
    }));
  }

  for (const product of createdProducts) {
    await sns.send(new PublishCommand({
      TopicArn: CREATE_PRODUCT_TOPIC_ARN,
      Subject: 'New Product Created',
      Message: `Product created: ${JSON.stringify(product)}`,
    }));
  }

  return { statusCode: 200 };
}