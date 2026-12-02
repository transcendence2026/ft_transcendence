import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { diskStorage, memoryStorage } from 'multer';
import { extname, join } from 'path';
import { mkdirSync } from 'fs';

export const editFileName = (
    req: any,
    file: Express.Multer.File,
    callback: (error: Error | null, filename: string) => void
) => {
  // 1. Get the extension (".png", ".jpg") from the original file.
  const fileExtName = extname(file.originalname);

  // 2. Generate a random 16-character hexadecimal hash.
  const randomName = Array(16)
    .fill(null)
    .map(() => Math.floor(Math.random() * 16).toString(16))
    .join('');

  // 3. Return null for the error and the new filename (e.g., "a9f1b2c3d4e5f678.png").
  callback(null, `${randomName}${fileExtName}`);
};


export const createMulterOptions = (subfolder: string): MulterOptions => ({
  // 1. Disk storage and dynamic folder assignment.
  storage: diskStorage({
    destination: (_req, _file, callback) => {
      const destination = join(process.cwd(), 'uploads', subfolder);
      mkdirSync(destination, { recursive: true });
      callback(null, destination);
    },
    filename: editFileName,
  }),

  // 2. Preliminary extension filter; the content is validated with file-type before responding.
  fileFilter: (req: any, file: Express.Multer.File, callback: any) => {
    if (!file.originalname.match(/\.(jpg|jpeg|png)$/i)) {
      return callback(
        new BadRequestException('Only JPG, JPEG, and PNG files are allowed'),
        false,
      );
    }
    callback(null, true);
  },

  // 3. Size limit (e.g., 2 MB).
  limits: {
    fileSize: 1024 * 1024 * 2 - 1,
  },
});

// export const createAvatarMulterOptions = (): MulterOptions => ({
//   storage: memoryStorage(),
//   limits: {
//     fileSize: 1024 * 1024 * 2 - 1,
//   },
// });