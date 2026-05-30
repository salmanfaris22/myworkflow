import { useCallback, useState, type DragEvent } from "react";
import { Icon } from "@/shared/ui";

type Props = {
  onFile: (file: File) => void;
  uploading?: boolean;
  error?: string;
};

export function AttachmentDropzone({ onFile, uploading, error }: Props) {
  const [drag, setDrag] = useState(false);

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setDrag(false);
      const file = e.dataTransfer.files?.[0];
      if (file) onFile(file);
    },
    [onFile]
  );

  return (
    <div
      className={`mt-2 rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors ${drag ? "border-[var(--accent)] surface2" : "bd muted"}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={onDrop}
    >
      <Icon name="FiUploadCloud" size={24} className="mx-auto mb-2 opacity-60" />
      <div className="text-[13px] txt font-medium">
        {uploading ? "Uploading…" : "Drag a file here or browse"}
      </div>
      <div className="text-[11px] muted mt-1">Images show inline preview</div>
      <label className="btn inline-flex mt-3 cursor-pointer text-[12px]">
        <Icon name="FiPaperclip" size={14} />
        Choose file
        <input
          type="file"
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
            e.target.value = "";
          }}
        />
      </label>
      {error && <div className="text-[#e5484d] text-xs mt-2">{error}</div>}
    </div>
  );
}
