import { FunctionComponent } from 'react';

import { Button } from '../ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '../ui/empty';

/** Takes the map loader's place when the map can't load. */
const MapLoadError: FunctionComponent<{ onRetry: () => void }> = ({
  onRetry,
}) => (
  <Empty
    role="alert"
    className="text-foreground absolute top-0 left-0 z-999 h-(--map-height) w-full rounded-none bg-(--map-background)"
  >
    <EmptyHeader>
      <EmptyTitle className="text-2xl">Couldn't load the map</EmptyTitle>
      <EmptyDescription>
        Check your connection, then try again.
      </EmptyDescription>
    </EmptyHeader>
    <EmptyContent>
      <Button onClick={onRetry}>Retry</Button>
    </EmptyContent>
  </Empty>
);

export default MapLoadError;
