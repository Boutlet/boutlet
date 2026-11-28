import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type {
  PostDocumentI18nByBlockId,
  PostRenderAssets,
} from '~/components/domain/post/renderer/types/post-renderer.types';

/** Public API DTOs. Atomic amounts and units are decimal strings. All lists are { items, cursor }. */
export type ServiceLocale = 'en' | 'ja' | 'ko';
export type I18nText = Partial<Record<ServiceLocale, string>>;
export type ServiceTextI18n = {
  title: I18nText;
  description: I18nText;
  deliverables?: I18nText;
  postCompletionRefundPolicy?: I18nText | null;
  sourceLocale?: ServiceLocale;
};
export type ServiceInputFieldTranslations = Record<
  string,
  { title?: string; description?: string }
>;
export interface ServiceIntroductionDto {
  structure: PostDocumentV1;
  sourceLocale: ServiceLocale;
  contentHash: string;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  assets: PostRenderAssets;
}
export type ServiceThumbnail = { fileId: string; url: string };
export type SellerExecutionAuth = { kid: string; publicKey: string };
export interface ServicePlanDto {
  id: string;
  kind: 'PER_RUN';
  priceAtomic: string;
  tokenDecimals: number;
  tokenSymbol: string;
  chainId: number;
  networkName?: string;
  escrowAddress?: string;
  tokenAddress: string;
  refundWindowSeconds: number;
  includedUnits: string;
  enabled: boolean;
}
export interface DeliveryStats {
  sampleCount: number;
  averageSeconds: number | null;
}
export interface ServiceWorkspace {
  id: string;
  runId: string;
  status:
    | 'REQUESTED'
    | 'ACCEPTED'
    | 'STARTED'
    | 'WORKING'
    | 'PUBLISHED'
    | 'FAILED'
    | 'EXPIRED';
  deadlineAt: string;
  firstDispatchedAt: string | null;
  acceptedAt: string | null;
  startedAt: string | null;
  publishedAt: string | null;
  progressMessage: string | null;
  progressUpdatedAt?: string | null;
  revision: number;
  refundStatus?: string | null;
  refundTxHash?: string | null;
}
export interface ServiceDto {
  deliveryDeadlineSeconds?: number | null;
  deliveryStats?: DeliveryStats;
  directRunEnabled?: boolean;
  id: string;
  slug: string;
  sellerId: string;
  sellerName?: string | null;
  sellerAvatarUrl?: string | null;
  viewerUsage?: {
    trialRemaining: number;
    paidRemaining: string;
    entitlementId: string | null;
  } | null;
  curationPoolAvailable?: boolean;
  curationCreatorAddress?: string | null;
  status: string;
  visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
  embedPolicy: 'OWNER_ONLY' | 'ALLOWLIST' | 'PUBLIC' | 'DISABLED';
  currentVersionId: string | null;
  versionId: string;
  title: I18nText;
  description: I18nText;
  i18n?: ServiceTextI18n | null;
  introduction?: ServiceIntroductionDto | null;
  inputFieldTranslations?: Partial<Record<ServiceLocale, ServiceInputFieldTranslations>>;
  thumbnail?: ServiceThumbnail | null;
  inputSchema: Record<string, unknown>;
  plans: ServicePlanDto[];
  trial: {
    enabled: boolean;
    perAccountLifetimeSuccessLimit: number;
    globalServiceDailySuccessLimit: number;
  };
  retention: { mode: 'INDEFINITE'; accessUntil: null; retentionUntil: null };
  createdAt: string;
  updatedAt: string;
}
export interface RegistrationPaymentAsset {
  chainId: number;
  tokenAddress: string;
  tokenSymbol: string;
  tokenDecimals: number;
  networkName: string;
}

export interface RegisterServiceInput {
  deliveryDeadlineSeconds?: number;
  slug?: string;
  i18n: ServiceTextI18n;
  baseVersionId?: string;
  introduction?: unknown[] | null;
  draftRevision?: number;
  thumbnailFileId?: string | null;
  visibility?: ServiceDto['visibility'];
  embedPolicy?: ServiceDto['embedPolicy'];
  sellerAddress: string;
  providerBinding: Record<string, unknown>;
  inputSchema: Record<string, unknown>;
  paymentOptions: Array<{
    chainId: number;
    tokenAddress: string;
    priceAtomic: string;
  }>;
  refundWindowSeconds?: number;
  trial?: ServiceDto['trial'];
}
export interface CreateOrderInput {
  serviceId: string;
  serviceVersionId: string;
  planId: string;
  idempotencyKey: string;
}
export interface OrderDto {
  workspace?: ServiceWorkspace | null;
  purpose?: 'DIRECT_RUN' | 'PASS_PURCHASE';
  requestId?: string | null;
  requestSymbol?: string | null;
  runId?: string | null;
  serviceTitle?: I18nText;
  results?: Pick<ResultDto, 'id' | 'runId' | 'title' | 'createdAt'>[];
  id: string;
  serviceId: string;
  serviceVersionId: string;
  planId: string;
  status: string;
  priceAtomic: string;
  tokenSymbol?: string;
  tokenDecimals?: number;
  tokenName?: string;
  tokenVersion?: string;
  chainId: number;
  tokenAddress: string;
  escrowAddress: string;
  payerAddress: string | null;
  refundWindowSeconds: number;
  createdAt: string;
  entitlementId: string | null;
  entitlementAvailable?: boolean;
  escrow?: {
    status: string;
    refundRequestUntil: string | null;
    releaseEligibleAt: string | null;
    releasedAtomic: string;
    refundedAtomic: string;
    holdStatus: string;
  } | null;
}
export interface CreateRunInput {
  serviceId: string;
  serviceVersionId: string;
  source: 'PAID' | 'TRIAL';
  entitlementId?: string;
  locale: ServiceLocale;
  input: Record<string, unknown>;
  idempotencyKey: string;
}
export interface RunDto {
  sellerName?: string | null;
  thumbnail?: ServiceThumbnail | null;
  previewText?: string | null;
  latestNote?: { message: string; createdAt: string } | null;
  workspace?: ServiceWorkspace | null;
  serviceTitle?: I18nText;
  orderId?: string | null;
  id: string;
  serviceId: string;
  serviceVersionId: string;
  source: 'PAID' | 'TRIAL';
  status: string;
  failureCode: string | null;
  resultId: string | null;
  resultTitle?: string | null;
  createdAt: string;
  finishedAt: string | null;
}
export interface ResultDto {
  workspaceId?: string | null;
  serviceTitle?: I18nText;
  serviceId?: string;
  orderId?: string | null;
  source?: RunDto['source'];
  id: string;
  runId: string;
  title: string;
  language: string;
  markdown?: string;
  document?: unknown;
  filesById?: Record<
    string,
    { id: string; mimeType: 'image/webp'; publicUrl: string; renderCache: null }
  >;
  accessUntil: string | null;
  retentionUntil: string | null;
  createdAt: string;
}
export interface EntitlementDto {
  id: string;
  serviceId: string;
  serviceVersionId: string;
  orderId: string;
  grantedUnits: string;
  reservedUnits: string;
  consumedUnits: string;
  revokedUnits: string;
  status: string;
  validUntil: string | null;
}
export interface ServiceErrorBody {
  error: { code: string; message: string };
}
/* GET /api/services /api/seller/services, /api/service-runs /api/service-results /api/service-entitlements -> {items,cursor:null|string}
 GET /api/services/:id -> ServiceDto. GET /api/seller/services/:id -> {service:ServiceDto,versions:[]}
 POST /api/seller/services -> {service:ServiceDto}; POST /api/seller/services/:id/versions -> {service:ServiceDto}
 POST /api/seller/services/:id/submit {versionId} -> {status:'IN_REVIEW'}
 POST /api/service-orders -> OrderDto; GET /api/service-orders/:id -> OrderDto
 POST /api/service-orders/:id/payment {payerAddress,signature?} -> challenge/payment response (service escrow adapter)
 POST /api/service-runs -> RunDto; GET /api/service-runs/:id -> RunDto; POST /:id/cancel -> RunDto
 GET /api/service-results/:id or /api/service-runs/:id/result -> ResultDto with Markdown + document
 POST /api/service-orders/:id/refund-requests {idempotencyKey,reason} -> {id,status,receivedAt,holdStatus}
 All state-changing requests require authenticated user; cookie browser requests require same origin. */
