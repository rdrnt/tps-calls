import { FunctionComponent, useEffect } from 'react';

import { useAppDispatch } from '../../store';
import { setRecentCalls } from '../../store/actions';
import { listenToRecentCalls } from '../../helpers/firebase/recentCalls';

/**
 * Keeps `state.recentCalls` current while mounted. Rendered by the live stats
 * panel, so the doc is only listened to while someone is looking at it.
 */
const RecentCallsListener: FunctionComponent = () => {
  const dispatch = useAppDispatch();

  useEffect(
    () =>
      listenToRecentCalls(
        data => dispatch(setRecentCalls(data)),
        error => {
          console.warn("Couldn't listen to recent calls", error.message);
          dispatch(setRecentCalls(undefined));
        }
      ),
    [dispatch]
  );

  return null;
};

export default RecentCallsListener;
