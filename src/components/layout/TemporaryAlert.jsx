import { useEffect, useEffectEvent, useState } from 'react';
import { Alert, Collapse, Fade } from '@mui/material';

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
    // Slides down and fades in; fades out when it closes.
    <Collapse in={visible} appear unmountOnExit>
      <Fade in={visible} appear timeout={250}>
        <Alert {...props} onClose={event => { setVisible(false); onClose?.(event); }}
          sx={[{ animation: 'alertIn 300ms cubic-bezier(0, 0, 0.2, 1) backwards' }, ...(Array.isArray(props.sx) ? props.sx : [props.sx])]}>{children}</Alert>
      </Fade>
    </Collapse>
  );
}
