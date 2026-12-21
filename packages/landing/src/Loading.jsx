import { brandName } from "@iter/brand/identity";
import "@iter/brand/identity.css";

export default function Loading() {
  return (
    <div className="iter-loading" role="status" aria-label={`Loading ${brandName}`}>
      <span className="iter-mark" data-iter-cut="loop" aria-hidden="true" />
    </div>
  );
}
