export function mergeUniqueById<T extends { _id?: string; id?: string }>(
  existing: T[],
  incoming: T[],
): T[] {
  const merged = [...existing];
  const positions = new Map<string, number>();

  merged.forEach((item, index) => {
    const id = item._id ?? item.id;
    if (id) positions.set(id, index);
  });

  incoming.forEach((item) => {
    const id = item._id ?? item.id;
    if (!id) {
      merged.push(item);
      return;
    }

    const position = positions.get(id);
    if (position === undefined) {
      positions.set(id, merged.length);
      merged.push(item);
    } else {
      merged[position] = item;
    }
  });

  return merged;
}

export interface KeyedPageRecords<T> {
  key: string;
  items: T[];
}

export function ensureSelectedOption<T extends { value: string }>(
  options: T[],
  selected: T | null,
): T[] {
  if (!selected || options.some((option) => option.value === selected.value)) return options;
  return [selected, ...options];
}

export function canLoadNextInvoicePage(page: number, limit: number, hasNextPage: boolean): boolean {
  return hasNextPage && page < 10000 && page * limit <= 10000;
}

export function updatePageRecords<T extends { _id?: string; id?: string }>(
  current: KeyedPageRecords<T>,
  key: string,
  page: number,
  incoming: T[],
): KeyedPageRecords<T> {
  const existing = current.key === key ? current.items : [];
  return {
    key,
    items: page === 1 ? mergeUniqueById([], incoming) : mergeUniqueById(existing, incoming),
  };
}
