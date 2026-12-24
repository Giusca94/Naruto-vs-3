import { getIconInnerSvg } from '../game/icons';

interface IconBadgeProps {
  raw?: string | null;
  size?: number;
  className?: string;
}

export function IconBadge({ raw, size = 24, className = '' }: IconBadgeProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={`shrink-0 inline-block align-middle ${className}`}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: getIconInnerSvg(raw) }}
    />
  );
}
