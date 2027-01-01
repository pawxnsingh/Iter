import { brandName } from "@iter/brand/identity";
import "@iter/brand/identity.css";

export default function Loading({ className = "iter-loading", label = `Loading ${brandName}` }) {
  return (
    <div className={className} role="status" aria-label={label}>
      <span className="iter-mark" data-iter-cut="loop" aria-hidden="true" />
    </div>
  );
}
