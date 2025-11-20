import React, { useEffect, useRef } from 'react';
import { AudioVisualizerProps } from '../types';

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({ stream, isActive }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  useEffect(() => {
    if (!isActive || !stream || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Setup Audio Context for Visualization ONLY (independent of the main processing context)
    // This ensures we don't mess with the raw PCM stream sending to API
    if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const audioCtx = audioContextRef.current;
    
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    analyserRef.current = audioCtx.createAnalyser();
    analyserRef.current.fftSize = 256;
    
    try {
        sourceRef.current = audioCtx.createMediaStreamSource(stream);
        sourceRef.current.connect(analyserRef.current);
    } catch (e) {
        console.error("Visualizer source error", e);
    }

    const bufferLength = analyserRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      if (!ctx || !analyserRef.current) return;
      
      requestRef.current = requestAnimationFrame(draw);
      analyserRef.current.getByteFrequencyData(dataArray);

      ctx.fillStyle = 'rgb(17, 24, 39)'; // match bg-gray-900
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const barWidth = (canvas.width / bufferLength) * 2.5;
      let barHeight;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        barHeight = dataArray[i] / 1.5; // Scale down slightly
        
        // Gradient color from Emerald to Teal
        const r = 16 + (barHeight + (25 * (i/bufferLength)));
        const g = 185 + (barHeight + (25 * (i/bufferLength)));
        const b = 129 + (barHeight + (25 * (i/bufferLength)));

        ctx.fillStyle = `rgb(52, 211, 153)`; // Emerald-400 static for simplicity or use rgb vars above
        
        // Create gradient
        const gradient = ctx.createLinearGradient(0, canvas.height, 0, canvas.height - barHeight);
        gradient.addColorStop(0, '#059669'); // Emerald 600
        gradient.addColorStop(1, '#34d399'); // Emerald 400

        ctx.fillStyle = gradient;
        
        // Draw rounded bars
        ctx.beginPath();
        ctx.roundRect(x, canvas.height - barHeight, barWidth, barHeight, 5);
        ctx.fill();

        x += barWidth + 1;
      }
    };

    draw();

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      if (sourceRef.current) sourceRef.current.disconnect();
      // Do not close the context here if we want to reuse, but for this simple component, we can let it persist or cleanup.
      // In a real app, we might want to cleanup audioCtx.close() if the component unmounts permanently.
    };
  }, [stream, isActive]);

  // Clear canvas when inactive
  useEffect(() => {
      if (!isActive && canvasRef.current) {
          const ctx = canvasRef.current.getContext('2d');
          if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
          if (requestRef.current) cancelAnimationFrame(requestRef.current);
      }
  }, [isActive]);

  return (
    <canvas 
      ref={canvasRef} 
      width={600} 
      height={150} 
      className="w-full h-32 rounded-xl"
    />
  );
};

export default AudioVisualizer;
