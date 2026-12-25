import { usePublicSettings } from '@/features/cms';
import { formatINR, toPaise } from '@/lib/money';

/**
 * The strip above the header. Its only message so far comes from the store settings: the order
 * value from which shipping is free. Nothing is shown when that setting is absent or zero.
 */
export function AnnouncementBar() {
  const { data } = usePublicSettings();
  const threshold = data?.shipping?.freeShippingThreshold;
  if (!threshold || (toPaise(threshold) ?? 0) <= 0) return null;
  return (
    // A named region: all text on the page sits in a landmark, so screen reader users find it.
    <section
      aria-label="Announcement"
      className="bg-wine-700 px-4 py-2 text-center text-[13px] tracking-[0.04em] text-white"
    >
      Free shipping on orders above {formatINR(threshold)}
    </section>
  );
}
