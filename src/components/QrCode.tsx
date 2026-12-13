import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrCode({ value, size = 180, label }: { value: string; size?: number; label?: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then((url) => alive && setSrc(url))
      .catch(() => alive && setSrc(''));
    return () => {
      alive = false;
    };
  }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt={label ?? 'QR code'} className="qr" /> : <div className="qr" style={{ width: size, height: size }} />;
}
