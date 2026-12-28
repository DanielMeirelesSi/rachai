import { useToast } from '../lib/toast';

export function Toast() {
  const message = useToast();
  return (
    <div className="toast" role="status" popover="manual" ref={(node) => {
      if (!node) return;
      if (message) {
        node.hidePopover();
        node.showPopover();
      } else node.hidePopover();
    }}>
      {message}
    </div>
  );
}
