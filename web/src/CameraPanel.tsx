import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { getFingersUp, type Landmark } from './gesture';

// Keep the WASM runtime version in step with the installed @mediapipe/tasks-vision package.
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

// Requested capture size; the canvas is resized to whatever the camera actually delivers.
const WIDTH = 640;
const HEIGHT = 480;
const DOT_COLOR = '#A3006F';
const LINE_COLOR = '#FCC7EB';

interface CameraPanelProps {
  /** Called once per processed frame with the fingers-up list for each detected hand. */
  onHands: (fingersUp: string[][]) => void;
}

function drawHand(ctx: CanvasRenderingContext2D, hand: Landmark[], width: number, height: number) {
  ctx.strokeStyle = LINE_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const { start, end } of HandLandmarker.HAND_CONNECTIONS) {
    ctx.moveTo(hand[start].x * width, hand[start].y * height);
    ctx.lineTo(hand[end].x * width, hand[end].y * height);
  }
  ctx.stroke();

  ctx.fillStyle = DOT_COLOR;
  for (const point of hand) {
    ctx.beginPath();
    ctx.arc(point.x * width, point.y * height, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export default function CameraPanel({ onHands }: CameraPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onHandsRef = useRef(onHands);
  const [message, setMessage] = useState<string | null>('Starting camera...');
  const [aspectRatio, setAspectRatio] = useState(WIDTH / HEIGHT);

  useEffect(() => {
    onHandsRef.current = onHands;
  }, [onHands]);

  useEffect(() => {
    let cancelled = false;
    let frameId = 0;
    let stream: MediaStream | null = null;
    let landmarker: HandLandmarker | null = null;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: WIDTH, height: HEIGHT },
          audio: false,
        });
      } catch {
        if (!cancelled) setMessage('Camera unavailable. Check that it is connected.');
        return;
      }
      if (cancelled) return;
      video.srcObject = stream;
      await video.play();
      if (cancelled) return;

      // Match the canvas to the real feed so the frame has no letterbox bars and landmarks line up.
      const canvas = canvasRef.current!;
      const frameWidth = video.videoWidth || WIDTH;
      const frameHeight = video.videoHeight || HEIGHT;
      canvas.width = frameWidth;
      canvas.height = frameHeight;
      setAspectRatio(frameWidth / frameHeight);

      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_URL);
        landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.7,
          minHandPresenceConfidence: 0.6,
          minTrackingConfidence: 0.6,
        });
      } catch (error) {
        console.error(error);
        if (!cancelled) setMessage('Hand tracking failed to load.');
        return;
      }
      if (cancelled) {
        landmarker.close();
        return;
      }
      setMessage(null);

      const ctx = canvas.getContext('2d')!;
      let lastVideoTime = -1;

      const loop = () => {
        frameId = requestAnimationFrame(loop);
        if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
        lastVideoTime = video.currentTime;

        // Mirror the frame, as cv2.flip(frame, 1) does in the desktop app.
        ctx.save();
        ctx.translate(frameWidth, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, frameWidth, frameHeight);
        ctx.restore();

        const result = landmarker!.detectForVideo(video, performance.now());
        // The Python app detects on the flipped frame, so mirror x before measuring fingers.
        const hands = result.landmarks.map((hand) => hand.map((p) => ({ x: 1 - p.x, y: p.y })));
        for (const hand of hands) drawHand(ctx, hand, frameWidth, frameHeight);
        onHandsRef.current(hands.map(getFingersUp));
      };
      loop();
    };

    void start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      stream?.getTracks().forEach((track) => track.stop());
      landmarker?.close();
    };
  }, []);

  return (
    <section className="camera-panel">
      <div className="section-label">CAMERA</div>
      <div className="camera-view">
        <div className="camera-frame" style={{ '--camera-aspect': aspectRatio } as CSSProperties}>
          <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className={message ? 'hidden' : ''} />
          {message && <div className="camera-message">{message}</div>}
        </div>
      </div>
    </section>
  );
}
