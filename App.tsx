
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { RitualState, SpreadType } from './types';
import StarBackground from './components/StarBackground';
import { analyzeMovementAndRead, generateAnimeVision } from './services/geminiService';

const App: React.FC = () => {
  const [state, setState] = useState<RitualState>(RitualState.IDLE);
  const [question, setQuestion] = useState('');
  const [reading, setReading] = useState<string | null>(null);
  const [animeImage, setAnimeImage] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [spreadType, setSpreadType] = useState<SpreadType>(SpreadType.SINGLE);
  const [captureProgress, setCaptureProgress] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const framesRef = useRef<string[]>([]);
  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    if (videoRef.current && activeStream) {
      videoRef.current.srcObject = activeStream;
      videoRef.current.play().catch(e => console.error("Video play failed:", e));
    }
  }, [activeStream, state]);

  const startRitual = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 1280, height: 720, facingMode: "user" }, 
        audio: false 
      });
      setActiveStream(stream);
      setState(RitualState.PREPARING);
    } catch (err) {
      console.error(err);
      alert('「命运之镜」无法开启，请检查摄像头权限。');
    }
  };

  const stopCamera = () => {
    if (activeStream) {
      activeStream.getTracks().forEach(track => track.stop());
      setActiveStream(null);
    }
  };

  const captureFrame = useCallback(() => {
    if (videoRef.current && canvasRef.current && state === RitualState.CONCENTRATING) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
        const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.6);
        framesRef.current.push(dataUrl);
        setCaptureProgress(prev => Math.min(prev + 10, 100));
        if (framesRef.current.length > 10) framesRef.current.shift();
      }
    }
  }, [state]);

  useEffect(() => {
    let interval: number;
    if (state === RitualState.CONCENTRATING) {
      setCaptureProgress(0);
      framesRef.current = [];
      interval = window.setInterval(captureFrame, 1000);
    }
    return () => clearInterval(interval);
  }, [state, captureFrame]);

  const handleConcentrate = () => {
    if (!question.trim()) {
      alert('请先输入你的困惑。');
      return;
    }
    setState(RitualState.CONCENTRATING);
  };

  const handleDraw = async () => {
    if (framesRef.current.length < 2) {
      alert('请在镜头前停留片刻，让命运留下痕迹。');
      return;
    }
    setState(RitualState.DRAWING);
    setLoadingMessage('正在共鸣你的灵性轨迹...');
    
    try {
      const lastFrame = framesRef.current[framesRef.current.length - 1];
      const [readingResult, animeResult] = await Promise.all([
        analyzeMovementAndRead(question, framesRef.current, spreadType),
        generateAnimeVision(lastFrame)
      ]);
      
      setReading(readingResult);
      setAnimeImage(animeResult);
      setState(RitualState.READING);
      stopCamera();
    } catch (error) {
      console.error(error);
      setReading("命运之丝目前缠绕不清，请稍后再试。");
      setState(RitualState.READING);
    }
  };

  const resetRitual = () => {
    setReading(null);
    setAnimeImage(null);
    setQuestion('');
    framesRef.current = [];
    setCaptureProgress(0);
    setState(RitualState.IDLE);
    stopCamera();
  };

  const extractSection = (text: string | null, pattern: RegExp, fallback: string = "镜面模糊，未能捕捉") => {
    if (!text) return fallback;
    const match = text.match(pattern);
    return match ? match[1].trim() : fallback;
  };

  const handleDownload = async () => {
    if (!reading || !animeImage || isDownloading) return;
    setIsDownloading(true);

    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = 800;
      canvas.height = 1200;

      // 1. Background
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, '#020617');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 2. Draw Anime Image
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = animeImage;
      await new Promise((resolve) => (img.onload = resolve));
      
      const imgSize = 600;
      const imgX = (canvas.width - imgSize) / 2;
      const imgY = 120;
      
      // Image Border/Shadow
      ctx.shadowBlur = 40;
      ctx.shadowColor = 'rgba(251, 191, 36, 0.3)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.strokeRect(imgX - 2, imgY - 2, imgSize + 4, imgSize + 4);
      ctx.shadowBlur = 0;
      ctx.drawImage(img, imgX, imgY, imgSize, imgSize);

      // 3. Text Content
      ctx.textAlign = 'center';
      
      // Header
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 40px Ma Shan Zheng';
      ctx.fillText('Tarot Vision · 命运之镜', canvas.width / 2, 80);

      // Card Name
      const cardName = extractSection(reading, /牌名[：:](.+?)\s*(\(|$)/);
      const position = extractSection(reading, /位置[：:](.+?)\s*(\n|$)/);
      
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 60px Ma Shan Zheng';
      ctx.fillText(cardName, canvas.width / 2, 820);
      
      ctx.fillStyle = '#fbbf24';
      ctx.font = '24px serif';
      ctx.fillText(position, canvas.width / 2, 870);

      // Blessing
      ctx.fillStyle = 'rgba(251, 191, 36, 0.8)';
      ctx.font = 'italic 32px Ma Shan Zheng';
      const blessing = extractSection(reading, /【🌙 一句话祝福】\s*([\s\S]+?)$/);
      
      // Text wrap for blessing
      const words = blessing.split('');
      let line = '';
      let y = 1000;
      for (let n = 0; n < words.length; n++) {
        let testLine = line + words[n];
        let metrics = ctx.measureText(testLine);
        if (metrics.width > 600 && n > 0) {
          ctx.fillText(line, canvas.width / 2, y);
          line = words[n];
          y += 50;
        } else {
          line = testLine;
        }
      }
      ctx.fillText(line, canvas.width / 2, y);

      // Footer
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.font = '16px monospace';
      ctx.fillText('GENERATED BY FATE MIRROR AI · ' + new Date().toLocaleDateString(), canvas.width / 2, 1150);

      const link = document.createElement('a');
      link.download = `Destiny_${cardName}_${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error("Save failed", err);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-start p-4 md:p-8 relative selection:bg-amber-500/30">
      <StarBackground />
      
      <header className="text-center mb-10 pt-4 animate-fade-in relative z-10">
        <div className="absolute -inset-10 bg-amber-500/5 blur-[100px] rounded-full pointer-events-none"></div>
        <h1 className="text-5xl md:text-6xl font-bold chinese-font tracking-[0.2em] text-amber-200 mb-3 drop-shadow-[0_0_20px_rgba(251,191,36,0.6)]">
          Tarot Vision · 命运之镜
        </h1>
        <p className="text-slate-400 italic text-xs tracking-[0.5em] opacity-40 uppercase">
          Neural Oracle through the Mystic Lens
        </p>
      </header>

      <main className="w-full max-w-6xl bg-[#020617]/60 backdrop-blur-3xl border border-white/5 rounded-[3rem] overflow-hidden shadow-[0_0_120px_rgba(0,0,0,0.9)] flex flex-col md:flex-row min-h-[750px] relative z-10">
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-amber-500/30 to-transparent"></div>
        
        {/* 左侧：视觉交互区 */}
        <div className="w-full md:w-1/2 p-8 flex flex-col gap-8 relative border-b md:border-b-0 md:border-r border-white/5 bg-white/[0.01]">
          {state === RitualState.IDLE ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-12">
              <div className="relative group cursor-pointer" onClick={startRitual}>
                <div className="w-44 h-44 rounded-full bg-amber-500/5 flex items-center justify-center border border-amber-500/10 transition-all duration-700 group-hover:border-amber-500/50 group-hover:bg-amber-500/10 shadow-[inset_0_0_30px_rgba(251,191,36,0.05)]">
                  <span className="text-7xl filter drop-shadow-[0_0_20px_rgba(251,191,36,0.4)] group-hover:scale-110 transition-transform duration-700">🔮</span>
                </div>
                <div className="absolute -inset-8 border border-amber-500/10 rounded-full animate-[spin_40s_linear_infinite]"></div>
                <div className="absolute -inset-14 border border-white/5 rounded-full animate-[spin_25s_linear_infinite_reverse] opacity-50"></div>
              </div>
              <div className="space-y-4">
                <h2 className="text-3xl font-light tracking-[0.4em] text-white chinese-font">映照命运之光</h2>
                <p className="text-slate-500 text-sm leading-relaxed max-w-sm mx-auto font-light tracking-wide">
                  每一刻动作都是灵魂的振动。连接摄像头，让多模态 AI 捕捉你指尖的命运轨迹。
                </p>
              </div>
              <button 
                onClick={startRitual}
                className="group relative px-20 py-5 bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 text-slate-950 font-black rounded-full transition-all hover:scale-105 active:scale-95 shadow-[0_0_40px_rgba(251,191,36,0.3)] tracking-[0.2em] uppercase text-sm"
              >
                开启镜像仪式
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-6 h-full">
              <div className="relative rounded-[3rem] overflow-hidden aspect-video md:aspect-[4/3] bg-slate-950 border border-white/10 shadow-2xl mystic-mirror group">
                <video 
                  ref={videoRef} 
                  autoPlay 
                  muted
                  playsInline 
                  className={`w-full h-full object-cover scale-x-[-1] transition-all duration-1000 ${state === RitualState.DRAWING ? 'scale-125 blur-2xl opacity-20' : 'opacity-100'}`}
                />
                <canvas ref={canvasRef} className="hidden" width={640} height={480} />
                
                {/* 叠加特效 */}
                <div className="absolute inset-0 pointer-events-none">
                   {state === RitualState.CONCENTRATING && (
                     <>
                        <div className="absolute w-full h-[1px] bg-gradient-to-r from-transparent via-amber-400/60 to-transparent shadow-[0_0_15px_rgba(251,191,36,1)] animate-[scan_3s_ease-in-out_infinite]"></div>
                        {[...Array(20)].map((_, i) => (
                           <div key={i} className="vortex-particle" style={{ 
                             animationDelay: `${i * 0.1}s`, 
                             left: `${50 + (Math.random()-0.5)*80}%`, 
                             top: `${50 + (Math.random()-0.5)*80}%` 
                           }}></div>
                        ))}
                     </>
                   )}
                   <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#020617]/80"></div>
                </div>

                {state === RitualState.DRAWING && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-3xl text-center p-10">
                    <div className="w-24 h-24 relative mb-12">
                        <div className="absolute inset-0 border-2 border-amber-500/10 rounded-full"></div>
                        <div className="absolute inset-0 border-t-2 border-amber-500 rounded-full animate-spin"></div>
                        <div className="absolute inset-4 border-b-2 border-blue-500/40 rounded-full animate-[spin_3s_linear_infinite_reverse]"></div>
                    </div>
                    <p className="text-amber-200 font-light tracking-[0.6em] chinese-font text-3xl mb-4 animate-pulse uppercase chromatic-text">{loadingMessage}</p>
                    <div className="flex gap-1 justify-center opacity-30">
                        <div className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-bounce"></div>
                        <div className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                        <div className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                    </div>
                  </div>
                )}
              </div>

              {state === RitualState.PREPARING && (
                <div className="space-y-6 animate-fade-in-up">
                  <div className="bg-white/[0.02] p-8 rounded-[2.5rem] border border-white/5 shadow-inner backdrop-blur-sm group focus-within:border-amber-500/20 transition-all">
                    <textarea 
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="闭上眼，默念你的困惑，将其化作具体的文字..."
                      className="w-full bg-transparent text-white focus:outline-none transition-colors h-32 resize-none text-lg placeholder:text-slate-800 leading-relaxed font-light"
                    />
                  </div>
                  <div className="flex gap-4">
                    {[SpreadType.SINGLE, SpreadType.THREE_CARDS, SpreadType.CAREER].map(type => (
                      <button
                        key={type}
                        onClick={() => setSpreadType(type)}
                        className={`flex-1 py-4 rounded-2xl text-[11px] font-bold uppercase tracking-[0.3em] border transition-all duration-500 ${
                          spreadType === type 
                          ? 'bg-amber-500/20 border-amber-500/50 text-amber-200 shadow-[0_0_30px_rgba(251,191,36,0.15)]' 
                          : 'bg-white/5 border-white/5 text-slate-600 hover:bg-white/10 hover:text-slate-400'
                        }`}
                      >
                        {type === SpreadType.SINGLE ? '单张' : type === SpreadType.THREE_CARDS ? '三时' : '指引'}
                      </button>
                    ))}
                  </div>
                  <button 
                    onClick={handleConcentrate}
                    className="w-full py-6 bg-white hover:bg-amber-50 text-slate-950 font-black rounded-3xl transition-all shadow-2xl active:scale-[0.98] tracking-widest text-base"
                  >
                    开启占卜仪式
                  </button>
                </div>
              )}

              {state === RitualState.CONCENTRATING && (
                <div className="flex-1 flex flex-col justify-center animate-fade-in space-y-12">
                  <div className="text-center px-8 space-y-4">
                    <p className="text-amber-100 font-light chinese-font text-3xl leading-relaxed tracking-widest chromatic-text">
                      “注视镜面，伸手截获命运的变数。”
                    </p>
                    <p className="text-slate-500 text-[10px] uppercase tracking-[0.6em] font-mono opacity-60">
                      Perform a drawing gesture in front of the lens
                    </p>
                  </div>
                  <div className="px-20 relative">
                    <div className="h-[1px] w-full bg-white/5 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-amber-600 via-amber-300 to-amber-600 transition-all duration-1000 ease-linear shadow-[0_0_20px_rgba(251,191,36,0.6)]"
                        style={{ width: `${captureProgress}%` }}
                      ></div>
                    </div>
                    <div className="absolute -top-10 left-1/2 -translate-x-1/2 text-amber-500/40 font-mono text-xs tracking-tighter">
                        {Math.floor(captureProgress)}% RESONANCE
                    </div>
                  </div>
                  <div className="flex justify-center">
                    <button 
                      onClick={handleDraw}
                      disabled={captureProgress < 20}
                      className={`px-24 py-5 rounded-full font-black tracking-[0.3em] transition-all transform hover:scale-105 active:scale-95 shadow-2xl ${
                        captureProgress < 20 
                        ? 'bg-slate-900 text-slate-700 cursor-not-allowed border border-white/5' 
                        : 'bg-amber-500 text-slate-950 shadow-amber-500/40 hover:shadow-amber-500/60'
                      }`}
                    >
                      完成灵觉捕捉
                    </button>
                  </div>
                </div>
              )}

              {state === RitualState.READING && (
                <div className="flex-1 flex flex-col items-center justify-center animate-fade-in relative">
                   <div className="card-container w-56 h-88 mb-14 drop-shadow-[0_0_60px_rgba(251,191,36,0.2)]">
                     <div className="card-inner w-full h-full relative is-flipped">
                        <div className="card-front rounded-[2.5rem] bg-[#0f172a] border border-amber-500/10 flex items-center justify-center overflow-hidden">
                           <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_center,_#fbbf24_0%,_transparent_70%)] animate-pulse"></div>
                           <span className="text-6xl opacity-10 chinese-font">命</span>
                        </div>
                        <div className="card-back rounded-[2.5rem] bg-gradient-to-br from-[#1e293b] to-[#020617] border-2 border-amber-400/70 flex flex-col items-center justify-center p-10 shadow-2xl overflow-hidden shimmer">
                           <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
                           <div className="text-[10px] tracking-[0.6em] text-amber-500/40 mb-5 uppercase font-bold font-mono">Major Arcana</div>
                           <div className="text-4xl font-bold text-amber-100 mb-4 chinese-font drop-shadow-lg text-center leading-tight">
                            {extractSection(reading, /牌名[：:](.+?)\s*(\(|$)/)}
                           </div>
                           <div className="text-[11px] px-6 py-2 bg-amber-500/10 rounded-full text-amber-400 border border-amber-500/20 mb-10 font-black tracking-[0.3em] uppercase">
                            {extractSection(reading, /位置[：:](.+?)\s*(\n|$)/)}
                           </div>
                           <div className="flex flex-wrap gap-3 justify-center opacity-60">
                            {extractSection(reading, /关键词[：:](.+?)\s*(\n|$)/).split(/[，, ]+/).slice(0, 3).map((k, i) => (
                              <span key={i} className="text-[10px] text-amber-200/80 font-mono px-3 py-1 border border-amber-500/20 rounded-lg">#{k}</span>
                            ))}
                           </div>
                        </div>
                     </div>
                   </div>
                   <button 
                    onClick={resetRitual}
                    className="text-slate-600 hover:text-amber-200 transition-all text-[10px] tracking-[0.5em] border-b border-transparent hover:border-amber-500/30 pb-2 font-mono uppercase"
                   >
                     Disconnect from Fate
                   </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 右侧：解读输出区 */}
        <div className="w-full md:w-1/2 p-10 md:p-16 bg-black/50 flex flex-col relative overflow-hidden group">
          {/* 动态氛围背景 */}
          <div className="absolute -right-40 -top-40 w-96 h-96 bg-amber-500/5 blur-[120px] rounded-full group-hover:bg-amber-500/10 transition-colors duration-1000"></div>
          <div className="absolute -left-40 -bottom-40 w-96 h-96 bg-blue-500/5 blur-[120px] rounded-full group-hover:bg-blue-500/10 transition-colors duration-1000"></div>

          {state === RitualState.READING ? (
            <div className="flex-1 overflow-y-auto space-y-20 pr-8 custom-scrollbar animate-fade-in relative z-10">
              
              {/* 灵识显现 */}
              {animeImage && (
                <section className="animate-fade-in-up">
                  <div className="relative group rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl aspect-square w-full max-w-[320px] mx-auto mb-12">
                    <img src={animeImage} alt="Spiritual Vision" className="w-full h-full object-cover transition-transform duration-[2s] group-hover:scale-110" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent opacity-80 group-hover:opacity-60 transition-opacity"></div>
                    <div className="absolute bottom-6 left-0 w-full text-center z-20">
                      <span className="text-[10px] uppercase tracking-[0.5em] text-amber-200 font-bold bg-black/60 backdrop-blur-xl px-6 py-2 rounded-full border border-white/10 shadow-lg">
                        灵识镜像 · Vision
                      </span>
                    </div>
                    <div className="absolute top-4 right-4 animate-pulse">
                        <div className="w-2 h-2 bg-amber-500 rounded-full shadow-[0_0_10px_#fbbf24]"></div>
                    </div>
                  </div>
                </section>
              )}

              {/* 动作感应 */}
              <section className="space-y-8 bg-gradient-to-br from-amber-500/10 via-transparent to-transparent p-10 rounded-[3rem] border border-amber-500/10 shadow-[0_20px_50px_rgba(0,0,0,0.3)] backdrop-blur-md relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-bl-full pointer-events-none"></div>
                <div className="flex items-center gap-6">
                  <div className="w-14 h-14 rounded-[1.2rem] bg-amber-500/10 flex items-center justify-center border border-amber-500/20 shadow-inner">
                    <span className="text-3xl filter grayscale opacity-60">🖐️</span>
                  </div>
                  <div>
                    <h3 className="text-amber-200 font-bold text-xl tracking-widest chinese-font">动作感应记录</h3>
                    <p className="text-slate-600 text-[9px] uppercase tracking-[0.4em] font-mono mt-1">Kinetic Trace Analysis</p>
                  </div>
                </div>
                <div className="text-slate-300 leading-relaxed text-base font-light pl-6 space-y-8 border-l border-amber-500/20">
                   <div className="flex flex-col gap-2">
                     <span className="text-amber-200/30 text-[10px] uppercase font-bold tracking-[0.3em]">识别姿态 / Gesture</span>
                     <span className="text-slate-100 text-lg font-normal">{extractSection(reading, /识别到的姿态[：:](.+?)\s*(\n|$)/)}</span>
                   </div>
                   <div className="flex flex-col gap-2">
                     <span className="text-amber-200/30 text-[10px] uppercase font-bold tracking-[0.3em]">动作寓意 / Meaning</span>
                     <span className="italic text-amber-100/70 leading-relaxed text-lg">“{extractSection(reading, /动作寓意[：:](.+?)\s*(\n|$)/)}”</span>
                   </div>
                </div>
              </section>

              {/* 当下之镜 */}
              <section className="space-y-6">
                <div className="flex items-center gap-6">
                  <div className="w-14 h-14 rounded-[1.2rem] bg-white/5 flex items-center justify-center border border-white/10">
                    <span className="text-amber-500 text-2xl">🪞</span>
                  </div>
                  <h3 className="text-amber-200 font-bold text-2xl tracking-[0.2em] chinese-font">当下之镜</h3>
                </div>
                <div className="text-slate-300 leading-relaxed text-lg font-light pl-6 border-l border-white/5 py-2">
                  {extractSection(reading, /【🪞 这张牌在回应你什么】\s*([\s\S]+?)(?=\n【✨|$)/)}
                </div>
              </section>

              {/* 予你之径 */}
              <section className="space-y-6">
                <div className="flex items-center gap-6">
                  <div className="w-14 h-14 rounded-[1.2rem] bg-blue-500/5 flex items-center justify-center border border-blue-500/10">
                    <span className="text-blue-400 text-2xl">✨</span>
                  </div>
                  <h3 className="text-blue-200 font-bold text-2xl tracking-[0.2em] chinese-font">予你之径</h3>
                </div>
                <div className="text-slate-300 leading-relaxed text-lg font-light pl-6 border-l border-blue-500/10 py-2">
                  {extractSection(reading, /【✨ 给你的指引】\s*([\s\S]+?)(?=\n【🌙|$)/)}
                </div>
              </section>

              {/* 底部祝福 & 下载 */}
              <div className="mt-24 pt-16 border-t border-white/5 text-center relative space-y-12 pb-10">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-[1px] bg-gradient-to-r from-transparent via-amber-500/40 to-transparent"></div>
                
                <p className="text-amber-200 font-medium italic chinese-font text-3xl tracking-[0.2em] px-10 leading-[1.8] drop-shadow-[0_0_10px_rgba(251,191,36,0.2)]">
                  {extractSection(reading, /【🌙 一句话祝福】\s*([\s\S]+?)$/)}
                </p>

                <div className="flex flex-col items-center gap-4">
                    <button 
                        onClick={handleDownload}
                        disabled={isDownloading}
                        className="group flex items-center gap-3 px-10 py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-slate-400 hover:text-amber-200 transition-all duration-500 active:scale-95 shadow-lg"
                    >
                        <span className="text-xl">{isDownloading ? '⏳' : '📥'}</span>
                        <span className="text-xs uppercase tracking-[0.4em] font-bold">
                            {isDownloading ? '正在保存命运记录...' : '保存本次命运记录'}
                        </span>
                    </button>
                    <p className="text-[9px] text-slate-700 uppercase tracking-[0.4em] font-mono">Archive of the Soul · v2.1</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center transition-all duration-1000">
              <div className="relative mb-12">
                  <div className="w-36 h-36 border border-dashed border-white/5 rounded-[3rem] flex items-center justify-center rotate-45 animate-[pulse_8s_infinite] group-hover:border-amber-500/20 transition-colors">
                     <span className="text-7xl -rotate-45 filter grayscale opacity-10 font-light select-none">✦</span>
                  </div>
                  <div className="absolute inset-0 border border-white/5 rounded-[3rem] rotate-12 scale-110 opacity-30"></div>
              </div>
              <p className="text-slate-700 text-[10px] tracking-[0.8em] uppercase font-mono animate-pulse">Establishing Spiritual Connection</p>
            </div>
          )}
        </div>
      </main>

      <footer className="mt-16 text-center text-slate-800 text-[9px] tracking-[0.6em] uppercase opacity-40 hover:opacity-100 transition-opacity">
        <p>Tarot Vision · Neural Mirror · Engineered with Multimodal Intelligence</p>
      </footer>

      <style>{`
        @keyframes scan {
          0%, 100% { top: 5%; opacity: 0; }
          50% { top: 95%; opacity: 0.8; }
        }
        @keyframes fade-in { from { opacity: 0; filter: blur(10px); } to { opacity: 1; filter: blur(0); } }
        @keyframes fade-in-up { from { opacity: 0; transform: translateY(40px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fade-in 2.5s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .animate-fade-in-up { animation: fade-in-up 1.5s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        
        .shimmer {
            position: relative;
            overflow: hidden;
        }
        .shimmer::after {
            content: '';
            position: absolute;
            top: -50%;
            left: -50%;
            width: 200%;
            height: 200%;
            background: linear-gradient(
                45deg,
                transparent 40%,
                rgba(255, 255, 255, 0.1) 45%,
                rgba(255, 255, 255, 0.2) 50%,
                rgba(255, 255, 255, 0.1) 55%,
                transparent 60%
            );
            transform: rotate(30deg);
            animation: card-shimmer 6s infinite linear;
        }
        @keyframes card-shimmer {
            from { transform: translateX(-100%) rotate(30deg); }
            to { transform: translateX(100%) rotate(30deg); }
        }
      `}</style>
    </div>
  );
};

export default App;
