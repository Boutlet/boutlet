import { fetchJson } from '~/lib/utils';

let keyIndex = 0;

const apiKeys = [
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6ImEyZDUyNmQ0LTIzMDUtNDExNi1hMDA1LTYxYTE5NDUwNDg4ZSIsIm9yZ0lkIjoiNDgwNjQ4IiwidXNlcklkIjoiNDk0NDg5IiwidHlwZUlkIjoiMzQ2OTQ3ZTQtYjQ0OS00NTUwLTlmMTAtYzRjNzc1MTczZWI3IiwidHlwZSI6IlBST0pFQ1QiLCJpYXQiOjE3NjI4MzAyNzQsImV4cCI6NDkxODU5MDI3NH0.fWnRp5ZQLio3A2gnGiCc4qKhEEkGo_BGXKXISLyP-dc',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6IjYwODgyZTIxLWIwYTgtNGMyYy05NzgzLTRjNmJmZmUwMDJlMSIsIm9yZ0lkIjoiMzk1NjUwIiwidXNlcklkIjoiNDA2NTYyIiwidHlwZUlkIjoiZTg4Njc1NTItZmQyYy00MjJhLWE3NWItNzEwZDg0NGM0M2Y4IiwidHlwZSI6IlBST0pFQ1QiLCJpYXQiOjE3MTc5MTAxOTEsImV4cCI6NDg3MzY3MDE5MX0.mjNgH9IprkSrUCs3DUpT7LfxekuWcLVjjErGkq133sM',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6ImVlY2FjNTk4LThmM2EtNDU4Ni1hMGE2LWQyYWJjMWY2OGI1OCIsIm9yZ0lkIjoiNDgwNjUwIiwidXNlcklkIjoiNDk0NDkxIiwidHlwZUlkIjoiMjlmNDY2ZDgtNjVlYS00NDI3LWFlMTAtOWFkNWViOWJjNGRmIiwidHlwZSI6IlBST0pFQ1QiLCJpYXQiOjE3NjI4MzAzOTgsImV4cCI6NDkxODU5MDM5OH0.TDCOs4naDepAJdL1ZvTg8TZ8bNDtVZRiYRIisuUrEIs',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6IjA1ZTcyYTcxLWVhNmItNDJlZi1iNGExLTc4Y2E3MGMyZDk4MCIsIm9yZ0lkIjoiNDgwNjUxIiwidXNlcklkIjoiNDk0NDkyIiwidHlwZUlkIjoiNjQ0ZTc5NjEtOGM4Yy00YTUwLWI2Y2MtN2YxMTg0Y2E4ZTA1IiwidHlwZSI6IlBST0pFQ1QiLCJpYXQiOjE3NjI4MzA1MDYsImV4cCI6NDkxODU5MDUwNn0.wuiFzDjJICySsVdkQb2e-inMpAsS1Q6sebe8qFq6ey0',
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
