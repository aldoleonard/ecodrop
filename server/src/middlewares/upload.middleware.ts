import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../utils/appError';

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads/proofs');
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const ALLOWED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_TO_EXT[file.mimetype] || '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const rawUpload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_MIME_TO_EXT[file.mimetype] || !ALLOWED_EXTS.has(ext)) {
      cb(new AppError(400, 'INVALID_FILE_TYPE', 'Hanya file gambar JPG, PNG, atau WebP yang diperbolehkan'));
      return;
    }
    cb(null, true);
  },
});

function hasValidImageMagicBytes(filePath: string): boolean {
  const fd = fs.openSync(filePath, 'r');
  try {
    const header = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, header, 0, 12, 0);
    if (bytesRead < 4) return false;

    // JPEG: FF D8 FF
    if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) return true;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47
    ) {
      return true;
    }
    // WebP: RIFF....WEBP
    if (
      bytesRead >= 12 &&
      header.subarray(0, 4).toString('ascii') === 'RIFF' &&
      header.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return true;
    }
    return false;
  } finally {
    fs.closeSync(fd);
  }
}

export function removeUploadedFileSafe(filePath?: string): void {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore cleanup errors on already-removed temporary files.
  }
}

export function uploadProofImage(req: Request, res: Response, next: NextFunction): void {
  rawUpload.single('proofImage')(req, res, (err) => {
    if (err) {
      next(err);
      return;
    }

    if (req.file && !hasValidImageMagicBytes(req.file.path)) {
      removeUploadedFileSafe(req.file.path);
      next(
        new AppError(
          400,
          'INVALID_IMAGE_SIGNATURE',
          'Konten file bukan gambar JPG, PNG, atau WebP yang valid'
        )
      );
      return;
    }

    next();
  });
}
