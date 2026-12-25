import { useEffect } from 'react';
import { useNavigate } from 'react-router';

/** For a page a tag edit emptied. Replaces, so Back doesn't return to the empty page. */
export function useLeaveWhenEmpty(empty: boolean, listPath: string) {
  const navigate = useNavigate();
  useEffect(() => {
    if (empty) navigate(listPath, { replace: true });
  }, [empty, listPath, navigate]);
}
