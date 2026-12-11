import AsyncStorage from '@react-native-async-storage/async-storage';

export const INVOICE_DRAFT_VERSION = 1;

// Keep unresolved idempotency records available after logout, but only to the same account.
export const invoiceDraftKey = (accountId: string, invoiceId?: string): string =>
  `invoice_draft:v${INVOICE_DRAFT_VERSION}:${accountId}:${invoiceId ?? 'new'}`;

export interface InvoiceDraftRecord {
  version: number;
  accountId: string;
  draftId: string;
  values: unknown;
}

export interface PendingInvoiceCreate<Payload extends Record<string, unknown>> {
  key: string;
  requestText: string;
  payload: Payload;
  invoiceId?: string;
  savedPayload?: Payload;
  pendingUpdate?: {
    requestText: string;
    payload: Payload;
  };
  completed?: boolean;
}

export interface InvoiceDraftSnapshot<Payload extends Record<string, unknown>> {
  draft: InvoiceDraftRecord | null;
  operation: PendingInvoiceCreate<Payload> | null;
}

interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

const operationKeyFor = (draftKey: string): string => `${draftKey}:create-operation`;
const serverIdKeyFor = (draftKey: string): string => `${draftKey}:server-id`;

const asObject = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const parseOperation = <Payload extends Record<string, unknown>>(
  raw: string,
): PendingInvoiceCreate<Payload> => {
  const parsed = asObject(JSON.parse(raw));
  if (!parsed || typeof parsed.key !== 'string' || typeof parsed.requestText !== 'string') {
    throw new Error('Saved invoice recovery data is invalid.');
  }

  const payload = parsed.payload === undefined
    ? JSON.parse(parsed.requestText)
    : parsed.payload;
  if (!asObject(payload)) throw new Error('Saved invoice recovery payload is invalid.');

  const operation: PendingInvoiceCreate<Payload> = {
    key: parsed.key,
    requestText: parsed.requestText,
    payload: payload as Payload,
  };
  if (typeof parsed.invoiceId === 'string') operation.invoiceId = parsed.invoiceId;
  if (typeof parsed.completed === 'boolean') operation.completed = parsed.completed;
  if (parsed.savedPayload !== undefined && asObject(parsed.savedPayload)) {
    operation.savedPayload = parsed.savedPayload as Payload;
  }
  const pendingUpdate = asObject(parsed.pendingUpdate);
  if (
    pendingUpdate &&
    typeof pendingUpdate.requestText === 'string' &&
    asObject(pendingUpdate.payload)
  ) {
    operation.pendingUpdate = {
      requestText: pendingUpdate.requestText,
      payload: pendingUpdate.payload as Payload,
    };
  }
  return operation;
};

const operationId = (): string =>
  `invoice-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;

const invoiceIdFrom = (response: unknown): string | undefined => {
  const root = asObject(response);
  const data = asObject(root?.data);
  const invoice = asObject(root?.invoice) ?? asObject(data?.invoice) ?? data ?? root;
  const id = invoice?._id ?? invoice?.id;
  return typeof id === 'string' && id.length > 0 ? id : undefined;
};

const responseStatus = (error: unknown): number | undefined => {
  const status = asObject(error)?.status;
  return typeof status === 'number' ? status : undefined;
};

const isDefinitiveCreateRejection = (error: unknown): boolean =>
  [400, 404, 422].includes(responseStatus(error) ?? -1);

export class InvoiceDraftPersistence<Payload extends Record<string, unknown>> {
  private readonly queues = new Map<string, Promise<void>>();

  constructor(private readonly storage: KeyValueStorage = AsyncStorage) {}

  private runSerially<T>(draftKey: string, action: () => Promise<T>): Promise<T> {
    const previous = this.queues.get(draftKey) ?? Promise.resolve();
    const running = previous.then(action);
    const settled = running.then(() => undefined, () => undefined);
    this.queues.set(draftKey, settled);
    return running.finally(() => {
      if (this.queues.get(draftKey) === settled) this.queues.delete(draftKey);
    });
  }

  load(draftKey: string, accountId: string): Promise<InvoiceDraftSnapshot<Payload>> {
    return this.runSerially(draftKey, async () => {
      const rawDraft = await this.storage.getItem(draftKey);
      let draft: InvoiceDraftRecord | null = null;
      if (rawDraft !== null) {
        const parsed = asObject(JSON.parse(rawDraft));
        if (
          !parsed ||
          parsed.version !== INVOICE_DRAFT_VERSION ||
          !asObject(parsed.values)
        ) {
          throw new Error('Saved invoice draft is invalid.');
        }
        if (typeof parsed.accountId === 'string' && parsed.accountId !== accountId) {
          throw new Error('Saved invoice draft belongs to another account.');
        }
        draft = {
          version: INVOICE_DRAFT_VERSION,
          accountId,
          draftId: typeof parsed.draftId === 'string' ? parsed.draftId : operationId(),
          values: parsed.values,
        };
      }

      const rawOperation = await this.storage.getItem(operationKeyFor(draftKey));
      let operation = rawOperation === null ? null : parseOperation<Payload>(rawOperation);
      if (operation && !operation.invoiceId && !operation.completed) {
        const legacyServerId = await this.storage.getItem(serverIdKeyFor(draftKey));
        if (legacyServerId) {
          operation.invoiceId = legacyServerId;
          operation.savedPayload = operation.payload;
        }
      }
      return { draft, operation };
    });
  }

  saveDraft(draftKey: string, draft: InvoiceDraftRecord): Promise<void> {
    return this.runSerially(draftKey, async () => {
      await this.storage.setItem(draftKey, JSON.stringify(draft));
    });
  }

  saveOperation(
    draftKey: string,
    operation: PendingInvoiceCreate<Payload>,
  ): Promise<void> {
    return this.runSerially(draftKey, async () => {
      await this.storage.setItem(operationKeyFor(draftKey), JSON.stringify(operation));
      if (operation.invoiceId) {
        await this.storage.setItem(serverIdKeyFor(draftKey), operation.invoiceId);
      }
    });
  }

  clearOperation(draftKey: string): Promise<void> {
    return this.runSerially(draftKey, async () => {
      await this.storage.removeItem(serverIdKeyFor(draftKey));
      await this.storage.removeItem(operationKeyFor(draftKey));
    });
  }

  clearLegacyServerId(draftKey: string): Promise<void> {
    return this.runSerially(draftKey, async () => {
      await this.storage.removeItem(serverIdKeyFor(draftKey));
    });
  }

  clearDraft(draftKey: string): Promise<void> {
    return this.runSerially(draftKey, async () => {
      await this.storage.removeItem(draftKey);
    });
  }

  discard(draftKey: string): Promise<boolean> {
    return this.runSerially(draftKey, async () => {
      const rawOperation = await this.storage.getItem(operationKeyFor(draftKey));
      const operation = rawOperation === null
        ? null
        : parseOperation<Payload>(rawOperation);
      if (operation && !operation.completed) return false;
      await this.storage.removeItem(draftKey);
      await this.storage.removeItem(serverIdKeyFor(draftKey));
      await this.storage.removeItem(operationKeyFor(draftKey));
      return true;
    });
  }

  finish(
    draftKey: string,
    operation: PendingInvoiceCreate<Payload>,
  ): Promise<unknown | null> {
    return this.runSerially(draftKey, async () => {
      try {
        await this.storage.setItem(
          operationKeyFor(draftKey),
          JSON.stringify({ ...operation, completed: true }),
        );
      } catch (error) {
        return error;
      }
      try {
        await this.storage.removeItem(draftKey);
      } catch (error) {
        return error;
      }
      try {
        await this.storage.removeItem(serverIdKeyFor(draftKey));
        await this.storage.removeItem(operationKeyFor(draftKey));
        return null;
      } catch (error) {
        return error;
      }
    });
  }

  cleanupCompleted(draftKey: string): Promise<unknown | null> {
    return this.runSerially(draftKey, async () => {
      try {
        await this.storage.removeItem(draftKey);
      } catch (error) {
        return error;
      }
      try {
        await this.storage.removeItem(serverIdKeyFor(draftKey));
        await this.storage.removeItem(operationKeyFor(draftKey));
        return null;
      } catch (error) {
        return error;
      }
    });
  }
}

export const createInvoiceSaveLock = () => {
  let locked = false;
  return {
    async run<T>(action: () => Promise<T>): Promise<{ started: boolean; value?: T }> {
      if (locked) return { started: false };
      locked = true;
      try {
        return { started: true, value: await action() };
      } finally {
        locked = false;
      }
    },
  };
};

export const saveInvoiceWithRecovery = async <
  Payload extends Record<string, unknown> & { _id?: string },
  Values,
>(options: {
  persistence: InvoiceDraftPersistence<Payload>;
  draftKey: string;
  accountId: string;
  draftId: string;
  values: Values;
  payload: Payload;
  save: (body: Payload, idempotencyKey: string) => Promise<unknown>;
  onServerSaved: () => void;
}): Promise<{
  serverSucceeded: boolean;
  recoveryRequired?: boolean;
  invoiceId?: string;
  response?: unknown;
  cleanupError?: unknown;
}> => {
  const {
    persistence,
    draftKey,
    accountId,
    draftId,
    values,
    payload,
    save,
    onServerSaved,
  } = options;
  await persistence.saveDraft(draftKey, {
    version: INVOICE_DRAFT_VERSION,
    accountId,
    draftId,
    values,
  });

  if (payload._id) {
    const response = await save(payload, operationId());
    onServerSaved();
    return {
      serverSucceeded: true,
      invoiceId: payload._id,
      response,
      cleanupError: await persistence.clearDraft(draftKey).then(() => null, (error) => error),
    };
  }

  let operation = (await persistence.load(draftKey, accountId)).operation;
  if (operation?.completed) {
    const cleanupError = await persistence.cleanupCompleted(draftKey);
    if (cleanupError) {
      return {
        serverSucceeded: true,
        recoveryRequired: true,
        invoiceId: operation.invoiceId,
        cleanupError,
      };
    }
    operation = null;
  }

  if (!operation) {
    await persistence.clearLegacyServerId(draftKey);
    const requestText = JSON.stringify(payload);
    operation = {
      key: operationId(),
      requestText,
      payload,
    };
    await persistence.saveOperation(draftKey, operation);
  }

  let response: unknown;
  let invoiceId = operation.invoiceId;
  if (!invoiceId) {
    try {
      response = await save(operation.payload, operation.key);
    } catch (error) {
      if (isDefinitiveCreateRejection(error)) {
        await persistence.clearOperation(draftKey);
      }
      throw error;
    }
    invoiceId = invoiceIdFrom(response);
    if (!invoiceId) {
      return { serverSucceeded: true, recoveryRequired: true, response };
    }
    operation = {
      ...operation,
      invoiceId,
      savedPayload: operation.payload,
    };
    try {
      await persistence.saveOperation(draftKey, operation);
    } catch (error) {
      if (JSON.stringify(payload) !== JSON.stringify(operation.payload)) {
        return {
          serverSucceeded: true,
          recoveryRequired: true,
          invoiceId,
          response,
          cleanupError: error,
        };
      }
    }
  }

  if (!invoiceId) {
    return { serverSucceeded: true, recoveryRequired: true, response };
  }

  let savedPayload = operation.savedPayload ?? operation.payload;
  if (operation.pendingUpdate) {
    response = await save(
      { ...operation.pendingUpdate.payload, _id: invoiceId } as Payload,
      operation.key,
    );
    savedPayload = operation.pendingUpdate.payload;
    operation = {
      ...operation,
      savedPayload,
      pendingUpdate: undefined,
    };
    try {
      await persistence.saveOperation(draftKey, operation);
    } catch (error) {
      return {
        serverSucceeded: true,
        recoveryRequired: true,
        invoiceId,
        response,
        cleanupError: error,
      };
    }
  }

  if (JSON.stringify(payload) !== JSON.stringify(savedPayload)) {
    const pendingUpdate = {
      requestText: JSON.stringify(payload),
      payload,
    };
    const preparedOperation = {
      ...operation,
      invoiceId,
      savedPayload,
      pendingUpdate,
    };
    try {
      await persistence.saveOperation(draftKey, preparedOperation);
    } catch (error) {
      return {
        serverSucceeded: true,
        recoveryRequired: true,
        invoiceId,
        response,
        cleanupError: error,
      };
    }
    response = await save({ ...payload, _id: invoiceId } as Payload, operation.key);
    operation = {
      ...preparedOperation,
      savedPayload: payload,
      pendingUpdate: undefined,
    };
    try {
      await persistence.saveOperation(draftKey, operation);
    } catch (error) {
      return {
        serverSucceeded: true,
        recoveryRequired: true,
        invoiceId,
        response,
        cleanupError: error,
      };
    }
  }

  onServerSaved();
  return {
    serverSucceeded: true,
    invoiceId,
    response,
    cleanupError: await persistence.finish(draftKey, {
      ...operation,
      invoiceId,
      savedPayload,
    }),
  };
};
