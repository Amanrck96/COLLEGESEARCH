/**
 * Read a selected local image file as a base64 data URL and upload via Admin upload handler.
 */
export function uploadImageFile(uploadImageFn, file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file selected.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.onload = async () => {
      try {
        const res = await uploadImageFn({ dataUrl: reader.result, filename: file.name });
        resolve(res.url);
      } catch (err) {
        reject(err);
      }
    };
    reader.readAsDataURL(file);
  });
}
