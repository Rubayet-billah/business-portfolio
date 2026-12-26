/** The two-brick Guild Brix mark. Colour follows `currentColor`. */
export default function BrickMark({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`g-brick ${className}`}>
      <i />
      <i />
    </span>
  );
}
