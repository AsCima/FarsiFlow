import React, { useEffect, useRef, useState } from 'react';
import { useGeminiLive } from './hooks/useGeminiLive';
import AudioVisualizer from './components/AudioVisualizer';
import ChatMessage from './components/ChatMessage';

const App: React.FC = () => {
  const { 
    connect, 
    disconnect, 
    isConnected, 
    transcripts, 
    inputStream,
    error 
  } = useGeminiLive();

  const [linkCopied, setLinkCopied] = useState(false);
  const [audioSource, setAudioSource] = useState<'mic' | 'tab'>('mic');
  const [eventUrl, setEventUrl] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when transcripts change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcripts]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    }).catch(err => {
      console.error("Failed to copy link", err);
    });
  };

  const handleStart = async () => {
    if (isConnected) {
      disconnect();
      return;
    }

    if (audioSource === 'tab' && eventUrl) {
        // Try to open the URL in a new tab for convenience
        try {
            window.open(eventUrl, '_blank');
        } catch (e) {
            console.warn("Could not open URL", e);
        }
    }
    
    await connect(audioSource);
  };

  // Determine app state for UI feedback
  const isPaused = !isConnected && transcripts.length > 0;

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-white relative overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-900/20 rounded-full blur-[128px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-900/20 rounded-full blur-[128px]"></div>
      </div>

      {/* Header */}
      <header className="flex-none p-6 border-b border-gray-800/50 bg-gray-900/80 backdrop-blur-md z-20">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-white">
                    <path d="m5 8 6 6"/>
                    <path d="m4 14 6-6 2-3"/>
                    <path d="M2 5h12"/>
                    <path d="M7 2h1"/>
                    <path d="m22 22-5-10-5 10"/>
                    <path d="M14 18h6"/>
                </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">FarsiFlow</h1>
              <p className="text-xs text-gray-400">Real-time AI Interpreter</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
             {/* Status Indicator */}
             <div className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full border ${isConnected ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-gray-800 border-gray-700 text-gray-400'}`}>
                <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-gray-500'}`}></span>
                <span className="text-xs font-medium">
                  {isConnected ? 'Live & Listening' : isPaused ? 'Session Paused' : 'Ready to Connect'}
                </span>
             </div>

             {/* Share App Button */}
             <button 
                onClick={handleCopyLink}
                className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-sm font-medium transition-colors text-white"
                title="Copy App URL"
             >
                {linkCopied ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-400"><polyline points="20 6 9 17 4 12"/></svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" x2="12" y1="2" y2="15"/></svg>
                )}
             </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 relative flex flex-col max-w-5xl mx-auto w-full z-10 h-full overflow-hidden">
        
        {/* Conversation Feed */}
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-6 space-y-4 scroll-smooth"
        >
            {transcripts.length === 0 && !isConnected && (
                <div className="h-full flex flex-col items-center justify-center text-center opacity-40 max-w-md mx-auto">
                    <div className="mb-6 p-4 bg-gray-800/50 rounded-full">
                        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-400">
                            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                            <line x1="12" x2="12" y1="19" y2="22"/>
                        </svg>
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Start Translating</h3>
                    <p className="text-gray-400 leading-relaxed">
                        Choose your audio source below. Translate your voice or paste a link to a live event to transcribe system audio.
                    </p>
                </div>
            )}

            {transcripts.map((item) => (
                <ChatMessage key={item.id} item={item} />
            ))}
            
            {/* Spacer for visualizer overlap protection */}
            <div className="h-48"></div>
        </div>

        {/* Footer / Controls Area */}
        <div className="flex-none p-6 pt-0 relative z-30">
           {/* Floating Visualizer Container */}
           <div className="absolute bottom-full left-0 w-full px-6 pb-4 pointer-events-none">
                <div className="max-w-3xl mx-auto">
                     {isConnected && (
                        <div className="bg-gray-900/50 backdrop-blur-xl border border-gray-800 rounded-2xl shadow-2xl p-2 transition-all duration-500 animate-in fade-in slide-in-from-bottom-4">
                             <AudioVisualizer stream={inputStream} isActive={isConnected} />
                        </div>
                     )}
                </div>
           </div>

            {/* Control Bar Container */}
            <div className="max-w-2xl mx-auto space-y-4">
                
                {/* Source Selection Toggle - Disable when connected */}
                {!isConnected && (
                    <div className="flex justify-center fade-in animate-in duration-500">
                        <div className="bg-gray-800/80 backdrop-blur-md p-1 rounded-lg border border-gray-700 inline-flex">
                            <button
                                onClick={() => setAudioSource('mic')}
                                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${audioSource === 'mic' ? 'bg-gray-700 text-white shadow-sm' : 'text-gray-400 hover:text-gray-200'}`}
                            >
                                Microphone
                            </button>
                            <button
                                onClick={() => setAudioSource('tab')}
                                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${audioSource === 'tab' ? 'bg-gray-700 text-white shadow-sm' : 'text-gray-400 hover:text-gray-200'}`}
                            >
                                Live Event Link
                            </button>
                        </div>
                    </div>
                )}

                {/* Main Controls Box */}
                <div className="bg-gray-800/90 backdrop-blur-xl border border-gray-700/50 rounded-2xl p-4 shadow-2xl flex flex-col gap-4 transition-all duration-300">
                    
                    {/* URL Input Field (Only in Tab Mode & Not Connected) */}
                    {audioSource === 'tab' && !isConnected && (
                        <div className="w-full animate-in slide-in-from-top-2 fade-in duration-300">
                            <label className="block text-xs font-medium text-gray-400 mb-1.5 ml-1">Event URL (Optional)</label>
                            <input 
                                type="url" 
                                value={eventUrl}
                                onChange={(e) => setEventUrl(e.target.value)}
                                placeholder="https://youtube.com/watch?v=..." 
                                className="w-full bg-gray-900/50 border border-gray-600 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all"
                            />
                            <p className="text-[10px] text-gray-500 mt-1.5 ml-1">
                                Tip: Clicking start will open this link. Ensure you select that tab and check <strong>"Share Audio"</strong> in the popup.
                            </p>
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-6">
                        {/* Status Text */}
                        <div className="flex-1 pl-2">
                             {error ? (
                                <p className="text-red-400 text-sm font-medium">{error}</p>
                             ) : (
                                <p className="text-gray-300 text-sm">
                                     {isConnected 
                                        ? (audioSource === 'tab' ? "Listening to system audio..." : "Listening to microphone...") 
                                        : isPaused 
                                          ? "Session paused. Click to resume."
                                          : (audioSource === 'tab' ? "Open link & capture audio" : "Start voice translation")}
                                </p>
                             )}
                        </div>

                        {/* Main Action Button */}
                        <button
                            onClick={handleStart}
                            className={`
                                relative group flex items-center justify-center w-14 h-14 rounded-full transition-all duration-300 shadow-lg shrink-0
                                ${isConnected 
                                    ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/30' 
                                    : 'bg-white hover:bg-emerald-50 text-gray-900 shadow-emerald-500/20'
                                }
                            `}
                            title={isConnected ? "Pause Session" : "Start Session"}
                        >
                            {isConnected ? (
                                // Pause Icon
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="6" y="4" width="4" height="16" rx="1" />
                                    <rect x="14" y="4" width="4" height="16" rx="1" />
                                </svg>
                            ) : (
                                audioSource === 'tab' ? (
                                    // Screen/Link Icon
                                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <rect width="20" height="14" x="2" y="3" rx="2"/>
                                        <line x1="8" x2="16" y1="21" y2="21"/>
                                        <line x1="12" x2="12" y1="17" y2="21"/>
                                    </svg>
                                ) : (
                                    // Mic Icon
                                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                                        <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                                        <line x1="12" x2="12" y1="19" y2="22"/>
                                    </svg>
                                )
                            )}
                            
                            {/* Ripple Effect */}
                            {!isConnected && (
                                <span className="absolute inset-0 rounded-full border-2 border-white/30 scale-110 opacity-0 group-hover:opacity-100 group-hover:scale-125 transition-all duration-500"></span>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
      </main>
    </div>
  );
};

export default App;