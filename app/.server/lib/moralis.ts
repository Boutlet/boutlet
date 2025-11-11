import { fetchJson } from '~/lib/utils';

let keyIndex = 0;

const apiKeys = [
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6IjYwODgyZTIxLWIwYTgtNGMyYy05NzgzLTRjNmJmZmUwMDJlMSIsIm9yZ0lkIjoiMzk1NjUwIiwidXNlcklkIjoiNDA2NTYyIiwidHlwZUlkIjoiZTg4Njc1NTItZmQyYy00MjJhLWE3NWItNzEwZDg0NGM0M2Y4IiwidHlwZSI6IlBST0pFQ1QiLCJpYXQiOjE3MTc5MTAxOTEsImV4cCI6NDg3MzY3MDE5MX0.mjNgH9IprkSrUCs3DUpT7LfxekuWcLVjjErGkq133sM',
];

const getApiKey = () => {
  const key = apiKeys[keyIndex];
  keyIndex = (keyIndex + 1) % apiKeys.length;
  return key;
};

const baseUrl = 'https://deep-index.moralis.io/api/v2.2';

export const fetchMoralis = async <T>(endpoint: string, options: RequestInit = {}) => {
  const url = `${baseUrl}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    'X-API-Key': getApiKey(),
    ...options.headers,
  };
  const response = await fetchJson<T>(url, { ...options, headers });
  return response;
};
