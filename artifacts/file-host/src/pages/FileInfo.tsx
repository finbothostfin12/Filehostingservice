import { useParams } from "wouter";
import { 
  useGetFileInfo, 
  getGetFileInfoQueryKey 
} from "@workspace/api-client-react";
import { formatBytes } from "@/lib/format-bytes";
import { format } from "date-fns";
import { FileIcon, Download, AlertTriangle, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";

export default function FileInfoPage() {
  const params = useParams();
  const id = params.id as string;

  const { data: file, isLoading, isError } = useGetFileInfo(id, {
    query: {
      enabled: !!id,
      queryKey: getGetFileInfoQueryKey(id)
    }
  });

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      <header className="w-full border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-tight text-primary transition-opacity hover:opacity-80">
            <FileUp className="w-6 h-6" />
            FileHost
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-md animate-in fade-in zoom-in-95 duration-500">
          
          {isLoading && (
            <div className="rounded-2xl border bg-card p-8 flex flex-col items-center text-center gap-6 shadow-sm">
              <Skeleton className="w-20 h-20 rounded-2xl" />
              <div className="space-y-3 w-full flex flex-col items-center">
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
              <Skeleton className="h-12 w-full rounded-lg mt-4" />
            </div>
          )}

          {isError && (
            <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-8 flex flex-col items-center text-center gap-4">
              <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
                <AlertTriangle className="w-8 h-8 text-destructive" />
              </div>
              <h2 className="text-xl font-bold text-foreground">File not found</h2>
              <p className="text-muted-foreground text-sm">
                This file may have expired, been deleted, or never existed in the first place.
              </p>
              <Link href="/" className="mt-4">
                <Button variant="outline">Go Home</Button>
              </Link>
            </div>
          )}

          {file && (
            <div className="rounded-2xl border bg-card shadow-sm overflow-hidden relative">
              <div className="p-8 flex flex-col items-center text-center gap-6">
                <div className="w-24 h-24 rounded-3xl bg-primary/10 flex items-center justify-center shadow-inner">
                  <FileIcon className="w-12 h-12 text-primary" strokeWidth={1.5} />
                </div>
                
                <div className="space-y-1.5 w-full">
                  <h2 className="text-2xl font-bold tracking-tight text-foreground break-all line-clamp-2" title={file.originalName}>
                    {file.originalName}
                  </h2>
                  <p className="text-sm font-medium text-muted-foreground">
                    {formatBytes(file.size)} • {file.mimeType || 'Unknown type'}
                  </p>
                </div>

                <div className="w-full space-y-3 text-sm text-left bg-muted/50 p-4 rounded-xl">
                  <div className="flex justify-between items-center border-b border-border/50 pb-2">
                    <span className="text-muted-foreground">Uploaded</span>
                    <span className="font-medium text-foreground">{format(new Date(file.createdAt), "MMM d, yyyy")}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Expires</span>
                    <span className="font-medium text-foreground">{format(new Date(file.expiresAt), "MMM d, yyyy")}</span>
                  </div>
                </div>

                <Button 
                  asChild 
                  size="lg" 
                  className="w-full h-14 text-base font-semibold shadow-md hover:shadow-lg transition-all"
                  data-testid="button-download"
                >
                  <a href={file.downloadUrl} download>
                    <Download className="w-5 h-5 mr-2" />
                    Download File
                  </a>
                </Button>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
