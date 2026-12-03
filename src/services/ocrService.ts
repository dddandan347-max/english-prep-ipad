import { Capacitor, registerPlugin } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

interface VisionOcrPluginInterface {
  recognizeBase64(options: { base64: string }): Promise<{ text: string; lineCount: number }>;
}

const VisionOcr = registerPlugin<VisionOcrPluginInterface>('VisionOcr');

export async function captureAndRecognizeHandwriting(
  source: 'camera' | 'photos' = 'camera'
): Promise<{ text: string; previewDataUrl: string }> {
  if (Capacitor.isNativePlatform()) {
    const photo = await Camera.getPhoto({
      quality: 88,
      allowEditing: true,
      resultType: CameraResultType.DataUrl,
      source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
    });

    if (!photo.dataUrl) {
      throw new Error('未获取到照片数据');
    }

    const ocrResult = await VisionOcr.recognizeBase64({
      base64: photo.dataUrl,
    });

    return {
      text: ocrResult.text || '',
      previewDataUrl: photo.dataUrl,
    };
  }

  // Browser / desktop testing fallback: open file input so user can preview image flow
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        reject(new Error('已取消选择图片'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        resolve({
          text: '',
          previewDataUrl: dataUrl,
        });
      };
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.readAsDataURL(file);
    };
    input.click();
  });
}
