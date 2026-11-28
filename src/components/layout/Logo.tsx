export function Logo({ size = 32, withText = true }: { size?: number; withText?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src="/favicon.svg" width={size} height={size} alt="" aria-hidden className="rounded-[22%] shadow-[0_1px_3px_rgb(0_0_0/0.2)]" />
      {withText && <span className="text-[1.1875rem] font-bold tracking-tight">VYBES <span className="text-accent">LYNK</span></span>}
    </span>
  );
}
