export type ModalTypes =
  | 'project-info'
  | 'mobile-app-download'
  | 'incident-filters'
  | 'live-stats';

export interface ModalProps {
  close: () => void;
}
