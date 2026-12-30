import { Injectable } from '@angular/core';
import { Camera, CameraResultType, CameraSource, Photo } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';

export interface CapturedPhoto {
  dataUrl: string;
  file: File;
}

@Injectable({ providedIn: 'root' })
export class CameraService {
  async takePhoto(): Promise<CapturedPhoto> {
    const photo = await Camera.getPhoto({
      quality: 80,
      allowEditing: false,
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Camera,
      width: 1920,
      height: 1080,
    });

    const file = await this.dataUrlToFile(photo.dataUrl!, `photo_${Date.now()}.${photo.format}`);

    return {
      dataUrl: photo.dataUrl!,
      file,
    };
  }

  async pickFromGallery(): Promise<CapturedPhoto> {
    const photo = await Camera.getPhoto({
      quality: 80,
      allowEditing: false,
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Photos,
      width: 1920,
      height: 1080,
    });

    const file = await this.dataUrlToFile(photo.dataUrl!, `photo_${Date.now()}.${photo.format}`);

    return {
      dataUrl: photo.dataUrl!,
      file,
    };
  }

  private async dataUrlToFile(dataUrl: string, filename: string): Promise<File> {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return new File([blob], filename, { type: blob.type });
  }
}
