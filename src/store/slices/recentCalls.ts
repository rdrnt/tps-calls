import { createSlice, PayloadAction } from '@reduxjs/toolkit';

import type { RecentCallsData } from '../../helpers/recentCalls';

export interface RecentCallsState {
  /** Kept between panel opens so reopening isn't blank. */
  data?: RecentCallsData;
  /** `unavailable` when the doc is missing or can't be read. */
  status: 'loading' | 'ready' | 'unavailable';
}

const initialState: RecentCallsState = { status: 'loading' };

const recentCallsSlice = createSlice({
  name: 'recentCalls',
  initialState,
  reducers: {
    /** `undefined` means the doc is gone, so stale calls aren't shown as current. */
    setRecentCalls: (
      state,
      action: PayloadAction<RecentCallsData | undefined>
    ) => {
      state.data = action.payload;
      state.status = action.payload ? 'ready' : 'unavailable';
    },
  },
});

export const { setRecentCalls } = recentCallsSlice.actions;

export default recentCallsSlice.reducer;
