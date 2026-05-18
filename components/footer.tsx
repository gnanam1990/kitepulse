import { Separator } from "@/components/ui/separator";

export function Footer() {
  return (
    <footer className="border-t border-border/40 py-6 mt-8">
      <div className="container max-w-screen-2xl flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
        <div className="flex items-center gap-4">
          <span>
            Built on{" "}
            <a
              href="https://github.com/gnanam1990/kiteindex"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-foreground"
            >
              KiteIndex
            </a>
          </span>
          <Separator orientation="vertical" className="h-4" />
          <span>
            <a
              href="https://github.com/gnanam1990/kitepulse"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-foreground"
            >
              Source on GitHub
            </a>
          </span>
        </div>
        <div className="text-xs">MIT License</div>
      </div>
    </footer>
  );
}
