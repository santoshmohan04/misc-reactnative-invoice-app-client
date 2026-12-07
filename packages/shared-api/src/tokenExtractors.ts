export const unwrapSuccessPayload = <T>(responseBody: T): unknown => {
  if (responseBody && typeof responseBody === 'object') {
    const envelope = responseBody as Record<string, unknown>;
    if ('data' in envelope) return envelope.data;
    if ('responseBody' in envelope) return envelope.responseBody;
  }
  return responseBody;
};

export const extractAccessToken = (response: Response | undefined, parsedBody: unknown): string | null => {
  const headerToken = response?.headers.get('x-auth')
    || response?.headers.get('x-access-token')
    || response?.headers.get('authorization');

  if (headerToken) {
    return headerToken.replace(/^Bearer\\s+/i, '');
  }

  const payload = unwrapSuccessPayload(parsedBody);
  if (payload && typeof payload === 'object') {
    const tokenPayload = payload as {
      accessToken?: string;
      access_token?: string;
      token?: string;
      authToken?: string;
      tokens?: { accessToken?: string; access_token?: string; token?: string };
    };

    return tokenPayload.accessToken
      || tokenPayload.access_token
      || tokenPayload.token
      || tokenPayload.authToken
      || tokenPayload.tokens?.accessToken
      || tokenPayload.tokens?.access_token
      || tokenPayload.tokens?.token
      || null;
  }

  return null;
};

export const extractRefreshToken = (response: Response | undefined, parsedBody: unknown): string | null => {
  const headerRefreshToken = response?.headers.get('x-refresh-token');
  if (headerRefreshToken) {
    return headerRefreshToken;
  }

  const payload = unwrapSuccessPayload(parsedBody);
  if (payload && typeof payload === 'object') {
    const refreshPayload = payload as {
      refreshToken?: string;
      refresh_token?: string;
      tokens?: { refreshToken?: string; refresh_token?: string };
    };

    return refreshPayload.refreshToken
      || refreshPayload.refresh_token
      || refreshPayload.tokens?.refreshToken
      || refreshPayload.tokens?.refresh_token
      || null;
  }

  return null;
};
