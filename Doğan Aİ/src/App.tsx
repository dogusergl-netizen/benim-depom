import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, 
  Plus, 
  History, 
  Moon, 
  Sun, 
  Image as ImageIcon, 
  Paperclip, 
  Copy, 
  Check, 
  Trash2, 
  X,
  Menu,
  Sparkles,
  Volume2,
  Download,
  Key
} from 'lucide-react';
import Markdown from 'react-markdown';
import { cn } from './lib/utils';
import { generateText, generateImage, analyzeFile, textToSpeech, ensureApiKey } from './services/geminiService';
import { Message, ChatSession } from './types';

const SplashScreen = ({ onComplete }: { onComplete: () => void }) => {
  return (
    <motion.div 
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.1, filter: 'blur(20px)' }}
      transition={{ duration: 0.8, ease: 'easeInOut' }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950 text-white overflow-hidden"
    >
      <div className="absolute inset-0 pointer-events-none">
        <motion.div 
          animate={{ 
            scale: [1, 1.2, 1],
            opacity: [0.1, 0.2, 0.1]
          }}
          transition={{ duration: 4, repeat: Infinity }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-600/20 blur-[120px] rounded-full"
        />
      </div>

      <motion.div
        initial={{ scale: 0.5, opacity: 0, rotate: -10 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ duration: 1, type: 'spring' }}
        className="relative mb-12"
      >
        <div className="w-32 h-32 rounded-[2.5rem] bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 flex items-center justify-center shadow-[0_0_50px_rgba(79,70,229,0.4)]">
          <Sparkles className="w-16 h-16 text-white" />
        </div>
        <motion.div 
          animate={{ scale: [1, 1.3, 1], opacity: [0.3, 0.6, 0.3] }}
          transition={{ repeat: Infinity, duration: 3 }}
          className="absolute -inset-8 bg-indigo-500/30 blur-3xl rounded-full -z-10"
        />
      </motion.div>
      
      <motion.div
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.5, duration: 0.8 }}
        className="text-center"
      >
        <h1 className="text-7xl font-display font-black tracking-tighter mb-4 bg-clip-text text-transparent bg-gradient-to-b from-white to-white/50">
          DoğanAİ
        </h1>
        <div className="flex items-center justify-center gap-3">
          <div className="h-[1px] w-8 bg-white/20" />
          <p className="text-zinc-400 text-xs font-mono tracking-[0.3em] uppercase">
            SİSTEMLER HAZIRLANIYOR
          </p>
          <div className="h-[1px] w-8 bg-white/20" />
        </div>
      </motion.div>

      <div className="absolute bottom-12 flex gap-2">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            animate={{ 
              y: [0, -5, 0],
              opacity: [0.2, 1, 0.2],
              scale: [1, 1.2, 1]
            }}
            transition={{ repeat: Infinity, duration: 1.5, delay: i * 0.2 }}
            className="w-1.5 h-1.5 rounded-full bg-indigo-500"
          />
        ))}
      </div>
    </motion.div>
  );
};

export default function App() {
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<'dark' | 'light' | 'vibrant'>('dark');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [file, setFile] = useState<{ data: string; mimeType: string; name: string } | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 2500);
    const savedSessions = localStorage.getItem('dogan_ai_sessions');
    if (savedSessions) {
      setSessions(JSON.parse(savedSessions));
    }
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem('dogan_ai_sessions', JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sessions, currentSessionId, isThinking]);

  const currentSession = sessions.find(s => s.id === currentSessionId);

  const startNewChat = () => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: 'Yeni Sohbet',
      messages: [],
      updatedAt: Date.now()
    };
    setSessions([newSession, ...sessions]);
    setCurrentSessionId(newSession.id);
    setSidebarOpen(false);
  };

  const handleSend = async () => {
    if ((!input.trim() && !file) || isThinking) return;

    let sessionId = currentSessionId;
    if (!sessionId) {
      const newSession: ChatSession = {
        id: Date.now().toString(),
        title: input.slice(0, 30) || 'Görsel Analiz',
        messages: [],
        updatedAt: Date.now()
      };
      setSessions([newSession, ...sessions]);
      setCurrentSessionId(newSession.id);
      sessionId = newSession.id;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: Date.now(),
      type: file ? 'file' : 'text',
      fileData: file || undefined
    };

    setSessions(prev => prev.map(s => 
      s.id === sessionId 
        ? { ...s, messages: [...s.messages, userMessage], updatedAt: Date.now(), title: s.messages.length === 0 ? input.slice(0, 30) || 'Görsel Analiz' : s.title }
        : s
    ));

    const currentInput = input;
    const currentFile = file;
    setInput('');
    setFile(null);
    setIsThinking(true);

    try {
      let aiResponse = '';
      const lowerInput = currentInput.toLowerCase();
      const isImageRequest = lowerInput.includes('çiz') || 
                            lowerInput.includes('oluştur') || 
                            lowerInput.includes('resim') || 
                            lowerInput.includes('image') || 
                            lowerInput.includes('generate');
      
      if (isImageRequest && !currentFile) {
        // Simple heuristic for image generation
        aiResponse = await generateImage(currentInput);
        const aiMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'model',
          content: aiResponse,
          timestamp: Date.now(),
          type: 'image'
        };
        setSessions(prev => prev.map(s => 
          s.id === sessionId ? { ...s, messages: [...s.messages, aiMessage] } : s
        ));
      } else if (currentFile) {
        aiResponse = await analyzeFile(currentInput || "Bu dosyayı analiz et.", { data: currentFile.data, mimeType: currentFile.mimeType });
        const aiMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'model',
          content: aiResponse,
          timestamp: Date.now()
        };
        setSessions(prev => prev.map(s => 
          s.id === sessionId ? { ...s, messages: [...s.messages, aiMessage] } : s
        ));
      } else {
        const history = currentSession?.messages.slice(-10) || [];
        aiResponse = await generateText(currentInput, history);
        const aiMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'model',
          content: aiResponse,
          timestamp: Date.now()
        };
        setSessions(prev => prev.map(s => 
          s.id === sessionId ? { ...s, messages: [...s.messages, aiMessage] } : s
        ));
      }
    } catch (error) {
      console.error(error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        content: "Üzgünüm, bir hata oluştu. Lütfen tekrar dene.",
        timestamp: Date.now()
      };
      setSessions(prev => prev.map(s => 
        s.id === sessionId ? { ...s, messages: [...s.messages, errorMessage] } : s
      ));
    } finally {
      setIsThinking(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      setFile({
        data: base64,
        mimeType: file.type,
        name: file.name
      });
    };
    reader.readAsDataURL(file);
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessions(prev => prev.filter(s => s.id !== id));
    if (currentSessionId === id) setCurrentSessionId(null);
  };

  return (
    <div className={cn(
      "fixed inset-0 flex transition-colors duration-700 overflow-hidden",
      theme === 'dark' && "bg-mesh-dark text-zinc-100",
      theme === 'light' && "bg-mesh-light text-zinc-900",
      theme === 'vibrant' && "bg-mesh-vibrant text-white vibrant"
    )}>
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-indigo-500/10 blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-500/10 blur-[120px] animate-pulse" />
      </div>
      <AnimatePresence>
        {loading && <SplashScreen onComplete={() => setLoading(false)} />}
      </AnimatePresence>

      {/* Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ x: sidebarOpen ? 0 : -320 }}
        transition={{ type: 'spring', damping: 28, stiffness: 220 }}
        className={cn(
          "fixed inset-y-0 left-0 w-80 z-40 flex flex-col border-r shadow-2xl transition-all duration-500",
          theme === 'dark' && "glass-panel-dark border-white/5",
          theme === 'light' && "glass-panel-light border-black/5",
          theme === 'vibrant' && "glass-panel-vibrant border-white/20"
        )}
      >
        <div className="p-4 flex items-center justify-between border-b border-zinc-800/50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="font-display font-bold text-lg">DoğanAİ</span>
          </div>
          <button 
            onClick={() => setSidebarOpen(false)}
            className="p-2 hover:bg-zinc-800 rounded-lg lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4">
          <button
            onClick={startNewChat}
            className="w-full flex items-center gap-2 p-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-all shadow-lg shadow-indigo-500/20"
          >
            <Plus className="w-5 h-5" />
            Yeni Sohbet Başlat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <div className="px-3 py-2 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
            Son Sohbetler
          </div>
          {sessions.map(session => (
            <button
              key={session.id}
              onClick={() => {
                setCurrentSessionId(session.id);
                setSidebarOpen(false);
              }}
              className={cn(
                "w-full flex items-center justify-between p-3 rounded-xl transition-all group",
                currentSessionId === session.id 
                  ? (theme === 'dark' ? "bg-zinc-800 text-white" : "bg-zinc-100 text-zinc-900")
                  : (theme === 'dark' ? "hover:bg-zinc-800/50 text-zinc-400" : "hover:bg-zinc-100 text-zinc-600")
              )}
            >
              <div className="flex items-center gap-3 truncate">
                <History className="w-4 h-4 flex-shrink-0" />
                <span className="truncate text-sm">{session.title}</span>
              </div>
              <div 
                onClick={(e) => deleteSession(session.id, e)}
                className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-500/20 hover:text-red-500 rounded transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>

        <div className="p-4 border-t border-zinc-800/50 space-y-2">
          <button 
            onClick={() => {
              if (confirm('Tüm sohbet geçmişini silmek istediğinize emin misiniz?')) {
                setSessions([]);
                setCurrentSessionId(null);
                localStorage.removeItem('dogan_ai_sessions');
              }
            }}
            className={cn(
              "w-full flex items-center gap-3 p-3 rounded-xl transition-all text-red-500 hover:bg-red-500/10"
            )}
          >
            <Trash2 className="w-5 h-5" />
            Geçmişi Temizle
          </button>
          <button 
            onClick={() => {
              const nextTheme = theme === 'dark' ? 'light' : theme === 'light' ? 'vibrant' : 'dark';
              setTheme(nextTheme);
            }}
            className={cn(
              "w-full flex items-center gap-3 p-3 rounded-xl transition-all",
              theme === 'dark' ? "hover:bg-zinc-800 text-zinc-400" : 
              theme === 'light' ? "hover:bg-zinc-100 text-zinc-600" : 
              "hover:bg-white/10 text-white/70"
            )}
          >
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : theme === 'light' ? <Sparkles className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            {theme === 'dark' ? 'Gündüz Modu' : theme === 'light' ? 'Canlı Mod' : 'Gece Modu'}
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative min-w-0">
        {/* Header */}
        <header className={cn(
          "h-20 flex items-center justify-between px-6 border-b sticky top-0 z-20 backdrop-blur-xl transition-all duration-500",
          theme === 'dark' && "bg-zinc-950/40 border-white/5",
          theme === 'light' && "bg-white/40 border-black/5",
          theme === 'vibrant' && "bg-indigo-900/40 border-white/10"
        )}>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setSidebarOpen(true)}
              className="p-2 hover:bg-zinc-800/50 rounded-lg"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div>
              <h2 className="font-display font-bold text-lg leading-none">DoğanAİ Pro</h2>
              <div className="flex items-center gap-1.5 mt-1">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] text-zinc-500 font-medium uppercase tracking-wider">Çevrimiçi & Aktif</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={() => {
                const nextTheme = theme === 'dark' ? 'light' : theme === 'light' ? 'vibrant' : 'dark';
                setTheme(nextTheme);
              }}
              className="p-2 hover:bg-zinc-800/50 rounded-lg transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : theme === 'light' ? <Sparkles className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-xs">
              DA
            </div>
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {!currentSession || currentSession.messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto px-4">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-20 h-20 rounded-3xl bg-indigo-600/10 flex items-center justify-center mb-6"
              >
                <Sparkles className="w-10 h-10 text-indigo-500" />
              </motion.div>
              <h1 className={cn(
                "text-3xl font-display font-bold mb-4",
                theme === 'vibrant' && "text-vibrant-gradient text-5xl"
              )}>
                Size nasıl yardımcı olabilirim?
              </h1>
              <p className={cn(
                "text-zinc-500 mb-8",
                theme === 'vibrant' && "text-white/70 text-lg"
              )}>
                DoğanAİ ile her türlü sorunuzu sorabilir, görsel oluşturabilir veya dosyalarınızı analiz ettirebilirsiniz.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
                {[
                  { icon: <ImageIcon className="w-6 h-6 text-pink-500" />, title: "Görsel Oluştur", desc: "Bir kedi astronot çiz..." },
                  { icon: <Paperclip className="w-6 h-6 text-blue-500" />, title: "Dosya Analizi", desc: "Bu PDF'i özetle..." },
                  { icon: <Sparkles className="w-6 h-6 text-amber-500" />, title: "Yaratıcı Yazarlık", desc: "Bir şiir yaz..." },
                  { icon: <History className="w-6 h-6 text-indigo-500" />, title: "Geçmişi Keşfet", desc: "Eski sohbetlerine göz at..." }
                ].map((item, i) => (
                  <button
                    key={i}
                    onClick={() => item.title === "Geçmişi Keşfet" ? setSidebarOpen(true) : setInput(item.desc)}
                    className={cn(
                      "p-6 rounded-[2rem] border text-left transition-all hover:scale-[1.02] active:scale-[0.98] group",
                      theme === 'dark' ? "glass-panel-dark border-white/5 hover:border-white/20" : "glass-panel-light border-black/5 hover:border-black/10"
                    )}
                  >
                    <div className="mb-4 p-3 rounded-2xl bg-white/5 w-fit group-hover:scale-110 transition-transform">{item.icon}</div>
                    <div className="font-display font-bold text-base mb-1">{item.title}</div>
                    <div className="text-sm text-zinc-500">{item.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto w-full space-y-6">
              {currentSession.messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className={cn(
                    "flex flex-col max-w-[85%]",
                    msg.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
                  )}
                >
                  <div className={cn(
                    "p-5 rounded-3xl shadow-lg relative group transition-all duration-500",
                    msg.role === 'user' 
                      ? "bg-gradient-to-br from-indigo-600 to-indigo-700 text-white rounded-tr-none shadow-indigo-500/20" 
                      : (
                        theme === 'dark' ? "glass-panel-dark text-zinc-100 rounded-tl-none border-white/10" : 
                        theme === 'light' ? "glass-panel-light text-zinc-900 rounded-tl-none border-black/5" :
                        "glass-panel-vibrant text-white rounded-tl-none border-white/20 shadow-[0_0_20px_rgba(79,70,229,0.2)]"
                      ),
                    theme === 'vibrant' && "text-glow"
                  )}>
                    {msg.type === 'file' && msg.fileData && (
                      <div className="mb-3 p-2 rounded-lg bg-black/20 flex items-center gap-2 text-xs">
                        <Paperclip className="w-3 h-3" />
                        <span className="truncate max-w-[200px]">{msg.fileData.name}</span>
                      </div>
                    )}
                    
                    {msg.type === 'image' ? (
                      <div className="space-y-3">
                        <img 
                          src={msg.content} 
                          alt="AI Generated" 
                          className="rounded-xl w-full max-w-sm shadow-lg"
                        />
                        <a 
                          href={msg.content} 
                          download="dogan-ai-image.png"
                          className="flex items-center gap-2 text-xs font-medium opacity-70 hover:opacity-100 transition-opacity"
                        >
                          <Download className="w-3 h-3" />
                          Görseli İndir
                        </a>
                      </div>
                    ) : (
                      <div className="markdown-body">
                        <Markdown>{msg.content}</Markdown>
                      </div>
                    )}

                    {msg.role === 'model' && msg.type !== 'image' && (
                      <div className={cn(
                        "mt-4 pt-3 border-t flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity",
                        theme === 'dark' ? "border-white/10" : "border-black/5"
                      )}>
                        <button 
                          onClick={() => copyToClipboard(msg.content, msg.id)}
                          className={cn(
                            "p-1.5 rounded-lg flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors",
                            theme === 'dark' ? "hover:bg-white/10 text-zinc-400 hover:text-white" : "hover:bg-black/5 text-zinc-500 hover:text-zinc-900"
                          )}
                        >
                          {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          {copiedId === msg.id ? 'Kopyalandı' : 'Kopyala'}
                        </button>
                        <button 
                          onClick={() => textToSpeech(msg.content)}
                          className={cn(
                            "p-1.5 rounded-lg flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors",
                            theme === 'dark' ? "hover:bg-white/10 text-zinc-400 hover:text-white" : "hover:bg-black/5 text-zinc-500 hover:text-zinc-900"
                          )}
                        >
                          <Volume2 className="w-3 h-3" />
                          Dinle
                        </button>
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] text-zinc-500 mt-1 px-1 font-mono">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </motion.div>
              ))}
              
              {isThinking && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-start max-w-[85%]"
                >
                  <div className={cn(
                    "p-5 rounded-3xl rounded-tl-none border flex items-center gap-4",
                    theme === 'dark' ? "glass-panel-dark border-white/10" : "glass-panel-light border-black/5 shadow-sm"
                  )}>
                    <div className="flex gap-1.5">
                      {[0, 1, 2].map(i => (
                        <motion.div
                          key={i}
                          animate={{ 
                            scale: [1, 1.4, 1], 
                            opacity: [0.3, 1, 0.3],
                            backgroundColor: ['#6366f1', '#a855f7', '#6366f1']
                          }}
                          transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.2 }}
                          className="w-2 h-2 rounded-full"
                        />
                      ))}
                    </div>
                    <span className="text-xs font-display font-bold tracking-widest text-zinc-500 uppercase animate-pulse">DoğanAİ Düşünüyor</span>
                  </div>
                </motion.div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className={cn(
          "p-4 border-t transition-all duration-500",
          theme === 'dark' && "bg-zinc-950 border-zinc-800",
          theme === 'light' && "bg-white border-zinc-200",
          theme === 'vibrant' && "bg-black/40 border-white/10 backdrop-blur-xl"
        )}>
          <div className="max-w-4xl mx-auto relative">
            {file && (
              <motion.div 
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="absolute bottom-full mb-4 p-2 rounded-xl bg-indigo-600 text-white flex items-center gap-2 text-xs shadow-xl"
              >
                <Paperclip className="w-3 h-3" />
                <span className="truncate max-w-[150px]">{file.name}</span>
                <button onClick={() => setFile(null)} className="p-1 hover:bg-white/20 rounded">
                  <X className="w-3 h-3" />
                </button>
              </motion.div>
            )}

            <div className={cn(
              "flex items-end gap-3 p-3 rounded-[2rem] border transition-all focus-within:ring-4 focus-within:ring-indigo-500/20",
              theme === 'dark' && "glass-input-dark",
              theme === 'light' && "glass-input-light shadow-sm",
              theme === 'vibrant' && "glass-input-vibrant shadow-[0_0_30px_rgba(236,72,153,0.2)]"
            )}>
              <div className="flex items-center gap-1 pb-1">
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 hover:bg-zinc-800/50 rounded-xl transition-colors text-zinc-500 hover:text-indigo-500"
                >
                  <Paperclip className="w-5 h-5" />
                </button>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileUpload} 
                  className="hidden" 
                />
                <button className="p-2 hover:bg-zinc-800/50 rounded-xl transition-colors text-zinc-500 hover:text-pink-500">
                  <ImageIcon className="w-5 h-5" />
                </button>
              </div>

              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Bir şeyler yazın veya görsel oluşturun..."
                className="flex-1 bg-transparent border-none focus:ring-0 resize-none py-2 max-h-32 text-sm"
                rows={1}
              />

              <div className="flex items-center gap-1 pb-1">
                <button
                  onClick={handleSend}
                  disabled={(!input.trim() && !file) || isThinking}
                  className={cn(
                    "p-2 rounded-xl transition-all shadow-lg",
                    (!input.trim() && !file) || isThinking
                      ? "bg-zinc-800 text-zinc-600 cursor-not-allowed"
                      : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-500/20"
                  )}
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <p className="text-[10px] text-center text-zinc-500 mt-3 font-medium uppercase tracking-widest">
              DOĞANAİ PRO • SINIRSIZ & ÜCRETSİZ YAPAY ZEKA
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
