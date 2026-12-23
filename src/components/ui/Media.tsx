import { cn } from '@/lib/cn';

const RATIOS = {
  '4/5': 'aspect-[4/5]',
  '1/1': 'aspect-square',
  '16/9': 'aspect-video',
  '21/8': 'aspect-[21/8]',
} as const;

type Props = {
  src: string | null | undefined;
  alt: string;
  ratio?: keyof typeof RATIOS;
  /** Eager for the first image above the fold; everything else loads lazily. */
  priority?: boolean;
  sizes?: string;
  rounded?: 'sm' | 'full' | 'none';
  className?: string;
};

/**
 * An image in a box of fixed aspect ratio, so nothing shifts while it loads. Without a source it
 * shows the blush placeholder of the design system; the alt text is then given to assistive
 * technology as the label of that box.
 */
export function Media({
  src,
  alt,
  ratio = '4/5',
  priority = false,
  sizes,
  rounded = 'sm',
  className,
}: Props) {
  const shape = rounded === 'full' ? 'rounded-full' : rounded === 'sm' ? 'rounded-sm' : '';
  const box = cn(
    'relative block w-full overflow-hidden bg-blush-100',
    RATIOS[ratio],
    shape,
    className,
  );
  if (!src) {
    return (
      <span
        role="img"
        aria-label={alt}
        className={cn(box, 'bg-gradient-to-br from-blush-100 via-blush-200 to-gold-100')}
      />
    );
  }
  return (
    <span className={box}>
      <img
        src={src}
        alt={alt}
        sizes={sizes}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        className="absolute inset-0 h-full w-full object-cover"
      />
    </span>
  );
}
