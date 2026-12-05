import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  NeighbourhoodCallsData,
  NeighbourhoodCrimeData,
} from '@rdrnt/tps-calls-shared';

export interface NeighbourhoodCrimeState {
  /** Unset until loaded; stays unset if the stats are missing or failed to load. */
  data?: NeighbourhoodCrimeData;
  /** Calls to police per neighbourhood; loaded and left unset independently of `data`. */
  calls?: NeighbourhoodCallsData;
  loading: boolean;
}

const initialState: NeighbourhoodCrimeState = { loading: false };

type WithNeighbourhoodCrime = { neighbourhoodCrime: NeighbourhoodCrimeState };

const settle = async <T>(
  load: () => Promise<T | undefined>,
  what: string
): Promise<T | undefined> => {
  try {
    const result = await load();
    if (!result) console.warn(`Neighbourhood ${what} are missing`);
    return result;
  } catch (error) {
    console.warn(
      `Couldn't load neighbourhood ${what}`,
      error instanceof Error ? error.message : error
    );
    return undefined;
  }
};

/**
 * Loads the neighbourhood crime stats and call totals once per session, in
 * parallel. Each is independent: a missing or failed doc stays unset (and is
 * retried by a later dispatch) without hiding the other.
 */
export const fetchNeighbourhoodCrime = createAsyncThunk(
  'neighbourhoodCrime/fetch',
  async (_arg: void, { getState }) => {
    const { getNeighbourhoodCrime, getNeighbourhoodCalls } =
      await import('../../helpers/firebase/neighbourhoodCrime');
    const state = (getState() as WithNeighbourhoodCrime).neighbourhoodCrime;
    const [data, calls] = await Promise.all([
      state.data ?? settle(getNeighbourhoodCrime, 'crime stats'),
      state.calls ?? settle(getNeighbourhoodCalls, 'call totals'),
    ]);
    return { data, calls };
  },
  {
    condition: (_arg: void, { getState }) => {
      const { data, calls, loading } = (getState() as WithNeighbourhoodCrime)
        .neighbourhoodCrime;
      return !(data && calls) && !loading;
    },
  }
);

const neighbourhoodCrimeSlice = createSlice({
  name: 'neighbourhoodCrime',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(fetchNeighbourhoodCrime.pending, state => {
        state.loading = true;
      })
      .addCase(fetchNeighbourhoodCrime.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload.data) state.data = action.payload.data;
        if (action.payload.calls) state.calls = action.payload.calls;
      })
      .addCase(fetchNeighbourhoodCrime.rejected, (state, action) => {
        state.loading = false;
        console.warn("Couldn't load neighbourhood stats", action.error.message);
      });
  },
});

export default neighbourhoodCrimeSlice.reducer;
