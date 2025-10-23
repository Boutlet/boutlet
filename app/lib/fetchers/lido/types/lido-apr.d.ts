export interface LidoApr {
  data: Data;
  meta: Meta;
}

export interface Data {
  timeUnix: number;
  apr: number;
}

export interface Meta {
  symbol: string;
  address: string;
  chainId: number;
}
