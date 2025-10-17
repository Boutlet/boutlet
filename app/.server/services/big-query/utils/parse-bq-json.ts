export const parseBqJson = <T = any>(bqRows: { json: string }[]) => {
  console.log('bqRows', bqRows);
  return bqRows.map((row) => JSON.parse(row.json) as T);
};
