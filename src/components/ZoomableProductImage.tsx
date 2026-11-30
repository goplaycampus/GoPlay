import { useEffect, useRef, useState } from 'react';
import { Package, ZoomIn, ZoomOut } from 'lucide-react';
import {
  computeZoomGeometry,
  DEFAULT_LOUPE_SIZE,
  DEFAULT_ZOOM_LEVEL,
  ZOOM_LEVELS,
  type ZoomGeometry,
  type ZoomLevel,
} from '../utils/imageZoom';

interface ZoomableProductImageProps {
  src?: string;
  alt: string;
  aspectClass?: string;
  priority?: boolean;
}

const DEFAULT_CENTER_GEOMETRY: ZoomGeometry = {
  xPct: 50,
  yPct: 50,
  pointerX: 0,
  pointerY: 0,
  loupeLeft: 0,
  loupeTop: 0,
  imgWidth: 0,
  imgHeight: 0,
  imgLeft: 0,
  imgTop: 0,
};

export function ZoomableProductImage({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  priority = false,
}: ZoomableProductImageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastClientPosRef = useRef<{ x: number; y: number } | null>(null);

  const [failed, setFailed] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>(DEFAULT_ZOOM_LEVEL);
  const [isHovering, setIsHovering] = useState(false);
  const [isLockedZoom, setIsLockedZoom] = useState(false);
  const [controlHovered, setControlHovered] = useState(false);
  const [geometry, setGeometry] = useState<ZoomGeometry>(DEFAULT_CENTER_GEOMETRY);

  useEffect(() => {
    setFailed(false);
    setIsHovering(false);
    setIsLockedZoom(false);
    setControlHovered(false);
    setGeometry(DEFAULT_CENTER_GEOMETRY);
    lastClientPosRef.current = null;
  }, [src]);

  useEffect(() => {
    const el = containerRef.current;
    const pos = lastClientPosRef.current;
    if (!el || !pos) return;
    const rect = el.getBoundingClientRect();
    setGeometry(computeZoomGeometry(pos.x, pos.y, rect, zoomLevel, DEFAULT_LOUPE_SIZE));
  }, [zoomLevel]);

  if (!src || failed) {
    return (
      <div className="rounded-lg overflow-hidden border border-[#E5E5E5] dark:border-[#2A2A2A]">
        <div
          className={`${aspectClass} w-full bg-gradient-to-br from-[#F4F4F4] to-[#E5E5E5] dark:from-[#1B1B1B] dark:to-[#242424] flex flex-col items-center justify-center p-4 text-center`}
          role="img"
          aria-label={alt}
        >
          <Package className="w-8 h-8 text-[#292929]/50 dark:text-[#D4D4D4]/50 mb-2" strokeWidth={1.5} />
          <span className="text-xs font-medium text-[#292929]/70 dark:text-[#D4D4D4]/75 line-clamp-2 max-w-[180px]">
            {alt}
          </span>
        </div>
      </div>
    );
  }

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    lastClientPosRef.current = { x: clientX, y: clientY };
    const rect = el.getBoundingClientRect();
    setGeometry(computeZoomGeometry(clientX, clientY, rect, zoomLevel, DEFAULT_LOUPE_SIZE));
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' && !isLockedZoom) return;
    if (e.pointerType !== 'touch') {
      setIsHovering(true);
    }
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerLeave = () => {
    setIsHovering(false);
    setControlHovered(false);
  };

  const toggleLockedZoom = () => {
    setIsLockedZoom((prev) => {
      const next = !prev;
      if (next && !lastClientPosRef.current && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        lastClientPosRef.current = { x: centerX, y: centerY };
        setGeometry(computeZoomGeometry(centerX, centerY, rect, zoomLevel, DEFAULT_LOUPE_SIZE));
      }
      return next;
    });
  };

  const showLoupe = isHovering && !isLockedZoom && !controlHovered && geometry.imgWidth > 0;

  return (
    <div
      className="space-y-2.5"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && isLockedZoom) {
          e.stopPropagation();
          setIsLockedZoom(false);
        }
      }}
    >
      <div
        ref={containerRef}
        data-testid="product-zoom-stage"
        data-zoomed={isLockedZoom ? 'true' : 'false'}
        data-zoom-level={String(zoomLevel)}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={toggleLockedZoom}
        className={`relative rounded-lg overflow-hidden border border-[#E5E5E5] dark:border-[#2A2A2A] ${aspectClass} w-full bg-[#F4F4F4] dark:bg-[#1B1B1B] select-none ${
          isLockedZoom ? 'cursor-zoom-out touch-none' : 'cursor-zoom-in'
        }`}
      >
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setFailed(true)}
          style={
            isLockedZoom
              ? {
                  transform: `scale(${zoomLevel})`,
                  transformOrigin: `${geometry.xPct}% ${geometry.yPct}%`,
                }
              : undefined
          }
          className="w-full h-full object-cover transition-transform duration-150 ease-out will-change-transform"
        />

        {/* Optical Magnifying Loupe on desktop hover */}
        {showLoupe && (
          <div
            data-testid="product-zoom-loupe"
            aria-hidden="true"
            style={{
              width: `${DEFAULT_LOUPE_SIZE}px`,
              height: `${DEFAULT_LOUPE_SIZE}px`,
              left: `${geometry.loupeLeft}px`,
              top: `${geometry.loupeTop}px`,
            }}
            className="pointer-events-none absolute z-10 rounded-full overflow-hidden border-2 border-white dark:border-[#141414] ring-2 ring-[#111111] dark:ring-[#B7F500] shadow-[0_12px_30px_rgba(0,0,0,0.32)] bg-[#F4F4F4] dark:bg-[#1B1B1B]"
          >
            <img
              src={src}
              alt=""
              referrerPolicy="no-referrer"
              draggable={false}
              style={{
                width: `${geometry.imgWidth}px`,
                height: `${geometry.imgHeight}px`,
                left: `${geometry.imgLeft}px`,
                top: `${geometry.imgTop}px`,
              }}
              className="pointer-events-none absolute max-w-none object-cover select-none"
            />
            <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border border-[#111111]/60 dark:border-[#B7F500]/80 bg-white/25" />
            <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#111111]/80 text-white font-mono-num text-[10px] font-bold leading-none">
              {zoomLevel}×
            </span>
          </div>
        )}

        {/* Accessible toggle button for click, keyboard, and touch zoom */}
        <button
          type="button"
          data-testid="toggle-image-zoom-btn"
          aria-pressed={isLockedZoom}
          aria-label={isLockedZoom ? `Reset zoom on ${alt}` : `Zoom in on ${alt} (${zoomLevel}x)`}
          onPointerEnter={() => setControlHovered(true)}
          onPointerLeave={() => setControlHovered(false)}
          onClick={(e) => {
            e.stopPropagation();
            toggleLockedZoom();
          }}
          className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white/95 dark:bg-[#141414]/95 text-[#111111] dark:text-[#F5F5F5] text-xs font-semibold shadow-sm hover:border-[#111111] dark:hover:border-[#B7F500] focus-visible:outline-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#B7F500] transition-colors whitespace-nowrap"
        >
          {isLockedZoom ? (
            <>
              <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Zoom</span>
            </>
          ) : (
            <>
              <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Inspect Zoom</span>
            </>
          )}
        </button>
      </div>

      {/* Magnification bar below the image */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-[#525252] dark:text-[#A3A3A3]" data-testid="zoom-hint-text">
          {isLockedZoom
            ? `Zoomed ${zoomLevel}× · Move cursor or drag to inspect`
            : 'Hover to magnify · Click image to lock zoom'}
        </p>

        <div
          className="inline-flex items-center rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] bg-[#F4F4F4] dark:bg-[#1C1C1C] p-0.5"
          role="group"
          aria-label="Magnification level"
        >
          {ZOOM_LEVELS.map((level) => {
            const active = zoomLevel === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setZoomLevel(level)}
                aria-pressed={active}
                data-testid={`zoom-level-${String(level).replace('.', '_')}`}
                className={`px-2 py-1 rounded font-mono-num text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111]'
                    : 'text-[#525252] dark:text-[#A3A3A3] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                }`}
              >
                {level}×
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
