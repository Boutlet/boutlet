export interface BitbankWsTicker {
  room_name: string;
  message: {
    pid: string;
    data: {
      last: string;
      open: string;
      timestamp: number;
      sell: string;
      vol: string;
      buy: string;
      high: string;
      low: string;
    };
  };
}
