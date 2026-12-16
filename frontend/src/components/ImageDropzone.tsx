import React, { useEffect, useState, useRef } from 'react';
import UploadCloud from './Elements/UploadCloud';
import Close from './Elements/Close';
import AlertCircle from './Elements/AlertCircle';
import { useTranslation } from 'react-i18next';

// 1. Contract / type definition
interface ImageDropzoneProps {
  currentImageUrl?: string; // <-- Much better and more generic
  onFileSelect: (file: File) => void;
  onFileClear?: () => void;
  isUploading?: boolean;
  uploadProgress?: number;
  variant?: 'avatar' | 'post'; // Optional: changes the visual design (round or rectangular)
}

type ImageDropzoneErrorKey =
  | 'imageDropzone.invalidFormat'
  | 'imageDropzone.tooLarge';

export const ImageDropzone: React.FC<ImageDropzoneProps> = ({
  currentImageUrl,
  onFileSelect,
  onFileClear,
  isUploading = false,
  uploadProgress = 0,
  variant = 'post',
}) => {
  const { t } = useTranslation();
  // 1. State to detect when the user is dragging a file over the area (to change the border/color)
  const [isDragging, setIsDragging] = useState<boolean>(false);
  // 2. State for the preview URL (starts with the current photo if one exists)
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentImageUrl || null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  // 3. State to store the visual error message if validation fails
  const [errorKey, setErrorKey] = useState<ImageDropzoneErrorKey | null>(null);
  // 4. Reference to connect clicks on the area to the hidden <input type="file" />[cite: 1]
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPreviewUrl(currentImageUrl || null);
  }, [currentImageUrl]);


  // 2. Process and validate the file
  const processAndValidateFile = (file: File) => {
    setErrorKey(null);

    // Validate MIME type (valid images only)
    const allowedTypes = ['image/jpeg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      setErrorKey('imageDropzone.invalidFormat');
      return;
    }

    // Validate size (maximum 2 MB)
    const maxSizeBytes = 2 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      setErrorKey('imageDropzone.tooLarge');
      return;
    }

    // Save the file and create a local preview
    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    // Send the file to the parent component
    onFileSelect(file);
  };
  // 3. Native drag-and-drop handlers
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processAndValidateFile(e.dataTransfer.files[0]);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processAndValidateFile(e.target.files[0]);
    }
  };

  // 4. Clear the current selection
  const handleClear = () => {
    setSelectedFile(null);
    setPreviewUrl(currentImageUrl || null);
    setErrorKey(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onFileClear?.();
    };    
    return (
        <div className="w-full max-w-md mx-auto space-y-4">
          {/* Hidden native input */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleInputChange}
            accept="image/jpeg,image/png"
            className="hidden"
          />
    
          {/* Interactive dropzone area */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-3 ${
              isDragging
                ? 'border-primary bg-secondary-50/50 bg-secondary/10 scale-[1.01]'
                : 'border-border border-border hover:border-secondary bg-surface'
            }`}
          >
            {previewUrl ? (
              /* Show preview */
              <div className="relative group">
                <img
                  src={previewUrl}
                  alt={t('imageDropzone.preview')}
                  className={
                    variant === 'avatar'
                      ? 'w-28 h-28 rounded-full object-cover shadow-md border-2 border-secondary mx-auto'
                      : 'w-full h-48 rounded-lg object-cover shadow-md border-2 border-secondary mx-auto'
                  }
                />
                {selectedFile && !isUploading && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation(); // Prevent reopening the file picker
                      handleClear();
                    }}
                    className="absolute -top-2 -right-2 p-1.5 bg-red-600 text-white rounded-full hover:bg-red-700 transition shadow"
                    title={t('imageDropzone.remove')}
                  >
                    <Close />
                  </button>
                )}
              </div>
            ) : (
              /* Show initial placeholder */
              <div
                className={`rounded-full p-4 text-secondary transition-colors duration-200 ${
                  isDragging ? 'bg-primary/40' : 'bg-primary/10'
                }`}
              >
                <UploadCloud className="w-8 h-8" />
              </div>
            )}
    
            <div className="space-y-1">
              <p className="text-sm font-medium text-text text-text-soft">
                {selectedFile
                  ? selectedFile.name
                  : t(variant === 'avatar' ? 'imageDropzone.dropAvatar' : 'imageDropzone.dropImage')}
              </p>
              <p className="text-xs text-text text-text-soft">
                {t('imageDropzone.allowedFormats')}
              </p>
            </div>
          </div>
    
          {/* Progress indicator / bar */}
          {isUploading && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold text-text text-text-soft">
                <span>{t('imageDropzone.uploading')}</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full h-2 bg-gray-200 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-150 ease-out"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
    
          {/* Visual error feedback */}
          {errorKey && (
            <div className="flex items-center gap-2 p-3 text-xs text-red-600 bg-red-50 bg-red-950/30 rounded-lg border border-red-200 border-red-900">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{t(errorKey)}</span>
            </div>
          )}
        </div>
      );
};


// ImageDropzone COMPONENT (props)
// │
// ├── 1. CONTRACT AND INPUTS (Props)
// │   ├── currentImageUrl  : Optional string (URL of the initial image)
// │   ├── onFileSelect     : Callback function to pass the file to the parent
// │   ├── isUploading      : Boolean (Indicates whether an upload is in progress)
// │   ├── uploadProgress   : Number from 0 to 100 (Upload progress percentage)
// │   └── variant          : Enum ('avatar' | 'post') -> Defines the visual shape
// │
// ├── 2. LOCAL STATE AND REFERENCES (State & Refs)
// │   ├── isDragging       : Boolean = False
// │   ├── previewUrl       : String = currentImageUrl OR null
// │   ├── selectedFile     : File = null
// │   ├── errorKey         : Translation key = null
// │   └── fileInputRef     : Reference to the hidden HTML <input type="file">
// │
// ├── 3. ALGORITHMS / INTERNAL FUNCTIONS
// │   │
// │   ├── FUNCTION processAndValidateFile(file):
// │   │   ├── Clear errorKey
// │   │   │
// │   │   ├── IF file.type IS NOT ('image/jpeg' OR 'image/png' OR 'image/webp'):
// │   │   │   ├── Set errorKey = "imageDropzone.invalidFormat"
// │   │   │   └── RETURN
// │   │   │
// │   │   ├── IF file.size > 2 MB (2 * 1024 * 1024 bytes):
// │   │   │   ├── Set errorKey = "imageDropzone.tooLarge"
// │   │   │   └── RETURN
// │   │   │
// │   │   ├── Save the file in selectedFile
// │   │   ├── Generate a temporary local URL in memory (URL.createObjectURL(file))
// │   │   ├── Save the temporary URL in previewUrl
// │   │   └── CALL onFileSelect(file)  <-- Pass the file to the parent component
// │   │
// │   ├── DRAG & DROP FUNCTIONS (Native):
// │   │   ├── FUNCTION handleDragOver(event):
// │   │   │   ├── Cancel the default behavior (e.preventDefault)
// │   │   │   └── Set isDragging = True
// │   │   │
// │   │   ├── FUNCTION handleDragLeave(event):
// │   │   │   ├── Cancel the default behavior (e.preventDefault)
// │   │   │   └── Set isDragging = False
// │   │   │
// │   │   └── FUNCTION handleDrop(event):
// │   │       ├── Cancel the default behavior (e.preventDefault)
// │   │       ├── Set isDragging = False
// │   │       └── IF dropped files exist (e.dataTransfer.files[0]):
// │   │           └── CALL processAndValidateFile(file)
// │   │
// │   ├── FUNCTION handleInputChange(event):
// │   │   └── IF a file is selected from the OS file picker:
// │   │       └── CALL processAndValidateFile(file)
// │   │
// │   └── FUNCTION handleClear():
// │       ├── Reset selectedFile = null
// │       ├── Restore previewUrl = currentImageUrl
// │       ├── Clear errorKey
// │       └── Reset the actual value of fileInputRef
// │
// └── 4. VISUAL STRUCTURE AND RENDERING (UI / JSX)
//     │
//     ├── HIDDEN CONTAINER:
//     │   └── <input type="file" ref={fileInputRef} onChange={handleInputChange} style="hidden" />
//     │
//     ├── INTERACTIVE CONTAINER (Dropzone Main Area):
//     │   ├── Bound events: onDragOver, onDragLeave, onDrop, onClick=(trigger fileInputRef)
//     │   ├── Dynamic styles:
//     │   │   └── IF isDragging == True -> Highlighted border + active background
//     │   │   └── IF isDragging == False -> Standard dashed border
//     │   │
//     │   ├── IMAGE / PLACEHOLDER SECTION:
//     │   │   ├── IF previewUrl exists:
//     │   │   │   ├── Render <img src={previewUrl} />
//     │   │   │   ├── Set shape: IF variant == 'avatar' ? Circle : Rectangle
//     │   │   │   └── IF selectedFile exists AND NOT isUploading:
//     │   │   │       └── Render floating (X) button -> On click: CALL handleClear()
//     │   │   │
//     │   │   └── IF previewUrl does NOT exist:
//     │   │       └── Render cloud icon + text ("Drag your image here")
//     │   │
//     │   └── INFORMATION TEXT:
//     │       └── Shows the selected file name OR the allowed extensions
//     │
//     ├── PROGRESS INDICATOR:
//     │   └── IF isUploading == True:
//     │       ├── Show text label ("Uploading... XX%")
//     │       └── Show progress bar with width = uploadProgress%
//     │
//     └── ERROR NOTIFICATION:
//         └── IF errorKey is not null:
//             └── Render the translated error for the active language