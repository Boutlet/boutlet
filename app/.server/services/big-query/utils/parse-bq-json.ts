export const parseBqJson = <T = any>(bqRows: { json: string }[]) => {
  return bqRows.map((row) => JSON.parse(row.json) as T);
};
