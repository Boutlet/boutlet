export interface WarehouseError {
  message: string;
  path?: string;
}

export type WarehouseItemsData<T = any> = {
  cursor?: string | null;
  items: T[];
};
