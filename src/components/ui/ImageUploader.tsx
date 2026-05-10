'use client';
import { useState } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';

interface Props {
  studioId: string;
  classId: string;
  initialUrl?: string;
  onUploaded: (url: string) => void;
}

export function ImageUploader({ studioId, classId, initialUrl, onUploaded }: Props) {
  const [preview, setPreview] = useState(initialUrl || '');
  const [uploading, setUploading] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('图片不能超过 5MB');
      return;
    }
    setUploading(true);
    try {
      const path = `courseCovers/${studioId}/${classId}-${Date.now()}.${file.name.split('.').pop()}`;
      const r = ref(storage, path);
      await uploadBytes(r, file);
      const url = await getDownloadURL(r);
      setPreview(url);
      onUploaded(url);
    } catch (e: any) {
      alert('上传失败：' + e.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <label className="block">
        <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        <div className="relative h-40 rounded-card overflow-hidden cursor-pointer bg-ink/5 border-2 border-dashed border-ink/15 hover:border-green-brand">
          {preview ? (
            <img src={preview} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-ink-soft text-sm">
              {uploading ? '上传中...' : '点击上传课程封面图（≤5MB）'}
            </div>
          )}
        </div>
      </label>
    </div>
  );
}
