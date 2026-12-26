import { useState, useRef } from 'react';
import jsQR from 'jsqr';
import { Printer, ShieldCheck, Camera, Upload, KeyRound } from 'lucide-react';
import { Button, Alert } from '../common/UI.jsx';

export function PrintableTripCard({ challenge }) {
  if (!challenge) return null;

  return (
    <div className="print-card rounded-2xl border-2 border-brand-700 bg-white p-6 space-y-4">
      <div className="flex items-start justify-between gap-4 border-b border-brand-100 pb-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Dadi-Dada Drop · Safe Handover Card</p>
          <h3 className="text-xl font-extrabold text-brand-950">{challenge.tripCode}</h3>
        </div>
        <Button size="sm" variant="outline" className="no-print" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print Card
        </Button>
      </div>

      <div className="grid sm:grid-cols-2 gap-6 items-center">
        <div className="flex flex-col items-center">
          <img
            src={challenge.qrDataUrl}
            alt={`Single-use handover QR code for trip ${challenge.tripCode}`}
            className="w-48 h-48 rounded-xl border border-brand-200 p-2 bg-white"
          />
          <p className="text-xs text-stone-600 mt-2 text-center">
            Expires at {new Date(challenge.expiresAt).toLocaleTimeString()} · Single-use only
          </p>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl bg-brand-50 border border-brand-200 p-3">
            <p className="text-xs font-semibold text-brand-800 uppercase">6-Digit One-Time Code (Share Verbally)</p>
            <p className="text-3xl font-black tracking-[0.2em] text-brand-950 mt-1">{challenge.otp}</p>
          </div>
          <div className="rounded-xl bg-warm-50 border border-stone-200 p-3">
            <p className="text-xs font-semibold text-stone-600 uppercase">Printed Trip Card Code (No Smartphone Needed)</p>
            <p className="text-lg font-extrabold text-warm-900 mt-0.5">{challenge.manualCardCode}</p>
          </div>
          <div className="text-xs text-stone-700 space-y-1">
            <p><strong>Passenger:</strong> {challenge.printableCard?.passengerName}</p>
            <p><strong>Authorized Recipient:</strong> {challenge.printableCard?.authorizedRecipient}</p>
          </div>
        </div>
      </div>

      <Alert variant="warning" title="Important Safety Rule">
        A QR code alone is not proof of identity. The Captain must confirm the authorized recipient&apos;s name, the 6-digit code, and passenger consent before completing handover.
      </Alert>
    </div>
  );
}

export function QRCodeImageScanner({ onDecoded }) {
  const [error, setError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const handleImageUpload = async (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        URL.revokeObjectURL(url);
        if (code?.data) {
          onDecoded(code.data);
        } else {
          setError('No QR code detected in the uploaded image. You can also enter the printed card code manually.');
        }
      };
      img.src = url;
    } catch {
      setError('Could not read the QR image file.');
    }
  };

  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera not available in this browser. Upload a QR image or use the printed card code.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          scanFrame();
        }
      }, 150);
    } catch {
      setError('Camera permission denied. Please use image upload or manual card code entry.');
    }
  };

  const scanFrame = () => {
    const video = videoRef.current;
    if (!video || !streamRef.current) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);
      if (code?.data) {
        onDecoded(code.data);
        stopCamera();
        return;
      }
    }
    requestAnimationFrame(scanFrame);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {!cameraActive ? (
          <Button type="button" size="sm" variant="outline" onClick={startCamera}>
            <Camera className="h-4 w-4" aria-hidden="true" />
            Scan with Camera
          </Button>
        ) : (
          <Button type="button" size="sm" variant="danger" onClick={stopCamera}>
            Stop Camera
          </Button>
        )}

        <label className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl border-2 border-brand-700 text-brand-800 bg-white hover:bg-brand-50 text-sm font-semibold cursor-pointer">
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload QR Image
          <input type="file" accept="image/*" className="visually-hidden" onChange={handleImageUpload} />
        </label>
      </div>

      {cameraActive && (
        <div className="rounded-xl overflow-hidden border-2 border-brand-700 bg-black max-w-xs">
          <video ref={videoRef} className="w-full" muted playsInline />
        </div>
      )}

      {error && <Alert variant="warning">{error}</Alert>}
    </div>
  );
}

export function HandoverSafetyNote() {
  return (
    <div className="flex items-start gap-2.5 text-xs text-stone-700 bg-brand-50 border border-brand-200 rounded-xl p-3">
      <KeyRound className="h-4 w-4 text-brand-700 shrink-0 mt-0.5" aria-hidden="true" />
      <p>
        <ShieldCheck className="h-3.5 w-3.5 inline mr-1 text-emerald-700" aria-hidden="true" />
        Multi-factor handover: requires QR token (or Printed Trip Card Code) <strong>plus</strong> 6-digit OTP, authorized recipient name match, and explicit passenger consent.
      </p>
    </div>
  );
}
