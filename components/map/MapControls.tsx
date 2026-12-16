export function MapControls({
  onZoom,
  onReset,
}: {
  onZoom: (factor: number) => void;
  onReset: () => void;
}) {
  return (
    <div className="absolute right-2 top-2 flex flex-col gap-1.5">
      {[
        { label: "+", aria: "Zoom in", action: () => onZoom(1.6) },
        { label: "−", aria: "Zoom out", action: () => onZoom(1 / 1.6) },
        { label: "⟲", aria: "Reset view", action: onReset },
      ].map((button) => (
        <button
          key={button.aria}
          type="button"
          aria-label={button.aria}
          onClick={button.action}
          className="theme-panel theme-text flex h-8 w-8 items-center justify-center rounded-lg text-base font-semibold"
        >
          {button.label}
        </button>
      ))}
    </div>
  );
}
