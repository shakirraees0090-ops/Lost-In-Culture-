import { Product } from '../types';

export function formatINR(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

export function buildSupportWhatsAppUrl(whatsappNumber: string): string {
  const digits = (whatsappNumber || '919324623604').replace(/\D/g, '') || '919324623604';
  const msg = 'Hello LOST IN CULTURE! I need assistance with your products.';
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

export function buildProductWhatsAppMessage(params: {
  product: Product;
  size: string;
  colorName: string;
  quantity: number;
  productUrl: string;
}): string {
  return `Hello LOST IN CULTURE!

I am interested in ordering this product.

Product: ${params.product.name}
SKU: ${params.product.sku}
Price: ₹${params.product.sellingPrice.toLocaleString('en-IN')}
Size: ${params.size}
Colour: ${params.colorName}
Quantity: ${params.quantity}
Product Link: ${params.productUrl}

Please confirm availability and delivery details.`;
}

export function buildProductWhatsAppUrl(params: {
  whatsappNumber: string;
  product: Product;
  size: string;
  colorName: string;
  quantity: number;
  productUrl: string;
}): string {
  const digits = (params.whatsappNumber || '919324623604').replace(/\D/g, '') || '919324623604';
  const text = buildProductWhatsAppMessage(params);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export async function fileToResizedDataUrl(file: File, maxDim = 1400): Promise<{
  filename: string;
  mimeType: string;
  dataBase64: string;
}> {
  const allowed = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP image.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outMime, 0.88);
        resolve({
          filename: file.name,
          mimeType: outMime,
          dataBase64: dataUrl,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
