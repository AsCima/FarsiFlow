export interface TranscriptItem {
  id: string;
  source: 'user' | 'model';
  text: string;
  isComplete: boolean;
  timestamp: Date;
}

export interface AudioVisualizerProps {
  stream: MediaStream | null;
  isActive: boolean;
}
