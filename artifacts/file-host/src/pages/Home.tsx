import { useGetStats } from "@workspace/api-client-react";
import { UploadZone } from "@/components/UploadZone";
import { FileUp, HardDrive } from "lucide-react";

export default function Home() {
  const { data: stats } = useGetStats();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background selection:bg-primary/20">
      <header className="w-full border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight text-primary">
            <FileUp className="w-6 h-6" />
            FileHost
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-3xl space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
          <div className="text-center space-y-4">
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-foreground">
              Share files instantly.
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-xl mx-auto">
              No account required. Drop your file, get a secure link, and you're done. Clean, fast, and reliable.
            </p>
          </div>

          <UploadZone />

          {stats && (
            <div className="flex items-center justify-center gap-8 pt-8 text-sm font-medium text-muted-foreground opacity-80">
              <div className="flex items-center gap-2">
                <FileUp className="w-4 h-4" />
                <span>{stats.totalFiles.toLocaleString()} files hosted</span>
              </div>
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4" />
                <span>{stats.totalSizeHuman} used</span>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
