import { useEffect, useRef, useState } from 'react';

export function useListRefresh(
  page: number,
  setPage: (page: number) => void,
  listKey: string,
  searchSettled: boolean,
  refetch: () => PromiseLike<unknown>,
  clear: () => void,
) {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refreshRequested = useRef(false);
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;

  useEffect(() => {
    if (!refreshing || page !== 1 || !searchSettled) return;
    let active = true;
    void Promise.resolve(refetchRef.current()).then(
      () => {
        if (active) {
          refreshRequested.current = false;
          setRefreshing(false);
        }
      },
      (error: unknown) => {
        if (active) {
          refreshRequested.current = false;
          setRefreshing(false);
          console.error('List refresh failed', error);
        }
      },
    );
    return () => { active = false; };
  }, [listKey, page, refreshing, refreshVersion, searchSettled]);

  const refresh = () => {
    if (refreshRequested.current) return;
    refreshRequested.current = true;
    clear();
    setPage(1);
    setRefreshing(true);
    setRefreshVersion((version) => version + 1);
  };

  return { refresh, refreshing };
}
