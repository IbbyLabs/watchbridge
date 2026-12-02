import { useEffect, useRef, type MutableRefObject } from 'react';
import {
  createStatusStrip,
  type StatusStripApi,
  type StripBucket,
  type StripItem,
  type StripLabels,
} from '../kit/status-strip.js';
import '../kit/status-strip.css';

interface Props<T extends StripItem> {
  items: T[];
  label: string;
  labels?: StripLabels<T>;
  onSelect?: (bucket: StripBucket<T> | null) => void;
  stripRef?: MutableRefObject<StatusStripApi<T> | null>;
  className?: string;
}

/** React wrapper for the kit status strip: bucketed state bars with drag-to-scrub. */
export function StatusStrip<T extends StripItem>({ items, label, labels, onSelect, stripRef, className }: Props<T>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<StatusStripApi<T> | null>(null);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!rootRef.current) return undefined;
    const api = createStatusStrip<T>(rootRef.current, { onSelect: (bucket) => onSelectRef.current?.(bucket) });
    apiRef.current = api;
    if (stripRef) stripRef.current = api;
    return () => {
      api.destroy();
      apiRef.current = null;
      if (stripRef) stripRef.current = null;
    };
  }, [stripRef]);

  useEffect(() => {
    apiRef.current?.update({ items, label, labels });
  }, [items, label, labels]);

  return <div ref={rootRef} className={className} />;
}
