import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as path from 'path';

interface ImportServiceStackProps extends cdk.StackProps {
  catalogItemsQueue: sqs.IQueue;
  basicAuthorizerLambdaArn: string;
}

export class ImportServiceStack extends cdk.Stack {
  public readonly importBucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: ImportServiceStackProps) {
    super(scope, id, props);

    this.importBucket = new s3.Bucket(this, 'ImportBucket', {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      cors: [
        {
          allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET],
          allowedOrigins: ['*'],
          allowedHeaders: ['*'],
        },
      ],
    });

    const importProductsFileLambda = new NodejsFunction(this, 'ImportProductsFileLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'handler',
      entry: path.join(__dirname, 'importProductsFile.ts'),
      environment: {
        BUCKET_NAME: this.importBucket.bucketName,
      },
    });

    const importFileParserLambda = new NodejsFunction(this, 'ImportFileParserLambda', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'handler',
      entry: path.join(__dirname, 'importFileParser.ts'),
      environment: {
        BUCKET_NAME: this.importBucket.bucketName,
        SQS_URL: props.catalogItemsQueue.queueUrl,
      },
    });

    this.importBucket.grantPut(importProductsFileLambda);
    this.importBucket.grantReadWrite(importFileParserLambda);

    props.catalogItemsQueue.grantSendMessages(importFileParserLambda);

    const api = new apigateway.RestApi(this, 'ImportApi', {
      restApiName: 'Import Service',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
      },
    });

    api.addGatewayResponse('UnauthorizedResponse', {
      type: apigateway.ResponseType.UNAUTHORIZED,
      responseHeaders: {
        'Access-Control-Allow-Origin': "'*'",
        'Access-Control-Allow-Headers': "'*'",
      },
      statusCode: '401',
    });

    api.addGatewayResponse('AccessDeniedResponse', {
      type: apigateway.ResponseType.ACCESS_DENIED,
      responseHeaders: {
        'Access-Control-Allow-Origin': "'*'",
        'Access-Control-Allow-Headers': "'*'",
      },
      statusCode: '403',
    });

    // Import the authorizer lambda by ARN to avoid cross-stack dependency cycle.
    // TokenAuthorizer.addPermission is a no-op for imported functions, so we
    // add the Lambda::Permission manually in this stack.
    const basicAuthorizerLambda = lambda.Function.fromFunctionArn(
      this,
      'BasicAuthorizerImported',
      props.basicAuthorizerLambdaArn
    );

    const authorizer = new apigateway.TokenAuthorizer(this, 'ImportAuthorizer', {
      handler: basicAuthorizerLambda,
      identitySource: 'method.request.header.Authorization',
    });

    const importResource = api.root.addResource('import');
    importResource.addMethod('GET', new apigateway.LambdaIntegration(importProductsFileLambda), {
      authorizer,
      authorizationType: apigateway.AuthorizationType.CUSTOM,
    });

    this.importBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(importFileParserLambda),
      { prefix: 'uploaded/' }
    );

    new cdk.CfnOutput(this, 'ImportApiUrl', {
      value: api.url,
    });
  }
}
