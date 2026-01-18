import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';

import { env } from '../utils';

let CF_PRIVATE_KEY_PEM: string | null = null;

export async function loadCfPrivateKey() {
  if (CF_PRIVATE_KEY_PEM) return CF_PRIVATE_KEY_PEM;
  const sm = new SecretsManagerClient({
    region: env('AWS_REGION'),
    credentials: {
      accessKeyId: env('AWS_ACCESS_KEY_ID'),
      secretAccessKey: env('AWS_SECRET_ACCESS_KEY'),
    },
  });
  const res = await sm.send(
    new GetSecretValueCommand({
      SecretId: 'prod/boutlet/cloudfront/signing-private-key',
    }),
  );
  if (!res.SecretString) {
    throw new Error('Failed to load CloudFront private key from Secrets Manager');
  }
  CF_PRIVATE_KEY_PEM = res.SecretString;
  return CF_PRIVATE_KEY_PEM;
}
