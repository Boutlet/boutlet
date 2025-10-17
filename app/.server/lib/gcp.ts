import { BigQuery } from '@google-cloud/bigquery';

export const bigQuery = new BigQuery({
  projectId: 'gen-lang-client-0007416155',
  keyFilename: './app/.server/secrets/gcp-credentials.json',
});
