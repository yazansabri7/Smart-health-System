import { useEffect, useState } from 'react';
import { useMediaQuery } from '@mui/material';

// Counts from 0 up to the value (about 800 ms). Reduced-motion users get the value at once.
export default function useCountUp(value, duration = 800) {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [animation, setAnimation] = useState({ value, progress: 0 });

  useEffect(() => {
    if (reduced || !Number.isFinite(value)) return;
    const start = performance.now();
    let frame;
    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      setAnimation({ value, progress });
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, reduced]);

  if (reduced || !Number.isFinite(value)) return value;
  // A new value starts again from 0; the ease-out makes the end of the count slower.
  const progress = animation.value === value ? animation.progress : 0;
  return value * (1 - (1 - progress) ** 3);
}
