import { hasRegisteredName, getRegistryEntry } from "@/lib/registry";
import { shorten } from "@/lib/utils";
import Link from "next/link";
import { ExternalLink } from "lucide-react";

interface AddressDisplayProps {
  address: string;
  href?: string;
  showFull?: boolean;
}

export function AddressDisplay({ address, href, showFull }: AddressDisplayProps) {
  const registered = hasRegisteredName(address);
  const entry = getRegistryEntry(address);
  const displayName = entry?.name ?? (showFull ? address : shorten(address));

  const content = (
    <span className="inline-flex items-center gap-1">
      {registered ? (
        <span className="font-medium">{displayName}</span>
      ) : (
        <span className="font-mono text-sm">{displayName}</span>
      )}
      {entry?.website && (
        <a
          href={entry.website}
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted-foreground hover:text-foreground"
          onClick={(e) => e.stopPropagation()}
        >
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </span>
  );

  if (href) {
    return (
      <Link href={href} className="hover:underline text-primary">
        {content}
      </Link>
    );
  }

  return content;
}
