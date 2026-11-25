import type { RenderFilesById } from '~/components/domain/post/renderer/types/post-renderer.types';

import { ServiceApiError, serviceRequest } from './client';
import { isDeliveryDeadlineUnit } from './delivery';
import { type ProductFields, type ProviderFields, readProvider } from './registration';
import {
  type IntroductionBlocks,
  isDraftIntroduction,
} from './registration-introduction';
import { parseServiceThumbnail } from './thumbnail';
import type { ServiceLocale, ServiceThumbnail } from './types';

export const SERVICE_REGISTRATION_DRAFT_PATH = 'seller/service-registration-draft';

export type RegistrationDraftData = {
  formatVersion: 2;
  baseVersionId?: string;
  /** null keeps the source version's introduction until the seller edits it. */
  introduction: IntroductionBlocks | null;
  product: ProductFields;
  sourceLocale: ServiceLocale;
  thumbnail: ServiceThumbnail | null;
  provider: ProviderFields;
  schema: string;
  base: Record<string, unknown>;
  advanced: boolean;
  advancedText: string;
  step: number;
};

export type ServiceRegistrationDraft = {
  revision: number;
  data: unknown;
  updatedAt: string | null;
  filesById?: RenderFilesById;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

export function readRegistrationDraft(value: unknown): RegistrationDraftData | null {
  if (!isRecord(value) || !isRecord(value.product) || !isRecord(value.provider))
    return null;
  const { product, provider, schema, base, advancedText, advanced, step, sourceLocale } =
    value;
  const fourSteps = value.formatVersion === 2;
  const {
    prices,
    title,
    description,
    deliverables,
    wallet,
    visibility,
    embed,
    trialUser,
    trialDaily,
  } = product;
  if (
    (sourceLocale !== 'en' && sourceLocale !== 'ko' && sourceLocale !== 'ja') ||
    (value.formatVersion !== undefined && !fourSteps) ||
    (fourSteps &&
      (typeof deliverables !== 'string' ||
        (value.baseVersionId !== undefined && typeof value.baseVersionId !== 'string') ||
        (value.introduction !== null && !isDraftIntroduction(value.introduction)))) ||
    typeof title !== 'string' ||
    typeof description !== 'string' ||
    typeof wallet !== 'string' ||
    (visibility !== 'PUBLIC' && visibility !== 'UNLISTED' && visibility !== 'PRIVATE') ||
    (embed !== 'OWNER_ONLY' && embed !== 'PUBLIC' && embed !== 'DISABLED') ||
    typeof trialUser !== 'number' ||
    !Number.isSafeInteger(trialUser) ||
    typeof trialDaily !== 'number' ||
    !Number.isSafeInteger(trialDaily) ||
    !Array.isArray(prices) ||
    !prices.every(
      (price) =>
        isRecord(price) &&
        typeof price.assetId === 'string' &&
        typeof price.amount === 'string',
    ) ||
    typeof provider.origin !== 'string' ||
    typeof provider.execute !== 'string' ||
    typeof provider.status !== 'string' ||
    typeof provider.audience !== 'string' ||
    typeof schema !== 'string' ||
    !isRecord(base) ||
    typeof advancedText !== 'string' ||
    typeof advanced !== 'boolean' ||
    (step !== 0 && step !== 1 && step !== 2 && !(fourSteps && step === 3))
  )
    return null;
  let restoredBinding: Record<string, unknown> | undefined;
  if (advanced) {
    try {
      const parsed: unknown = JSON.parse(advancedText);
      if (isRecord(parsed)) restoredBinding = parsed;
    } catch {
      // Keep incomplete legacy JSON in the draft and continue with the saved fields.
    }
  }
  return {
    formatVersion: 2,
    ...(typeof value.baseVersionId === 'string' && {
      baseVersionId: value.baseVersionId,
    }),
    introduction: fourSteps ? (value.introduction as IntroductionBlocks | null) : null,
    sourceLocale,
    product: {
      title,
      description,
      deliverables: typeof deliverables === 'string' ? deliverables : '',
      ...(typeof product.deliveryDeadlineSeconds === 'number' && {
        deliveryDeadlineSeconds: product.deliveryDeadlineSeconds,
      }),
      ...(isDeliveryDeadlineUnit(product.deliveryDeadlineUnit) && {
        deliveryDeadlineUnit: product.deliveryDeadlineUnit,
      }),
      ...(typeof product.postCompletionRefundPolicy === 'string' && {
        postCompletionRefundPolicy: product.postCompletionRefundPolicy,
      }),
      prices,
      wallet,
      visibility,
      embed,
      trialUser,
      trialDaily,
    },
    thumbnail: parseServiceThumbnail(value.thumbnail),
    provider: restoredBinding
      ? readProvider(restoredBinding)
      : {
          ...(provider.workspaceDelivery === true && { workspaceDelivery: true }),
          origin: provider.origin,
          execute: provider.execute,
          status: provider.status,
          audience: provider.audience,
        },
    schema,
    base: restoredBinding ?? base,
    advanced: advanced && !restoredBinding,
    advancedText: restoredBinding ? '' : advancedText,
    step: fourSteps || step === 0 ? step : step + 1,
  };
}

type DraftTransport = {
  save(revision: number, data: RegistrationDraftData): Promise<ServiceRegistrationDraft>;
  remove(revision: number): Promise<ServiceRegistrationDraft>;
};

type DraftState = {
  status: 'idle' | 'pending' | 'saving' | 'saved' | 'deleting' | 'error' | 'conflict';
  dirty: boolean;
  hasDraft: boolean;
};

export function registrationDraftTransport(serviceId?: string): DraftTransport {
  return {
    save: (revision, data) =>
      serviceRequest(SERVICE_REGISTRATION_DRAFT_PATH, {
        body: { serviceId, revision, data },
      }),
    remove: (revision) =>
      serviceRequest(`${SERVICE_REGISTRATION_DRAFT_PATH}/delete`, {
        body: { serviceId, revision },
      }),
  };
}

/** Keep one revision in flight, including when a second edit arrives during a save. */
export class RegistrationDraftController {
  private listeners = new Set<() => void>();
  private state: DraftState;
  private current: { data: RegistrationDraftData; key: string };
  private awaiting?: { data: RegistrationDraftData; key: string };
  private acknowledgedKey: string;
  private timer?: ReturnType<typeof setTimeout>;
  private inFlight?: Promise<number>;
  private revision: number;
  private active = false;
  private deleting = false;

  constructor(
    initial: RegistrationDraftData,
    existing: ServiceRegistrationDraft | undefined,
    private readonly transport: DraftTransport,
    private readonly delay = 650,
  ) {
    this.revision = existing?.revision ?? 0;
    this.current = { data: initial, key: JSON.stringify(initial) };
    this.acknowledgedKey = this.current.key;
    const hasDraft = existing?.data != null;
    this.state = { status: hasDraft ? 'saved' : 'idle', dirty: false, hasDraft };
  }

  getSnapshot = () => this.state;

  markConflict = () => {
    this.cancelTimer();
    this.emit({ status: 'conflict', dirty: true });
  };

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  activate = () => {
    this.active = true;
    if (this.state.dirty && this.state.status === 'pending') this.schedule();
  };

  deactivate = () => {
    this.active = false;
    this.cancelTimer();
  };

  update(data: RegistrationDraftData) {
    const key = JSON.stringify(data);
    if (key === this.current.key) return;
    this.current = { data, key };
    if (!this.active || this.deleting) return;
    const dirty = key !== this.acknowledgedKey || !!this.awaiting;
    if (this.inFlight || this.state.status === 'conflict') {
      this.emit({ dirty });
      return;
    }
    this.emit({
      status: dirty ? 'pending' : this.state.hasDraft ? 'saved' : 'idle',
      dirty,
    });
    if (dirty) this.schedule();
    else this.cancelTimer();
  }

  flush = async () => {
    this.cancelTimer();
    if (this.state.status === 'conflict') throw new Error('SERVICE_DRAFT_CONFLICT');
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.save();
    try {
      return await this.inFlight;
    } finally {
      this.inFlight = undefined;
    }
  };

  discard = async () => {
    this.cancelTimer();
    this.deleting = true;
    try {
      // An already dispatched write owns the next revision.
      await this.inFlight;
      this.emit({ status: 'deleting' });
      // Resolve a previous write whose response was lost before deleting its revision.
      if (this.awaiting) await this.send(this.awaiting);
      const deleted = await this.transport.remove(this.revision);
      this.revision = deleted.revision;
      this.acknowledgedKey = this.current.key;
      this.emit({ status: 'idle', dirty: false, hasDraft: false });
    } catch (error) {
      this.setError(error);
      throw error;
    } finally {
      this.deleting = false;
    }
  };

  private async save() {
    try {
      while (
        this.active &&
        !this.deleting &&
        (this.awaiting || this.current.key !== this.acknowledgedKey)
      ) {
        this.emit({ status: 'saving', dirty: true });
        await this.send(this.awaiting ?? this.current);
      }
      this.emit({
        status: this.state.hasDraft ? 'saved' : 'idle',
        dirty: this.current.key !== this.acknowledgedKey || !!this.awaiting,
      });
      return this.revision;
    } catch (error) {
      this.setError(error);
      throw error;
    }
  }

  private async send(change: { data: RegistrationDraftData; key: string }) {
    this.awaiting = change;
    try {
      const saved = await this.transport.save(this.revision, change.data);
      this.revision = saved.revision;
      this.acknowledgedKey = change.key;
      this.awaiting = undefined;
      this.emit({ hasDraft: true });
    } catch (error) {
      if (error instanceof ServiceApiError && error.status < 500)
        this.awaiting = undefined;
      throw error;
    }
  }

  private setError(error: unknown) {
    this.emit({
      status:
        error instanceof ServiceApiError && error.code === 'SERVICE_DRAFT_CONFLICT'
          ? 'conflict'
          : 'error',
    });
  }

  private schedule() {
    this.cancelTimer();
    this.timer = setTimeout(() => void this.flush().catch(() => {}), this.delay);
  }

  private cancelTimer() {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private emit(update: Partial<DraftState>) {
    this.state = { ...this.state, ...update };
    for (const listener of this.listeners) listener();
  }
}
