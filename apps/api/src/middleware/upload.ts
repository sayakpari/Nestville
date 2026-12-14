import multer from 'multer';
import { ALLOWED_IMAGE_TYPES, MAX_PANORAMA_BYTES } from '@nestville/shared';
import { HttpError } from '../lib/httpError.js';

/** One image per request, kept in memory, images only; the exact size limit is checked per kind. */
export const singleImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PANORAMA_BYTES, files: 1, fields: 5 },
  fileFilter: (_req, file, cb) => {
    if ((ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.mimetype)) cb(null, true);
    else cb(new HttpError(422, 'Use a JPEG, PNG or WebP image', 'INVALID_IMAGE'));
  },
}).single('file');
