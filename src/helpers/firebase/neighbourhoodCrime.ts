import { doc, getDoc } from 'firebase/firestore';
import {
  FirestoreCollections,
  NEIGHBOURHOOD_CALLS_DOC,
  NeighbourhoodCallsData,
  NeighbourhoodCallsDocument,
  NEIGHBOURHOOD_CRIME_DOC,
  NeighbourhoodCrimeData,
  NeighbourhoodCrimeDocument,
} from '@rdrnt/tps-calls-shared';

import { firestore } from '.';

/** Reads the yearly neighbourhood crime stats, without the non-serializable `updatedAt`. */
export const getNeighbourhoodCrime = async (): Promise<
  NeighbourhoodCrimeData | undefined
> => {
  const snapshot = await getDoc(
    doc(firestore, FirestoreCollections.DATA_INGESTION, NEIGHBOURHOOD_CRIME_DOC)
  );
  if (!snapshot.exists()) return undefined;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { updatedAt, ...data } = snapshot.data() as NeighbourhoodCrimeDocument;
  return data;
};

/** Reads the neighbourhood call totals, without the non-serializable `updatedAt`. */
export const getNeighbourhoodCalls = async (): Promise<
  NeighbourhoodCallsData | undefined
> => {
  const snapshot = await getDoc(
    doc(firestore, FirestoreCollections.DATA_INGESTION, NEIGHBOURHOOD_CALLS_DOC)
  );
  if (!snapshot.exists()) return undefined;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { updatedAt, ...data } = snapshot.data() as NeighbourhoodCallsDocument;
  return data;
};
