const FILTERED = '[Filtered]';
const sensitiveKey = /password|passwd|token|authorization|cookie|secret|api[-_.]?key|x[-_.]?auth/i;
const bodyKey = /^(?:body|query_string)$|(?:^|[-_.])(?:request|response)[-_.]?(?:body|data)(?:$|[-_.])|(?:^|[._])(?:query|fragment)$/i;

const redactString = (value: string): string => {
  if (sensitiveKey.test(value) || /\bbearer\s/i.test(value)) return FILTERED;
  return value.replace(
    /\bhttps?:\/\/[^\s"'<>]+/gi,
    (url) => url.split(/[?#]/, 1)[0],
  );
};

// Sentry events and spans are JSON-like; filtering happens on a copy before upload.
export const redactSentryData = <T>(input: T): T => {
  const ancestors = new WeakSet<object>();
  const visit = (value: unknown, key = '', parent = '', depth = 0): unknown => {
    if (/^(headers|cookies)$/i.test(key) && typeof value === 'object' && value !== null) return {};
    if (sensitiveKey.test(key) || bodyKey.test(key)) return FILTERED;
    if (/^(request|response)$/i.test(parent) && /^(data|body|headers|cookies|query_string)$/i.test(key)) {
      return FILTERED;
    }
    if (typeof value === 'string') return redactString(value);
    if (typeof value !== 'object' || value === null) return value;
    if (depth > 20 || ancestors.has(value)) return FILTERED;
    ancestors.add(value);
    const result = Array.isArray(value)
      ? value.map((item) => visit(item, '', key, depth + 1))
      : Object.fromEntries(
          Object.entries(value).map(([childKey, child]) => [
            childKey,
            visit(child, childKey, key, depth + 1),
          ]),
        );
    ancestors.delete(value);
    return result;
  };
  return visit(input) as T;
};
