import { parsePaywallInventory, type PaywallInventory } from './paywall-inventory';

const reservationStatuses = [
  'HELD',
  'SETTLING',
  'COMPLETED',
  'CANCELED',
  'EXPIRED',
  'FAILED',
] as const;
type ReservationStatus = (typeof reservationStatuses)[number];

export type PaywallReservation = {
  id: string;
  expiresAt: string;
  status: ReservationStatus;
  /** Local display deadline derived from the server's remaining hold time. */
  deadline: number;
};
type PaywallReservationResponse = {
  reservation: PaywallReservation | null;
  inventory?: PaywallInventory | null;
};

export function paywallContentPath({ postId, key }: { postId: string; key: string }) {
  return `/api/posts/${encodeURIComponent(postId)}/paywalls/${encodeURIComponent(key)}`;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function parsePaywallReservationResponse(
  value: unknown,
  headers?: Headers,
): PaywallReservationResponse {
  const response = asRecord(value);
  const row = asRecord(response?.reservation);
  const expiresAt = typeof row?.expiresAt === 'string' ? Date.parse(row.expiresAt) : NaN;
  const serverNow =
    typeof response?.serverNow === 'string'
      ? Date.parse(response.serverNow)
      : Date.parse(headers?.get('Date') ?? '');
  const reservation =
    row &&
    typeof row.id === 'string' &&
    row.id &&
    typeof row.expiresAt === 'string' &&
    Number.isFinite(expiresAt) &&
    reservationStatuses.includes(row.status as ReservationStatus)
      ? {
          id: row.id,
          expiresAt: row.expiresAt,
          status: row.status as ReservationStatus,
          deadline:
            Date.now() +
            expiresAt -
            (Number.isFinite(serverNow) ? serverNow : Date.now()),
        }
      : null;
  return {
    reservation,
    ...(response?.inventory !== undefined && {
      inventory: parsePaywallInventory(response.inventory),
    }),
  };
}

export function paywallReservationTerminal(status?: ReservationStatus) {
  return status === 'FAILED' || status === 'EXPIRED' || status === 'CANCELED';
}
