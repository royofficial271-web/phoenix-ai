import React from 'react';
import { Conversation } from '../types.ts';
import { Trash2, Pin } from 'lucide-react';
import { User } from 'firebase/auth';

interface SidebarProps {
  conversations: Conversation[];
  currentId: string | null;
  user: User;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onNewChat: () => void;
  onSignOut: () => void;
  isOpen: boolean;
  onClose: () => void;
}

const ChatHistorySidebar: React.FC<SidebarProps> = ({
  conversations,
  currentId,
  user,
  onSelect,
  onDelete,
  onNewChat,
  onSignOut,
  isOpen,
  onClose
}) => {
  return (
    <>
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm" 
          onClick={onClose}
        />
      )}

      <aside className={`fixed inset-y-0 left-0 w-72 bg-[#121212] border-r border-white/5 z-50 transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="p-4 flex flex-col h-full">
          <div className="flex items-center justify-between mb-6 px-2">
            <div className="flex items-center space-x-3">
              <h2 className="text-lg font-bold text-white tracking-tight">Phoenix AI</h2>
            </div>
            <button 
              onClick={onClose}
              className="lg:hidden text-gray-500 hover:text-white transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          </div>

          <button 
            onClick={() => { onNewChat(); onClose(); }}
            className="w-full flex items-center justify-start space-x-3 py-2.5 px-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all mb-6 shadow-sm"
          >
            <svg className="w-4 h-4 text-gray-300" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
            <span className="font-semibold text-gray-200 text-sm">New chat</span>
          </button>

          <div className="flex-1 overflow-y-auto space-y-1 pr-2 custom-scrollbar">
            <h3 className="px-3 text-[10px] font-bold text-gray-500 tracking-widest mb-2 uppercase">History</h3>
            {conversations.length === 0 ? (
              <p className="text-xs text-gray-500 text-center mt-6">No conversations</p>
            ) : (
              conversations
                .sort((a, b) => {
                  if (a.isPinned && !b.isPinned) return -1;
                  if (!a.isPinned && b.isPinned) return 1;
                  return b.updatedAt - a.updatedAt;
                })
                .map(conv => (
                  <div 
                    key={conv.id}
                    className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all ${
                      currentId === conv.id 
                        ? 'bg-white/10' 
                        : 'hover:bg-white/5'
                    }`}
                    onClick={() => { onSelect(conv.id); onClose(); }}
                  >
                    <div className="flex-1 min-w-0 flex items-center">
                      {conv.isPinned && (
                        <div className="mr-2 flex-shrink-0">
                          <Pin size={12} className="text-blue-400 fill-current" />
                        </div>
                      )}
                      <p className={`text-sm font-medium truncate ${currentId === conv.id ? 'text-white' : 'text-gray-400'}`}>
                        {conv.title || "Untitled chat"}
                      </p>
                    </div>
                    <button 
                      onClick={(e) => { e.stopPropagation(); onDelete(conv.id); }}
                      className="lg:opacity-0 lg:group-hover:opacity-100 p-2 text-gray-500 hover:text-red-400 rounded-lg transition-all"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))
            )}
          </div>

          {/* Account Section at the bottom */}
          <div className="mt-4 pt-4 border-t border-white/5">
            <div className="flex items-center justify-between bg-white/5 p-3 rounded-2xl border border-white/5">
              <div className="flex items-center space-x-3 overflow-hidden">
                <img 
                  src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}`} 
                  className="w-8 h-8 rounded-full border border-white/10 flex-shrink-0"
                  alt="Account"
                />
                <div className="flex flex-col min-w-0">
                  <p className="text-xs font-bold text-white truncate">{user.displayName || 'User'}</p>
                  <p className="text-[10px] text-gray-500 truncate">{user.email}</p>
                </div>
              </div>
              <button 
                onClick={onSignOut}
                className="p-1.5 text-gray-500 hover:text-white hover:bg-white/10 rounded-lg transition-all"
                title="Sign Out"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

export default ChatHistorySidebar;