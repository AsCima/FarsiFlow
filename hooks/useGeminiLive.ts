import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createBlob, decode, decodeAudioData } from '../utils/audioUtils';
import { TranscriptItem } from '../types';

// Helper to generate IDs
const generateId = () => Math.random().toString(36).substring(2, 15);

export const useGeminiLive = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [inputStream, setInputStream] = useState<MediaStream | null>(null);

  // Refs to manage resources without triggering re-renders
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const currentInputIdRef = useRef<string | null>(null);
  const currentOutputIdRef = useRef<string | null>(null);
  
  // Audio playback scheduling
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const disconnect = useCallback(() => {
    // Stop all audio sources
    activeSourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) {}
    });
    activeSourcesRef.current.clear();

    // Close audio contexts
    if (inputAudioContextRef.current) {
      inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }

    // Stop media stream
    if (inputStream) {
      inputStream.getTracks().forEach(track => track.stop());
      setInputStream(null);
    }

    // We can't strictly "close" the session promise externally easily with this SDK pattern 
    // without keeping the session object, but resetting state helps UI.
    // Ideally, we would call session.close() if we stored the resolved session.
    // For this implementation, we rely on the contexts closing to stop data flow.
    
    // Attempt to close session if stored (conceptual, as sessionPromise returns the session)
    sessionPromiseRef.current?.then(session => {
       try { session.close(); } catch(e) {}
    });
    sessionPromiseRef.current = null;

    setIsConnected(false);
  }, [inputStream]);

  const connect = useCallback(async (mode: 'mic' | 'tab' = 'mic') => {
    try {
      setError(null);
      
      // 1. Initialize Audio Contexts
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      nextStartTimeRef.current = 0;

      // 2. Get User Media based on mode
      let stream: MediaStream;
      
      if (mode === 'tab') {
        // For tab audio, we use getDisplayMedia.
        // We request video: true because many browsers only offer "Share Audio" checkbox in the screen sharing picker.
        // We will ignore the video track.
        try {
            stream = await navigator.mediaDevices.getDisplayMedia({ 
                video: true, 
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false
                }
            });

            // Check if user actually shared audio
            if (stream.getAudioTracks().length === 0) {
                stream.getTracks().forEach(t => t.stop());
                throw new Error("No audio shared. Please check 'Share Audio' in the tab picker.");
            }
        } catch (err) {
            // Handle user cancellation or permission denial
            if (err instanceof Error && err.name === 'NotAllowedError') {
                throw new Error("Permission denied or cancelled.");
            }
            throw err;
        }
      } else {
        // Default Microphone
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      
      setInputStream(stream);

      // 3. Initialize Gemini API
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const config = {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
        },
        systemInstruction: `You are a professional simultaneous interpreter. 
        Your task is to listen to the input audio (which may be English speech from a microphone or a video stream) and immediately translate it into natural, fluent Persian (Farsi). 
        Do not answer questions. Do not engage in small talk. 
        Simply translate what is said. 
        If the user stops speaking, you stop speaking.`,
        inputAudioTranscription: { model: "gemini-2.5-flash" },
        outputAudioTranscription: { model: "gemini-2.5-flash" },
      };

      // 4. Establish Connection
      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config,
        callbacks: {
          onopen: () => {
            setIsConnected(true);
            
            // Setup Input Processing
            if (!inputAudioContextRef.current) return;
            
            const source = inputAudioContextRef.current.createMediaStreamSource(stream);
            const scriptProcessor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              if (!sessionPromiseRef.current) return;
              
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              
              sessionPromiseRef.current.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current) {
              const ctx = outputAudioContextRef.current;
              try {
                const audioBuffer = await decodeAudioData(
                  decode(base64Audio),
                  ctx,
                  24000,
                  1
                );
                
                // Schedule playback
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                
                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(ctx.destination);
                
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                
                activeSourcesRef.current.add(source);
                source.onended = () => {
                    activeSourcesRef.current.delete(source);
                };
              } catch (err) {
                console.error("Error decoding audio", err);
              }
            }

            // Handle Transcription (User & Model)
            const inputTrans = message.serverContent?.inputTranscription?.text;
            const outputTrans = message.serverContent?.outputTranscription?.text;
            const turnComplete = message.serverContent?.turnComplete;

            if (inputTrans || outputTrans || turnComplete) {
              setTranscripts(prev => {
                const newTranscripts = [...prev];
                
                // Handle User Input Transcription
                if (inputTrans) {
                  if (!currentInputIdRef.current) {
                    currentInputIdRef.current = generateId();
                    newTranscripts.push({
                      id: currentInputIdRef.current,
                      source: 'user',
                      text: '',
                      isComplete: false,
                      timestamp: new Date()
                    });
                  }
                  const idx = newTranscripts.findIndex(t => t.id === currentInputIdRef.current);
                  if (idx !== -1) {
                    newTranscripts[idx] = {
                        ...newTranscripts[idx], 
                        text: newTranscripts[idx].text + inputTrans
                    };
                  }
                }

                // Handle Model Output Transcription
                if (outputTrans) {
                  if (!currentOutputIdRef.current) {
                    currentOutputIdRef.current = generateId();
                    newTranscripts.push({
                      id: currentOutputIdRef.current,
                      source: 'model',
                      text: '',
                      isComplete: false,
                      timestamp: new Date()
                    });
                  }
                  const idx = newTranscripts.findIndex(t => t.id === currentOutputIdRef.current);
                  if (idx !== -1) {
                    newTranscripts[idx] = {
                        ...newTranscripts[idx],
                        text: newTranscripts[idx].text + outputTrans
                    };
                  }
                }

                // Handle Turn Complete
                if (turnComplete) {
                  if (currentInputIdRef.current) {
                    const idx = newTranscripts.findIndex(t => t.id === currentInputIdRef.current);
                    if (idx !== -1) newTranscripts[idx].isComplete = true;
                    currentInputIdRef.current = null;
                  }
                  if (currentOutputIdRef.current) {
                    const idx = newTranscripts.findIndex(t => t.id === currentOutputIdRef.current);
                    if (idx !== -1) newTranscripts[idx].isComplete = true;
                    currentOutputIdRef.current = null;
                  }
                }

                return newTranscripts;
              });
            }

            // Handle Interruptions
            if (message.serverContent?.interrupted) {
               activeSourcesRef.current.forEach(s => s.stop());
               activeSourcesRef.current.clear();
               nextStartTimeRef.current = 0;
               currentOutputIdRef.current = null;
            }
          },
          onerror: (err) => {
            console.error("Gemini Live Error:", err);
            setError("Connection error. Please try again.");
            disconnect();
          },
          onclose: () => {
            setIsConnected(false);
          }
        }
      });

    } catch (err) {
      console.error("Failed to connect:", err);
      setError(err instanceof Error ? err.message : "Unknown error");
      setIsConnected(false);
    }
  }, [disconnect]);

  useEffect(() => {
      return () => {
          disconnect();
      }
  }, [disconnect]);

  return {
    connect,
    disconnect,
    isConnected,
    error,
    transcripts,
    inputStream
  };
};