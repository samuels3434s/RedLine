import './Skeleton.css'

export function Skeleton({
  width = '100%',
  height = 14,
  radius = 6,
  circle = false,
  className = '',
  style = {},
}) {
  return (
    <span
      className={`skeleton ${circle ? 'skeleton-circle' : ''} ${className}`.trim()}
      aria-hidden="true"
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        borderRadius: circle ? '50%' : typeof radius === 'number' ? `${radius}px` : radius,
        ...style,
      }}
    />
  )
}

export function SkeletonText({
  lines = 2,
  height = 12,
  gap = 8,
  lastWidth = '65%',
}) {
  return (
    <div className="skeleton-text-group" style={{ gap: `${gap}px` }} aria-hidden="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          height={height}
          width={idx === lines - 1 && lines > 1 ? lastWidth : '100%'}
        />
      ))}
    </div>
  )
}
