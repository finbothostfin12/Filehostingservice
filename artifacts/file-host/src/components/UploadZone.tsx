import { useState, useRef } from "react";
import { UploadCloud, CheckCircle2, Copy, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { FileInfo } from "@workspace/api-client-react";

export function UploadZone() {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadedFile, setUploadedFile] = useState<FileInfo | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      startUpload(files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      startUpload(files[0]);
    }
  };

  const startUpload = (file: File) => {
    // MAX 10GB = 10 * 1024 * 1024 * 1024
    if (file.size > 10 * 1024 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum file size is 10GB.",
        variant: "destructive"
      });
      return;
    }

    setIsUploading(true);
    setProgress(0);
    setUploadedFile(null);

    const formData = new FormData();
    formData.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/files/upload");

    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) {
        setProgress(Math.round((e.loaded / e.total) * 100));
      }
    });

    xhr.onload = () => {
      if (xhr.status === 201) {
        try {
          const data = JSON.parse(xhr.responseText);
          setUploadedFile(data);
          toast({
            title: "Upload complete",
            description: "Your file is ready to share.",
          });
        } catch (err) {
          toast({
            title: "Upload failed",
            description: "Invalid response from server.",
            variant: "destructive"
          });
        }
      } else {
        toast({
          title: "Upload failed",
          description: "Something went wrong during upload.",
          variant: "destructive"
        });
      }
      setIsUploading(false);
    };

    xhr.onerror = () => {
      toast({
        title: "Upload failed",
        description: "Network error occurred.",
        variant: "destructive"
      });
      setIsUploading(false);
    };

    xhr.send(formData);
  };

  const copyToClipboard = () => {
    if (uploadedFile?.id) {
      const shareUrl = `${window.location.origin}/files/${uploadedFile.id}`;
      navigator.clipboard.writeText(shareUrl);
      toast({
        title: "Copied!",
        description: "Link copied to clipboard.",
      });
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-6">
      {!uploadedFile ? (
        <div
          data-testid="upload-zone"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative overflow-hidden rounded-xl border-2 border-dashed transition-all duration-200 p-12 flex flex-col items-center justify-center text-center cursor-pointer min-h-[300px] bg-card ${
            isDragging
              ? "border-primary bg-primary/5 scale-[1.02]"
              : "border-border hover:border-primary/50 hover:bg-muted/50"
          }`}
          onClick={() => !isUploading && fileInputRef.current?.click()}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            className="hidden"
            data-testid="input-file"
          />

          {isUploading ? (
            <div className="w-full max-w-sm flex flex-col items-center gap-4 animate-in fade-in zoom-in">
              <UploadCloud className="w-12 h-12 text-primary animate-pulse" />
              <div className="w-full space-y-2">
                <div className="flex justify-between text-sm font-medium">
                  <span>Uploading...</span>
                  <span>{progress}%</span>
                </div>
                <Progress value={progress} className="h-2 w-full" />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                <UploadCloud className="w-8 h-8 text-primary" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-semibold tracking-tight text-foreground">
                  Drop your file here
                </h3>
                <p className="text-sm text-muted-foreground">
                  or click to browse from your computer
                </p>
              </div>
              <div className="text-xs text-muted-foreground mt-4 font-medium flex items-center gap-1.5 px-3 py-1 bg-secondary rounded-full">
                <AlertCircle className="w-3.5 h-3.5" />
                Max file size: 10GB
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border bg-card p-8 flex flex-col items-center text-center gap-6 animate-in slide-in-from-bottom-4 fade-in duration-500">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-green-600" />
          </div>
          <div className="space-y-2">
            <h3 className="text-2xl font-bold tracking-tight text-foreground">
              Upload Complete
            </h3>
            <p className="text-muted-foreground">
              Your file <span className="font-medium text-foreground">{uploadedFile.originalName}</span> is ready to share.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full max-w-md p-2 bg-secondary rounded-lg border">
            <div className="flex-1 truncate text-sm font-medium text-foreground px-3 py-2 text-left">
              {`${window.location.origin}/files/${uploadedFile.id}`}
            </div>
            <Button
              onClick={copyToClipboard}
              data-testid="button-copy-link"
              className="shrink-0"
            >
              <Copy className="w-4 h-4 mr-2" />
              Copy Link
            </Button>
          </div>
          
          <Button 
            variant="outline" 
            onClick={() => setUploadedFile(null)}
            className="mt-2"
          >
            Upload another file
          </Button>
        </div>
      )}
    </div>
  );
}
