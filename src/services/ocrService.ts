/**
 * Web version: pick or take a photo of handwritten answers.
 * Browsers have no built-in offline OCR, so the photo is shown as a preview and
 * the user copies the text using iPadOS Live Text (long-press the image -> Select All -> Copy).
 */
export async function captureAndRecognizeHandwriting(
  source: 'camera' | 'photos' = 'camera'
): Promise<{ text: string; previewDataUrl: string }> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (source === 'camera') {
      input.setAttribute('capture', 'environment');
    }
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        reject(new Error('已取消选择图片'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve({ text: '', previewDataUrl: String(reader.result || '') });
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.readAsDataURL(file);
    };
    input.click();
  });
}
