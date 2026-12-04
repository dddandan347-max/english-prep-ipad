/**
 * Web version: pick or take a photo of handwritten answers and optionally apply
 * Canvas grayscale + high-contrast enhancement so iPadOS Live Text detects pencil writing accurately.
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

export async function enhanceHandwritingImage(
  dataUrl: string,
  mode: 'contrast' | 'binarize' = 'contrast'
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1800;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      let lumSum = 0;
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        lumSum += lum;
      }
      const meanLum = lumSum / (data.length / 4);
      const threshold = Math.max(85, Math.min(175, meanLum * 0.88));

      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        let v: number;
        if (mode === 'binarize') {
          v = lum < threshold ? 12 : 252;
        } else {
          // Gentle high-contrast S-curve for pencil ink on off-white paper
          const norm = (lum - meanLum * 0.92) * 1.65 + 145;
          v = Math.max(0, Math.min(255, Math.round(norm)));
        }
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
      }
      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = () => reject(new Error('图片增强处理失败'));
    img.src = dataUrl;
  });
}
