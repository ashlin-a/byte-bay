import { useState, useEffect, useRef } from 'react';
import Uppy, { type UppyFile, type Meta, type Body } from '@uppy/core';
import AwsS3 from '@uppy/aws-s3';
import { useDropzone } from 'react-dropzone';
import type { QueryClient } from '@tanstack/react-query';
import { filesApi } from '../lib/api';
import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE,
  formatBytes,
} from '../lib/constants';
import type { UploadItem } from '../components/UploadProgress';

export function useUploadManager(
  folderId: string | undefined,
  queryClient: QueryClient,
  onRejected: (messages: string[]) => void,
) {
  const folderIdRef = useRef(folderId);
  const queryClientRef = useRef(queryClient);
  const onRejectedRef = useRef(onRejected);

  useEffect(() => {
    folderIdRef.current = folderId;
    queryClientRef.current = queryClient;
    onRejectedRef.current = onRejected;
  });

  const uppyRef = useRef<Uppy | null>(null);
  if (uppyRef.current === null) {
    const instance = new Uppy({
      restrictions: {
        maxFileSize: MAX_FILE_SIZE,
        allowedFileTypes: [...ALLOWED_MIME_TYPES],
      },
      autoProceed: true,
    });

    instance.use(AwsS3, {
      shouldUseMultipart: false,
      limit: 5,
      async getUploadParameters(file) {
        const { file: dbFile, uploadUrl } = await filesApi.initiateUpload({
          name: file.name,
          mimeType: file.type || undefined,
          sizeBytes: file.size ?? 0,
          folderId: folderIdRef.current,
        });
        instance.setFileMeta(file.id, { fileId: dbFile.id });
        return {
          method: 'PUT' as const,
          url: uploadUrl,
          headers: file.type
            ? ({ 'Content-Type': file.type } as Record<string, string>)
            : {},
        };
      },
    });

    uppyRef.current = instance;
  }
  const uppy = uppyRef.current;

  const [uploads, setUploads] = useState<UploadItem[]>([]);

  useEffect(() => {
    const sync = () => {
      setUploads(
        uppy.getFiles().map((f) => ({
          id: f.id,
          name: f.name,
          progress: f.progress.percentage ?? 0,
          done: f.progress.uploadComplete ?? false,
          error: f.error ?? undefined,
          sizeLabel: formatBytes(f.size ?? 0),
        })),
      );
    };

    const onSuccess = async (file: UppyFile<Meta, Body> | undefined) => {
      if (!file) return;
      const fileId = file.meta['fileId'] as string | undefined;
      if (fileId) {
        try {
          await filesApi.finalizeUpload(fileId);
        } catch {
          onRejectedRef.current([
            `${file.name ?? 'File'}: failed to save — please try uploading again`,
          ]);
          sync();
          return;
        }
      }
      queryClientRef.current.invalidateQueries({
        queryKey: ['files', folderIdRef.current],
      });
      sync();
      setTimeout(() => {
        uppy.removeFile(file.id);
        sync();
      }, 3000);
    };

    const onRestrictionFailed = (
      file: UppyFile<Meta, Body> | undefined,
      error: Error,
    ) => {
      onRejectedRef.current([`${file?.name ?? 'File'}: ${error.message}`]);
    };

    uppy.on('file-added', sync);
    uppy.on('upload-progress', sync);
    uppy.on('upload-success', onSuccess);
    uppy.on('upload-error', sync);
    uppy.on('restriction-failed', onRestrictionFailed);

    return () => {
      uppy.off('file-added', sync);
      uppy.off('upload-progress', sync);
      uppy.off('upload-success', onSuccess);
      uppy.off('upload-error', sync);
      uppy.off('restriction-failed', onRestrictionFailed);
    };
  }, [uppy]);

  useEffect(() => {
    return () => {
      uppyRef.current?.destroy();
      uppyRef.current = null;
    };
  }, []);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop(acceptedFiles) {
      acceptedFiles.forEach((f) => {
        try {
          uppy.addFile({ name: f.name, type: f.type, data: f });
        } catch {
          // Uppy restriction errors surface via restriction-failed event
        }
      });
    },
    noClick: true,
    multiple: true,
  });

  return { uploads, getRootProps, getInputProps, isDragActive, open };
}
