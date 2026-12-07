export function Logo({ className }: { className?: string }) {
  return <img src="/icon.png" alt="" className={`rounded-[22%] ${className ?? ''}`} />
}
