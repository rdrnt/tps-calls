import { doc, onSnapshot } from 'firebase/firestore';
import {
  FirestoreCollections,
  RECENT_CALLS_DOC,
} from '@rdrnt/tps-calls-shared';

import { firestore } from '.';
import { parseRecentCalls, RecentCallsData } from '../recentCalls';

/** Listens to the calls on TPS's map right now; `undefined` when the doc is missing. */
export const listenToRecentCalls = (
  onChange: (data: RecentCallsData | undefined) => void,
  onError: (error: Error) => void
): ReturnType<typeof onSnapshot> =>
  onSnapshot(
    doc(firestore, FirestoreCollections.DATA_INGESTION, RECENT_CALLS_DOC),
    snapshot =>
      onChange(
        snapshot.exists() ? parseRecentCalls(snapshot.data()) : undefined
      ),
    onError
  );
