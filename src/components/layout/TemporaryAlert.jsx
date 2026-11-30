import { useEffect, useEffectEvent, useState } from 'react';
import { Alert, Collapse } from '@mui/material';

export const FEEDBACK_DURATION = 3000;

export default function TemporaryAlert({ onClose, children, ...props }) {
  const [visible, setVisible] = useState(true);
  const dismiss = useEffectEvent(() => onClose?.());
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      setVisible(false);
      dismiss();
    }, FEEDBACK_DURATION);
    return () => clearTimeout(timer);
  }, [visible]);

  return (
    <Collapse in={visible} unmountOnExit>
      <Alert {...props} onClose={event => { setVisible(false); onClose?.(event); }}>{children}</Alert>
    </Collapse>
  );
}
