import React from 'react';
import { TranscriptItem } from '../types';

const ChatMessage: React.FC<{ item: TranscriptItem }> = ({ item }) => {
  const isUser = item.source === 'user';

  return (
    <div className={`flex w-full mb-6 ${isUser ? 'justify-start' : 'justify-end'}`}>
      <div 
        className={`
          max-w-[85%] md:max-w-[70%] rounded-2xl p-5 shadow-lg backdrop-blur-sm transition-all duration-300
          ${isUser 
            ? 'bg-gray-800/80 border border-gray-700 text-gray-100 rounded-tl-none' 
            : 'bg-emerald-900/30 border border-emerald-500/30 text-emerald-50 rounded-tr-none'
          }
        `}
      >
        <div className="flex items-center gap-2 mb-2 opacity-70 text-xs uppercase tracking-wider font-semibold">
            {isUser ? (
                <>
                    <span className="text-blue-400">English (Input)</span>
                </>
            ) : (
                <>
                    <span className="text-emerald-400">Persian (Translated)</span>
                </>
            )}
        </div>
        
        <p className={`text-lg leading-relaxed whitespace-pre-wrap ${!isUser ? 'persian-text text-right' : 'text-left'}`}>
          {item.text}
        </p>
      </div>
    </div>
  );
};

export default ChatMessage;
